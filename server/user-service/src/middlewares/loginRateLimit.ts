import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { config } from "../config/env.js";
import { AppError } from "../utils/AppError.js";

// Slows down password guessing. Runs after validation, so the body has a valid userId.
// Counted per address and user ID: one attacker cannot lock everyone out, and guessing one ID from many
// addresses still meets the limit at each of them. A successful login is not counted.
export const loginRateLimit = rateLimit({
    windowMs: 15 * 60_000,
    limit: config.LOGIN_RATE_LIMIT,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    keyGenerator: (req) => `${ipKeyGenerator(req.ip ?? "")}:${(req.body as { userId?: string }).userId ?? ""}`,
    handler: (_req, _res, next) => next(new AppError("Too many failed logins, try again in 15 minutes", 429)),
});
