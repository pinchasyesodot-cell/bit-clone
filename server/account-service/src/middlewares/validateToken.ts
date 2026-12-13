import type { Request, Response, NextFunction } from "express";
import { JWT } from "../utils/jwt.js";
import { config } from "../config/env.js";
import { logger } from "../utils/logger.js";
import { AppError } from "../utils/AppError.js";
import { findToken } from "../utils/authToken.js";

export const validateToken = (req: Request, _res: Response, next: NextFunction): void => {
    const found = findToken(req.get("Authorization"), req.get("Cookie"));
    if ("error" in found) {
        if (found.error === "missing") return next(new AppError("Missing token", 401));
        logger.warn("Access denied. Invalid token format.");
        return next(new AppError("Invalid token", 401));
    }

    try {
        const userId = JWT.getUserId(found.token, config.JWT_SECRET);
        if (userId === null) {
            logger.warn("Invalid token payload: userId is not 9 digits.");
            return next(new AppError("Invalid token", 401));
        }
        req.user = { userId };
        return next();
    } catch (error) {
        return next(error);
    }
};
