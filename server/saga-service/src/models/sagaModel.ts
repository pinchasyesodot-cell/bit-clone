import { model, Schema } from "mongoose";
import { SagaStatus, type SagaRecord } from "../interfaces/SagaType.js";

const sagaSchema = new Schema<SagaRecord>(
    {
        sagaId: { type: String, required: true, unique: true },
        senderId: { type: String, required: true },
        receiverId: { type: String, required: true },
        amount: { type: Number, required: true },
        status: {
            type: String,
            enum: Object.values(SagaStatus),
            default: SagaStatus.PENDING,
        },
        idempotencyKey: { type: String },
        requestId: { type: String },
        // No defaults: a saga only gets these once its refund has to be resent.
        refundResends: { type: Number, min: 0 },
        needsManualReview: { type: Boolean },
    },
    {
        timestamps: true,
        toJSON: {
            transform: (_doc, ret: Record<string, unknown>) => {
                delete ret.__v;
                delete ret.updatedAt;
                delete ret.createdAt;
                delete ret._id;
                delete ret.refundResends;
                delete ret.needsManualReview;
                return ret;
            },
        },
    }
);

sagaSchema.index({ status: 1, updatedAt: 1 });
sagaSchema.index(
    { senderId: 1, idempotencyKey: 1 },
    { unique: true, partialFilterExpression: { idempotencyKey: { $type: "string" } } }
);

// One transfer per request, however many times it is approved.
sagaSchema.index({ requestId: 1 }, { unique: true, partialFilterExpression: { requestId: { $type: "string" } } });

export const sagaModel = model<SagaRecord>("Saga", sagaSchema);
