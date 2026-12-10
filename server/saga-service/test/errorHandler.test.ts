import { jest } from "@jest/globals";
import type { NextFunction, Request, Response } from "express";
import { mongo } from "mongoose";
import { errorHandler } from "../src/middlewares/errorHandler.js";

const fakeResponse = () => {
    const res = {
        status: jest.fn<(code: number) => Response>(),
        json: jest.fn<(body: unknown) => Response>(),
    };
    res.status.mockReturnValue(res as unknown as Response);
    res.json.mockReturnValue(res as unknown as Response);
    return res;
};

describe("errorHandler", () => {
    it("answers a duplicate key error with a single 409, and sends nothing after it", () => {
        const res = fakeResponse();
        const duplicate = new mongo.MongoServerError({
            message: "E11000 duplicate key error",
            code: 11000,
            keyPattern: { sagaId: 1 },
        });

        errorHandler(duplicate, {} as Request, res as unknown as Response, (() => undefined) as NextFunction);

        expect(res.status).toHaveBeenCalledTimes(1);
        expect(res.status).toHaveBeenCalledWith(409);
        expect(res.json).toHaveBeenCalledTimes(1);
        expect(res.json).toHaveBeenCalledWith({ error: "Conflict: Duplicate value entered" });
    });
});
