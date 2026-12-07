import {
    ALREADY_CREDITED,
    SagaStatus,
    type AccountsSagaState,
    type Saga,
    type SagaWithoutIdAndStatus,
} from "../interfaces/SagaType.js";
import { v7 as uuidv7 } from "uuid";
import { SagaRepository } from "../repository/saga.repository.js";
import { rabbitMQConfig } from "../config/rabbitmq.js";
import { api } from "../api/base.api.js";
import { logger } from "../utils/logger.js";
import socketIo from "../service/socket.service.js";
import { AppError } from "../utils/AppError.js";
import { isDuplicateKey } from "../utils/mongoErrors.js";
import { validateMessage } from "../validations/validateMessage.js";
import { sagaResponseSchema } from "../validations/sagaResponse.validation.js";
import { errorMessage } from "../utils/errorMessage.js";

const STATUS_EVENTS = {
    [SagaStatus.PROCESSING]: "saga:processing",
    [SagaStatus.COMPENSATING]: "saga:compensating",
    [SagaStatus.COMPLETED]: "saga:completed",
    [SagaStatus.FAILED]: "saga:failed",
} as const;

export class SagaManager {
    static isProcessing = false;
    static SAGA_TIMEOUT_MS = 10000;
    static REFUND_RETRY_MS = 10000;
    private static unreachable = new Set<string>();

    static createSaga = async (
        saga: SagaWithoutIdAndStatus,
        idempotencyKey?: string
    ): Promise<{ saga: Saga; created: boolean }> => {
        if (saga.senderId === saga.receiverId) {
            throw new AppError("Cannot send money to yourself", 400);
        }

        if (idempotencyKey) {
            const existing = await SagaRepository.findByIdempotencyKey(saga.senderId, idempotencyKey);
            if (existing) return this.replay(existing, saga);
        }

        const sagaId = uuidv7();
        const status = SagaStatus.PENDING;
        let newSaga: Saga;
        try {
            newSaga = await SagaRepository.create({
                ...saga,
                sagaId,
                status,
                ...(idempotencyKey && { idempotencyKey }),
            });
        } catch (error) {
            if (idempotencyKey && isDuplicateKey(error, "idempotencyKey")) {
                const existing = await SagaRepository.findByIdempotencyKey(saga.senderId, idempotencyKey);
                if (existing) return this.replay(existing, saga);
            }
            throw error;
        }

        try {
            await rabbitMQConfig.publishMessage("debit_queue", { type: "DEBIT_COMMAND", payload: newSaga });
        } catch (error) {
            logger.error("Debit command was not confirmed, the timeout check will resolve it", {
                sagaId,
                error: errorMessage(error),
            });
        }

        return { saga: newSaga, created: true };
    };

    private static replay = (existing: Saga, request: SagaWithoutIdAndStatus): { saga: Saga; created: boolean } => {
        if (existing.receiverId !== request.receiverId || existing.amount !== request.amount) {
            throw new AppError("This Idempotency-Key was already used for a different transfer", 422);
        }
        return { saga: existing, created: false };
    };

    private static announce = (saga: Saga): void => {
        logger.info("Saga status changed", { sagaId: saga.sagaId, status: saga.status });
        if (saga.status === SagaStatus.PENDING) return;
        socketIo.emitToUser(saga.senderId, STATUS_EVENTS[saga.status], saga);
    };

    private static ignoreStale = (
        type: "DEBIT_RESPONSE" | "CREDIT_RESPONSE" | "REFUND_RESPONSE",
        sagaId: string,
        success: boolean
    ): void => {
        logger.warn("Ignoring stale response", { type, sagaId, success });
    };

    static handleTimeouts = async (): Promise<void> => {
        if (this.isProcessing) return;

        this.isProcessing = true;
        try {
            const cutoff = new Date(Date.now() - this.SAGA_TIMEOUT_MS);
            const timedOutSagas = await SagaRepository.findTimedOutOpenSagas(cutoff);

            for (const saga of timedOutSagas) {
                try {
                    await this.reconcile(saga);
                    if (this.unreachable.delete(saga.sagaId)) {
                        logger.info("Timeout handling recovered", { sagaId: saga.sagaId });
                    }
                } catch (error) {
                    if (this.unreachable.has(saga.sagaId)) continue;
                    this.unreachable.add(saga.sagaId);
                    logger.error("Timeout handling failed, retrying every cycle until it succeeds", {
                        sagaId: saga.sagaId,
                        error: errorMessage(error),
                    });
                }
            }

            const stillOpen = new Set(timedOutSagas.map((saga) => saga.sagaId));
            for (const sagaId of this.unreachable) {
                if (!stillOpen.has(sagaId)) this.unreachable.delete(sagaId);
            }

            await this.resendUnconfirmedRefunds();
        } catch (error) {
            logger.error("General error in handleTimeouts", { error: errorMessage(error) });
        } finally {
            this.isProcessing = false;
        }
    };

