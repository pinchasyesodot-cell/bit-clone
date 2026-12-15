import {
    ALREADY_CREDITED,
    SagaStatus,
    type AccountsSagaState,
    type Saga,
    type SagaCommand,
    type SagaWithoutIdAndStatus,
} from "../interfaces/SagaType.js";
import { v7 as uuidv7 } from "uuid";
import { SagaRepository } from "../repository/saga.repository.js";
import { rabbitMQConfig } from "../config/rabbitmq.js";
import { api } from "../api/base.api.js";
import { logger } from "../utils/logger.js";
import socketIo from "../service/socket.service.js";
import { AppError, NotFound } from "../utils/AppError.js";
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
    static MAX_REFUND_RESENDS = 5;
    static PUBLISH_ATTEMPTS = 2;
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
            // Two requests with the same key raced, and the other one stored its saga first. An approved request
            // uses its requestId as the key, and MongoDB may report either unique index, so both mean "already there".
            const alreadyStored =
                isDuplicateKey(error, "idempotencyKey") ||
                (saga.requestId !== undefined && isDuplicateKey(error, "requestId"));
            if (idempotencyKey && alreadyStored) {
                const existing = await SagaRepository.findByIdempotencyKey(saga.senderId, idempotencyKey);
                if (existing) return this.replay(existing, saga);
            }
            throw error;
        }

        try {
            await this.publishWithRetry("debit_queue", { type: "DEBIT_COMMAND", payload: newSaga });
        } catch (error) {
            logger.error("Debit command was not confirmed, the timeout check will resolve it", {
                sagaId,
                error: errorMessage(error),
            });
        }

        return { saga: newSaga, created: true };
    };

    // A failed publish is usually a closed channel, and the next call opens a new one, so one more try
    // often gets the command out. A command sent twice is safe: account-service runs each step once per sagaId.
    private static publishWithRetry = async (queue: string, command: SagaCommand): Promise<void> => {
        for (let attempt = 1; ; attempt++) {
            try {
                await rabbitMQConfig.publishMessage(queue, command);
                return;
            } catch (error) {
                if (attempt >= this.PUBLISH_ATTEMPTS) throw error;
                logger.warn("Command was not confirmed, sending it again", {
                    queue,
                    sagaId: command.payload.sagaId,
                    attempt,
                    error: errorMessage(error),
                });
            }
        }
    };

    // Only the two sides of a transfer may see it; anyone else gets the same 404 as for a missing saga.
    static getForUser = async (userId: string, sagaId: string): Promise<Saga> => {
        const saga = await SagaRepository.findBySagaId(sagaId);
        if (!saga || (saga.senderId !== userId && saga.receiverId !== userId)) {
            throw new NotFound("Saga not found");
        }
        return saga;
    };

    private static replay = (existing: Saga, request: SagaWithoutIdAndStatus): { saga: Saga; created: boolean } => {
        if (existing.receiverId !== request.receiverId || existing.amount !== request.amount) {
            throw new AppError("This Idempotency-Key was already used for a different transfer", 422);
        }
        return { saga: existing, created: false };
    };

    // Both sides hear every step: the sender sees the money leave, the receiver sees it arrive.
    private static announce = (saga: Saga): void => {
        logger.info("Saga status changed", { sagaId: saga.sagaId, status: saga.status });
        if (saga.status === SagaStatus.PENDING) return;
        socketIo.emitToUser(saga.senderId, STATUS_EVENTS[saga.status], saga);
        socketIo.emitToUser(saga.receiverId, STATUS_EVENTS[saga.status], saga);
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

        for (const { refundResends = 0, ...saga } of waiting) {
            try {
                if (refundResends >= this.MAX_REFUND_RESENDS) {
                    await this.giveUpOnRefund(saga.sagaId, refundResends);
                    continue;
                }
                logger.warn("No answer to the refund, sending it again", {
                    sagaId: saga.sagaId,
                    resend: refundResends + 1,
                });
                await rabbitMQConfig.publishMessage("refund_queue", { type: "REFUND_COMMAND", payload: saga });
                await SagaRepository.recordRefundResend(saga.sagaId);
            } catch (error) {
                logger.error("Failed to resend refund command", { sagaId: saga.sagaId, error: errorMessage(error) });
            }
        }
    };

    // The sender's money is still not back, so the saga stays COMPENSATING: FAILED would say it is.
    // It is no longer resent, so a refund that can never succeed does not loop forever; it waits for
    // someone to fix it by hand, and a late REFUND_RESPONSE still closes it as usual.
    private static giveUpOnRefund = async (sagaId: string, resends: number): Promise<void> => {
        const flagged = await SagaRepository.flagForManualReview(sagaId);
        if (!flagged) return;
        logger.error("Refund still unconfirmed after every resend, the saga needs manual review", {
            sagaId,
            resends,
        });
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

        this.announce(update);
        if (nextStatus === SagaStatus.COMPENSATING) {
            await rabbitMQConfig.publishMessage("refund_queue", { type: "REFUND_COMMAND", payload: update });
        }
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
            await this.resendCreditIfStillProcessing(sagaId);
            return;
        }

        this.announce(saga);
        await rabbitMQConfig.publishMessage("credit_queue", { type: "CREDIT_COMMAND", payload: saga });
    };

    // The saga is PROCESSING before the CREDIT_COMMAND is published. When that publish fails, the
    // DEBIT_RESPONSE is redelivered and finds the saga already PROCESSING: send the credit again instead
    // of dropping it, or the timeout check would refund a transfer that can still complete.
    private static resendCreditIfStillProcessing = async (sagaId: string): Promise<void> => {
        const saga = await SagaRepository.findBySagaId(sagaId);
        if (saga?.status !== SagaStatus.PROCESSING) {
            this.ignoreStale("DEBIT_RESPONSE", sagaId, true);
            return;
        }

        logger.warn("Debit already confirmed, sending the credit again", { sagaId });
        await rabbitMQConfig.publishMessage("credit_queue", { type: "CREDIT_COMMAND", payload: saga });
    };

    private static handleCreditResponse = async (sagaId: string, success: boolean): Promise<void> => {
        if (!success) {
            const saga = await SagaRepository.transition(sagaId, [SagaStatus.PROCESSING], SagaStatus.COMPENSATING);
            if (!saga) {
                this.ignoreStale("CREDIT_RESPONSE", sagaId, success);
                return;
            }

            this.announce(saga);
            await rabbitMQConfig.publishMessage("refund_queue", {
                type: "REFUND_COMMAND",
                payload: saga,
            });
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
