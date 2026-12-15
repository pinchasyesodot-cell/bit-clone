import { v7 as uuidv7 } from "uuid";
import {
    RequestDecision,
    partiesOf,
    type CounterpartSummary,
    type MoneyRequest,
    type NewRequest,
    type RequestListQuery,
    type RequestPage,
    type RequestView,
} from "../interfaces/RequestType.js";
import { SagaStatus } from "../interfaces/SagaType.js";
import { RequestRepository } from "../repository/request.repository.js";
import { SagaManager } from "./saga.manager.js";
import socketIo from "../service/socket.service.js";
import { AppError, NotFound } from "../utils/AppError.js";
import { logger } from "../utils/logger.js";
import { errorMessage } from "../utils/errorMessage.js";

const viewOf = (request: MoneyRequest, status: RequestView["status"]): RequestView => ({
    requestId: request.requestId,
    type: request.type,
    creatorId: request.creatorId,
    targetId: request.targetId,
    amount: request.amount,
    description: request.description,
    createdAt: request.createdAt,
    ...(request.decidedAt && { decidedAt: request.decidedAt }),
    ...partiesOf(request),
    status,
});

export class RequestManager {
    static REPAIR_AFTER_MS = 10000;
    static isRepairing = false;

    static create = async (creatorId: string, input: NewRequest): Promise<RequestView> => {
        if (input.targetId === creatorId) {
            throw new AppError("Cannot send a request to yourself", 400);
        }

        const request = await RequestRepository.create({
            ...input,
            requestId: uuidv7(),
            creatorId,
            decision: RequestDecision.PENDING,
        });
        const view = viewOf(request, SagaStatus.PENDING);
        logger.info("Request created", { requestId: view.requestId, type: view.type });
        socketIo.emitToUser(view.targetId, "request:created", view);
        return view;
    };

    static get = async (userId: string, requestId: string): Promise<RequestView> => {
        const view = await RequestRepository.findView(requestId);
        if (!view || (view.creatorId !== userId && view.targetId !== userId)) {
            throw new NotFound("Request not found");
        }
        return view;
    };

    static list = async (userId: string, query: RequestListQuery): Promise<RequestPage> => {
        const { items, total } = await RequestRepository.list(userId, query);
        return { items, total, page: query.page, limit: query.limit };
    };

    static summary = (userId: string): Promise<CounterpartSummary[]> => RequestRepository.summary(userId);

    // Approving twice is safe: the second call finds the request APPROVED and the saga already created.
    static approve = async (userId: string, requestId: string): Promise<RequestView> => {
        let request = await this.findForTarget(userId, requestId);

        if (request.decision === RequestDecision.PENDING) {
            const decided = await RequestRepository.decide(requestId, RequestDecision.APPROVED);
            request = decided ?? (await this.findForTarget(userId, requestId));
        }
        if (request.decision === RequestDecision.DECLINED) {
            throw new AppError("This request was already declined", 409);
        }

        await this.startSaga(request);
        return this.get(userId, requestId);
    };

    static decline = async (userId: string, requestId: string): Promise<RequestView> => {
        let request = await this.findForTarget(userId, requestId);

        if (request.decision === RequestDecision.PENDING) {
            const decided = await RequestRepository.decide(requestId, RequestDecision.DECLINED);
            if (decided) {
                const view = viewOf(decided, "DECLINED");
                logger.info("Request declined", { requestId });
                socketIo.emitToUser(view.creatorId, "request:declined", view);
                return view;
            }
            request = await this.findForTarget(userId, requestId);
        }
        if (request.decision === RequestDecision.APPROVED) {
            throw new AppError("This request was already approved", 409);
        }
        return this.get(userId, requestId);
    };

    // Runs with the timeout check: starts the saga of a request that was approved but whose saga was not
    // created (the database or the broker failed in between), so an approval is never lost.
    static startMissingSagas = async (): Promise<void> => {
        if (this.isRepairing) return;
        this.isRepairing = true;
        try {
            const cutoff = new Date(Date.now() - this.REPAIR_AFTER_MS);
            const approved = await RequestRepository.findApprovedWithoutSaga(cutoff);
            for (const request of approved) {
                try {
                    logger.warn("Approved request has no saga yet, starting it", { requestId: request.requestId });
                    await this.startSaga(request);
                } catch (error) {
                    logger.error("Could not start the saga of an approved request", {
                        requestId: request.requestId,
                        error: errorMessage(error),
                    });
                }
            }
        } catch (error) {
            logger.error("General error in startMissingSagas", { error: errorMessage(error) });
        } finally {
            this.isRepairing = false;
        }
    };

    private static findForTarget = async (userId: string, requestId: string): Promise<MoneyRequest> => {
        const request = await RequestRepository.findById(requestId);
        if (!request || (request.creatorId !== userId && request.targetId !== userId)) {
            throw new NotFound("Request not found");
        }
        if (request.targetId !== userId) {
            throw new AppError("Only the person the request was sent to can answer it", 403);
        }
        return request;
    };

    // The requestId doubles as the saga's Idempotency-Key, so a repeated call returns the same saga.
    private static startSaga = async (request: MoneyRequest): Promise<void> => {
        const { payerId, payeeId } = partiesOf(request);
        await SagaManager.createSaga(
            { senderId: payerId, receiverId: payeeId, amount: request.amount, requestId: request.requestId },
            request.requestId
        );
        await RequestRepository.markSagaStarted(request.requestId);
    };
}
