import type Joi from "joi";
import type { NextFunction, Request, Response } from "express";

export const validateRequest = (schema: Joi.Schema, source: "body" | "query" | "params") => {
    return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
        const value: unknown = await schema.validateAsync(req[source], {
            abortEarly: false,
        });
        if (source === "query") {
            // Express 5 defines req.query as a getter, so the validated (converted) value replaces it this way.
            Object.defineProperty(req, "query", { value, writable: true, enumerable: true, configurable: true });
        } else {
            req[source] = value;
        }
        return next();
    };
};
