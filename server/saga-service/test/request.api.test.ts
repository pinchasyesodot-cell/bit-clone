import { jest } from "@jest/globals";
import jwt from "jsonwebtoken";
import { config } from "../src/config/env.js";
import type { NewRequest, RequestListQuery } from "../src/interfaces/RequestType.js";

const mockCreate = jest.fn<(userId: string, input: NewRequest) => Promise<object>>();
const mockList = jest.fn<(userId: string, query: RequestListQuery) => Promise<object>>();
const mockSummary = jest.fn<(userId: string) => Promise<object>>();
const mockGet = jest.fn<(userId: string, requestId: string) => Promise<object>>();
const mockApprove = jest.fn<(userId: string, requestId: string) => Promise<object>>();
const mockDecline = jest.fn<(userId: string, requestId: string) => Promise<object>>();

jest.unstable_mockModule("../src/managers/request.manager.js", () => ({
    RequestManager: {
        create: mockCreate,
        list: mockList,
        summary: mockSummary,
        get: mockGet,
        approve: mockApprove,
        decline: mockDecline,
    },
}));
jest.unstable_mockModule("../src/config/rabbitmq.js", () => ({
    rabbitMQConfig: { publishMessage: jest.fn(), consumeMessages: jest.fn() },
}));
jest.unstable_mockModule("../src/utils/logger.js", () => ({
    logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

const { default: request } = await import("supertest");
const { default: server } = await import("../src/server.js");

const ME = "012345678";
const REQUEST_ID = "0193f2a4-6b1c-7d3e-a1b2-c3d4e5f60718";
const cookie = `token=${jwt.sign({ userId: ME }, config.JWT_SECRET)}`;

beforeEach(() => {
    for (const mock of [mockCreate, mockList, mockSummary, mockGet, mockApprove, mockDecline]) {
        mock.mockResolvedValue({ ok: true });
    }
});

describe("POST /api/requests", () => {
    const post = (body: object) => request(server).post("/api/requests").set("Cookie", cookie).send(body);

    it("creates a request for the user in the login cookie", async () => {
        const res = await post({ targetId: "987654321", type: "SEND", amount: 250, description: "  dinner  " });

        expect(res.status).toBe(201);
        expect(mockCreate).toHaveBeenCalledWith(ME, {
            targetId: "987654321",
            type: "SEND",
            amount: 250,
            description: "dinner",
        });
    });

    it("defaults the description to empty", async () => {
        await post({ targetId: "987654321", type: "REQUEST", amount: 250 });
        expect(mockCreate).toHaveBeenCalledWith(ME, expect.objectContaining({ description: "" }));
    });

    it.each([
        ["a missing type", { targetId: "987654321", amount: 1 }, "Type is a required field"],
        ["an unknown type", { targetId: "987654321", type: "STEAL", amount: 1 }, "Type must be REQUEST or SEND"],
        ["a target that is not 9 digits", { targetId: "12", type: "SEND", amount: 1 }, "must be exactly 9 digits"],
        ["a fractional amount", { targetId: "987654321", type: "SEND", amount: 1.5 }, "whole number of agorot"],
        [
            "a long description",
            { targetId: "987654321", type: "SEND", amount: 1, description: "x".repeat(201) },
            "at most 200 characters",
        ],
        [
            "a creatorId from the client",
            { targetId: "987654321", type: "SEND", amount: 1, creatorId: "111111111" },
            "not allowed",
        ],
    ])("rejects %s with 400", async (_label, body, message) => {
        const res = await post(body);

        expect(res.status).toBe(400);
        expect((res.body as { error: string }).error).toContain(message);
        expect(mockCreate).not.toHaveBeenCalled();
    });

    it("needs a token", async () => {
        const res = await request(server).post("/api/requests").send({});
        expect(res.status).toBe(401);
    });
});

describe("GET /api/requests", () => {
    it("passes defaults when there is no query", async () => {
        const res = await request(server).get("/api/requests").set("Cookie", cookie);

        expect(res.status).toBe(200);
        expect(mockList).toHaveBeenCalledWith(ME, { box: "all", page: 1, limit: 20 });
    });

    it("converts the query to numbers", async () => {
        await request(server).get("/api/requests?box=incoming&status=COMPLETED&page=2&limit=5").set("Cookie", cookie);

        expect(mockList).toHaveBeenCalledWith(ME, { box: "incoming", status: "COMPLETED", page: 2, limit: 5 });
    });

    it.each([["box=mine"], ["status=LOST"], ["limit=101"], ["page=0"]])("rejects %s", async (query) => {
        const res = await request(server).get(`/api/requests?${query}`).set("Cookie", cookie);
        expect(res.status).toBe(400);
        expect(mockList).not.toHaveBeenCalled();
    });
});

describe("the other routes", () => {
    it("GET /summary is not mistaken for a request id", async () => {
        const res = await request(server).get("/api/requests/summary").set("Cookie", cookie);

        expect(res.status).toBe(200);
        expect(mockSummary).toHaveBeenCalledWith(ME);
        expect(mockGet).not.toHaveBeenCalled();
    });

    it.each([
        ["get", "get", "", mockGet],
        ["approve", "post", "/approve", mockApprove],
        ["decline", "post", "/decline", mockDecline],
    ] as const)("%s passes the user and the request id", async (_label, method, suffix, mock) => {
        const res = await request(server)[method](`/api/requests/${REQUEST_ID}${suffix}`).set("Cookie", cookie);

        expect(res.status).toBe(200);
        expect(mock).toHaveBeenCalledWith(ME, REQUEST_ID);
    });

    it("rejects a request id that is not a UUID v7", async () => {
        const res = await request(server).post("/api/requests/123/approve").set("Cookie", cookie);

        expect(res.status).toBe(400);
        expect(mockApprove).not.toHaveBeenCalled();
    });
});
