import joi from "joi";
import type { bodySaga } from "../interfaces/SagaType.js";

export const userId = (label: string): joi.StringSchema =>
    joi
        .string()
        .required()
        .trim()
        .pattern(/^\d{9}$/)
        .messages({
            "string.base": `${label} must be a text string`,
            "string.empty": `${label} is required`,
            "string.pattern.base": `${label} must be exactly 9 digits`,
            "any.required": `${label} is a required field`,
        });

export const amount = joi.number().required().strict().integer().min(1).max(100_000_000).messages({
    "number.base": "Amount must be a valid number",
    "number.integer": "Amount must be a whole number of agorot",
    "number.min": "Amount must be at least 1 agora",
    "number.max": "Amount must be at most 100,000,000 agorot (1,000,000 ₪)",
    "any.required": "Amount is a required field",
});

export const sagaValidationSchema = joi.object<bodySaga>({
    receiverId: userId("Receiver ID"),
    amount,
});

export const sagaIdSchema = joi.object<{ sagaId: string }>({
    sagaId: joi.string().guid({ version: "uuidv7" }).required().messages({
        "string.guid": "Saga ID is not valid",
    }),
});
