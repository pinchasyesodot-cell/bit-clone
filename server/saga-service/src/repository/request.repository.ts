import type { PipelineStage } from "mongoose";
import {
    RequestDecision,
    partiesOf,
    type CounterpartSummary,
    type MoneyRequest,
    type RequestListQuery,
    type RequestView,
} from "../interfaces/RequestType.js";
import { SagaStatus } from "../interfaces/SagaType.js";
import { requestModel } from "../models/requestModel.js";
import { sagaModel } from "../models/sagaModel.js";

const EXCLUDED_FIELDS = "-_id -__v -updatedAt";

type StoredView = Omit<RequestView, "payerId" | "payeeId">;

const withParties = (view: StoredView): RequestView => ({ ...view, ...partiesOf(view) });

// The status is never stored twice: an approved request reads it from its saga, so the two cannot disagree.
const withStatus = (): PipelineStage[] => [
    {
        $lookup: {
            from: sagaModel.collection.collectionName,
            localField: "requestId",
            foreignField: "requestId",
            as: "saga",
            pipeline: [{ $project: { _id: 0, sagaId: 1, status: 1 } }],
        },
    },
    { $set: { saga: { $first: "$saga" } } },
    {
        $set: {
            sagaId: "$saga.sagaId",
            status: {
                $switch: {
                    branches: [
                        { case: { $eq: ["$decision", RequestDecision.PENDING] }, then: SagaStatus.PENDING },
                        { case: { $eq: ["$decision", RequestDecision.DECLINED] }, then: "DECLINED" },
                        // approved, but the debit has not been confirmed yet (or the saga is not stored yet)
                        { case: { $eq: [{ $ifNull: ["$saga.status", null] }, null] }, then: SagaStatus.PROCESSING },
                        { case: { $eq: ["$saga.status", SagaStatus.PENDING] }, then: SagaStatus.PROCESSING },
                    ],
                    default: "$saga.status",
                },
            },
        },
    },
    { $project: { _id: 0, __v: 0, updatedAt: 0, saga: 0, decision: 0, sagaStarted: 0 } },
];

const boxFilter = (userId: string, box: RequestListQuery["box"]): Record<string, unknown> => {
    if (box === "incoming") return { targetId: userId };
    if (box === "outgoing") return { creatorId: userId };
    return { $or: [{ targetId: userId }, { creatorId: userId }] };
};

export class RequestRepository {
    static create = async (request: Omit<MoneyRequest, "createdAt">): Promise<MoneyRequest> => {
        const saved = await new requestModel(request).save();
        return { ...request, description: saved.description, createdAt: saved.createdAt };
    };

    static findById = async (requestId: string): Promise<MoneyRequest | null> => {
        return requestModel.findOne({ requestId }).lean().select(EXCLUDED_FIELDS).exec();
    };

    // Compare-and-set: only a PENDING request can be decided, so approve and decline cannot both win.
    static decide = async (requestId: string, decision: RequestDecision): Promise<MoneyRequest | null> => {
        return requestModel
            .findOneAndUpdate(
                { requestId, decision: RequestDecision.PENDING },
                { $set: { decision, decidedAt: new Date() } },
                { returnDocument: "after" }
            )
            .lean()
            .select(EXCLUDED_FIELDS)
            .exec();
    };

    static markSagaStarted = async (requestId: string): Promise<void> => {
        await requestModel.updateOne({ requestId }, { $set: { sagaStarted: true } }).exec();
    };

    // Approved requests whose saga may not exist: the approval was stored but creating the saga failed.
    static findApprovedWithoutSaga = async (cutoff: Date): Promise<MoneyRequest[]> => {
        return requestModel
            .find({ decision: RequestDecision.APPROVED, sagaStarted: { $ne: true }, decidedAt: { $lt: cutoff } })
            .lean()
            .select(EXCLUDED_FIELDS)
            .exec();
    };

    static findView = async (requestId: string): Promise<RequestView | null> => {
        const [view] = await requestModel.aggregate<StoredView>([{ $match: { requestId } }, ...withStatus()]).exec();
        return view ? withParties(view) : null;
    };

    static list = async (userId: string, query: RequestListQuery): Promise<{ items: RequestView[]; total: number }> => {
        const [result] = await requestModel
            .aggregate<{ items: StoredView[]; total: { count: number }[] }>([
                { $match: boxFilter(userId, query.box) },
                { $sort: { createdAt: -1, requestId: -1 } },
                ...withStatus(),
                ...(query.status ? [{ $match: { status: query.status } }] : []),
                {
                    $facet: {
                        items: [{ $skip: (query.page - 1) * query.limit }, { $limit: query.limit }],
                        total: [{ $count: "count" }],
                    },
                },
            ])
            .exec();
        return { items: (result?.items ?? []).map(withParties), total: result?.total[0]?.count ?? 0 };
    };

    static summary = async (userId: string): Promise<CounterpartSummary[]> => {
        const isTarget = { $eq: ["$targetId", userId] };
        return requestModel
            .aggregate<CounterpartSummary>([
                {
                    $match: {
                        decision: RequestDecision.PENDING,
                        $or: [{ targetId: userId }, { creatorId: userId }],
                    },
                },
                {
                    $group: {
                        _id: { $cond: [isTarget, "$creatorId", "$targetId"] },
                        incomingPending: { $sum: { $cond: [isTarget, 1, 0] } },
                        outgoingPending: { $sum: { $cond: [isTarget, 0, 1] } },
                    },
                },
                { $project: { _id: 0, userId: "$_id", incomingPending: 1, outgoingPending: 1 } },
                { $sort: { userId: 1 } },
            ])
            .exec();
    };
}