    private static resendUnconfirmedRefunds = async (): Promise<void> => {
        const cutoff = new Date(Date.now() - this.REFUND_RETRY_MS);
        const waiting = await SagaRepository.findUnconfirmedRefunds(cutoff);

        for (const saga of waiting) {
            try {
                logger.warn("No answer to the refund, sending it again", { sagaId: saga.sagaId });
                await rabbitMQConfig.publishMessage("refund_queue", { type: "REFUND_COMMAND", payload: saga });
                await SagaRepository.refreshUpdatedAt(saga.sagaId, SagaStatus.COMPENSATING);
            } catch (error) {
                logger.error("Failed to resend refund command", { sagaId: saga.sagaId, error: errorMessage(error) });
            }
        }
    };

    private static resolveTimeOutStatus = (state: AccountsSagaState): SagaStatus => {
        if (state.credited) return SagaStatus.COMPLETED;
        if (state.refunded) return SagaStatus.FAILED;
        return SagaStatus.COMPENSATING;
    };

    private static reconcile = async (saga: Saga): Promise<void> => {
        const { data } = await api.get<AccountsSagaState>(`/sagas/${saga.sagaId}`);
        const open = [SagaStatus.PENDING, SagaStatus.PROCESSING];
        const nextStatus = this.resolveTimeOutStatus(data);

        const update = await SagaRepository.transition(saga.sagaId, open, nextStatus);
        if (!update) return;

        if (nextStatus === SagaStatus.COMPENSATING) {
            await rabbitMQConfig.publishMessage("refund_queue", { type: "REFUND_COMMAND", payload: update });
        }
        this.announce(update);
    };

    static consumeSagaMessages = async (): Promise<void> => {
        await rabbitMQConfig.consumeMessages("saga_response_queue", async (msg) => {
            const { type, payload } = validateMessage(sagaResponseSchema, msg);
            const { sagaId, success, error } = payload;

            switch (type) {
                case "DEBIT_RESPONSE":
                    await this.handleDebitResponse(sagaId, success);
                    break;

                case "CREDIT_RESPONSE":
                    await this.handleCreditResponse(sagaId, success);
                    break;

                case "REFUND_RESPONSE":
                    await this.handleRefundResponse(sagaId, success, error);
                    break;
            }
        });
    };

    private static handleDebitResponse = async (sagaId: string, success: boolean): Promise<void> => {
        if (!success) {
            const saga = await SagaRepository.transition(sagaId, [SagaStatus.PENDING], SagaStatus.FAILED);
            if (!saga) {
                this.ignoreStale("DEBIT_RESPONSE", sagaId, success);
                return;
            }

            this.announce(saga);
            return;
        }

        const saga = await SagaRepository.transition(sagaId, [SagaStatus.PENDING], SagaStatus.PROCESSING);
        if (!saga) {
            this.ignoreStale("DEBIT_RESPONSE", sagaId, success);
            return;
        }

        await rabbitMQConfig.publishMessage("credit_queue", { type: "CREDIT_COMMAND", payload: saga });
        this.announce(saga);
    };

    private static handleCreditResponse = async (sagaId: string, success: boolean): Promise<void> => {
        if (!success) {
            const saga = await SagaRepository.transition(sagaId, [SagaStatus.PROCESSING], SagaStatus.COMPENSATING);
            if (!saga) {
                this.ignoreStale("CREDIT_RESPONSE", sagaId, success);
                return;
            }

            await rabbitMQConfig.publishMessage("refund_queue", {
                type: "REFUND_COMMAND",
                payload: saga,
            });

            this.announce(saga);
            return;
        }

        const saga = await SagaRepository.transition(
            sagaId,
            [SagaStatus.PROCESSING, SagaStatus.COMPENSATING],
            SagaStatus.COMPLETED
        );

        if (!saga) {
            this.ignoreStale("CREDIT_RESPONSE", sagaId, success);
            return;
        }

        this.announce(saga);
    };

    private static handleRefundResponse = async (sagaId: string, success: boolean, error?: string): Promise<void> => {
        if (success) {
            const saga = await SagaRepository.transition(sagaId, [SagaStatus.COMPENSATING], SagaStatus.FAILED);
            if (!saga) {
                this.ignoreStale("REFUND_RESPONSE", sagaId, success);
                return;
            }

            this.announce(saga);
            return;
        }

        if (error === ALREADY_CREDITED) {
            const saga = await SagaRepository.transition(sagaId, [SagaStatus.COMPENSATING], SagaStatus.COMPLETED);

            if (!saga) {
                this.ignoreStale("REFUND_RESPONSE", sagaId, success);
                return;
            }

            this.announce(saga);
            return;
        }

        logger.error("Refund failed, it stays COMPENSATING and is sent again", {
            sagaId,
            error: error ?? "no reason given",
        });
    };
}
