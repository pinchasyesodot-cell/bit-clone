import { model, Schema } from "mongoose";
import { RequestDecision, RequestType, type MoneyRequest } from "../interfaces/RequestType.js";

const requestSchema = new Schema<MoneyRequest>(
    {
        requestId: { type: String, required: true, unique: true },
        type: { type: String, enum: Object.values(RequestType), required: true },
        creatorId: { type: String, required: true },
        targetId: { type: String, required: true },
        amount: {
            type: Number,
            required: true,
            min: 1,
            validate: { name: "isInteger", validator: Number.isInteger, message: "{VALUE} is not an integer value" },
        },
        description: { type: String, default: "", maxlength: 200 },
        decision: {
            type: String,
            enum: Object.values(RequestDecision),
            required: true,
            default: RequestDecision.PENDING,
        },
        decidedAt: { type: Date },
        sagaStarted: { type: Boolean },
    },
    { timestamps: true }
);

requestSchema.index({ targetId: 1, createdAt: -1 });
requestSchema.index({ creatorId: 1, createdAt: -1 });
requestSchema.index({ decision: 1, sagaStarted: 1, decidedAt: 1 });

export const requestModel = model<MoneyRequest>("Request", requestSchema);
