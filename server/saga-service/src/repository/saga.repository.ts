import { SagaStatus, type Saga, type UnconfirmedRefund } from "../interfaces/SagaType.js";
import { sagaModel } from "../models/sagaModel.js";

const DATABASE_FIELDS = "-_id -__v -updatedAt -createdAt";
const EXCLUDED_FIELDS = `${DATABASE_FIELDS} -refundResends -needsManualReview`;

export class SagaRepository {
    static create = async (saga: Saga): Promise<Saga> => {
        const doc = new sagaModel(saga);
        return (await doc.save()).toJSON();
    };

    static findBySagaId = async (sagaId: string): Promise<Saga | null> => {
        return sagaModel.findOne({ sagaId }).lean().select(EXCLUDED_FIELDS).exec();
    };

    static findTimedOutOpenSagas = async (cutoff: Date): Promise<Saga[]> => {
        return sagaModel
            .find({
                status: { $in: [SagaStatus.PENDING, SagaStatus.PROCESSING] },
                updatedAt: { $lt: cutoff },
            })
            .lean()
            .select(EXCLUDED_FIELDS)
            .exec();
    };

    // Sagas flagged for manual review are left out, so their refund is no longer resent.
    static findUnconfirmedRefunds = async (cutoff: Date): Promise<UnconfirmedRefund[]> => {
        return sagaModel
            .find({
                status: SagaStatus.COMPENSATING,
                updatedAt: { $lt: cutoff },
                needsManualReview: { $ne: true },
            })
            .lean()
            .select(`${DATABASE_FIELDS} -needsManualReview`)
            .exec();
    };

    // Counts the resend and refreshes updatedAt, so the refund is not resent again on the next check.
    static recordRefundResend = async (sagaId: string): Promise<Saga | null> => {
        return sagaModel
            .findOneAndUpdate(
                { sagaId, status: SagaStatus.COMPENSATING },
                { $inc: { refundResends: 1 }, $set: { updatedAt: new Date() } },
                { returnDocument: "after" }
            )
            .lean()
            .select(EXCLUDED_FIELDS)
            .exec();
    };

    // Returns null when the saga is no longer COMPENSATING or was already flagged.
    static flagForManualReview = async (sagaId: string): Promise<Saga | null> => {
        return sagaModel
            .findOneAndUpdate(
                { sagaId, status: SagaStatus.COMPENSATING, needsManualReview: { $ne: true } },
                { $set: { needsManualReview: true } },
                { returnDocument: "after" }
            )
            .lean()
            .select(EXCLUDED_FIELDS)
            .exec();
    };

    static transition = async (sagaId: string, from: SagaStatus[], to: SagaStatus): Promise<Saga | null> => {
        return sagaModel
            .findOneAndUpdate({ sagaId, status: { $in: from } }, { status: to }, { returnDocument: "after" })
            .lean()
            .select(EXCLUDED_FIELDS)
            .exec();
    };

    static findByIdempotencyKey = async (senderId: string, idempotencyKey: string): Promise<Saga | null> => {
        return sagaModel.findOne({ senderId, idempotencyKey }).lean().select(EXCLUDED_FIELDS).exec();
    };
}
