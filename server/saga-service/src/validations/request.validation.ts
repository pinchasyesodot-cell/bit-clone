import joi from "joi";
import { REQUEST_STATUSES, RequestType, type NewRequest, type RequestListQuery } from "../interfaces/RequestType.js";
import { amount, userId } from "./saga.validation.js";

export const createRequestSchema = joi.object<NewRequest>({
    targetId: userId("Target ID"),
    type: joi
        .string()
        .required()
        .valid(...Object.values(RequestType))
        .messages({
            "any.only": "Type must be REQUEST or SEND",
            "any.required": "Type is a required field",
        }),
    amount,
    description: joi.string().trim().allow("").max(200).default("").messages({
        "string.base": "Description must be a text string",
        "string.max": "Description must be at most 200 characters",
    }),
});

export const listRequestsSchema = joi.object<RequestListQuery>({
    box: joi.string().valid("incoming", "outgoing", "all").default("all"),
    status: joi.string().valid(...REQUEST_STATUSES),
    page: joi.number().integer().min(1).max(10_000).default(1),
    limit: joi.number().integer().min(1).max(100).default(20),
});

export const requestIdSchema = joi.object<{ requestId: string }>({
    requestId: joi.string().guid({ version: "uuidv7" }).required().messages({
        "string.guid": "Request ID is not valid",
    }),
});
