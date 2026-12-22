import request from "supertest";
import jwt from "jsonwebtoken";
import server from "../src/server.js";
import { config } from "../src/config/env.js";

const validUser = { userId: "123456789", userName: "dana", password: "Test1234!" };

const sign = (payload: object, secret: string = config.JWT_SECRET, options: jwt.SignOptions = {}): string =>
    jwt.sign(payload, secret, options);

// Keeps the header and signature, swaps the payload for text that is not JSON.
const withPayloadNotJson = (token: string): string => {
    const [header, , signature] = token.split(".");
    return `${header}.${Buffer.from("{not json").toString("base64url")}.${signature}`;
};

const getProfile = (authorization?: string) => {
    const req = request(server).get("/api/users/profile");
    return authorization === undefined ? req : req.set("Authorization", authorization);
};

describe("validation messages reach the client", () => {
    it.each([
        ["a userId that is too short", { ...validUser, userId: "5" }, /9 digits/],
        ["a password longer than 72 characters", { ...validUser, password: "a".repeat(73) }, /at most 72/],
        ["a password in Hebrew letters", { ...validUser, password: "שלום123456" }, /only English letters/],
        ["a password shorter than 6 characters", { ...validUser, password: "12345" }, /at least 6/],
        ["an unknown field", { ...validUser, isAdmin: true }, /isAdmin/],
        ["a missing userName", { userId: validUser.userId, password: validUser.password }, /userName/],
    ])("POST /api/users with %s answers 400 with the reason", async (_label, body, reason) => {
        const res = await request(server).post("/api/users").send(body);
        expect(res.status).toBe(400);
        expect((res.body as { error: string }).error).toMatch(reason);
    });

    it("POST /api/users/login with an empty body answers 400 with the reason", async () => {
        const res = await request(server).post("/api/users/login").send({});
        expect(res.status).toBe(400);
        expect((res.body as { error: string }).error).toMatch(/User ID/);
    });
});

describe("GET /api/users/profile rejects bad credentials before touching the database", () => {
    it.each([
        ["no Authorization header", undefined, "Missing token"],
        ["a token without the Bearer prefix", sign({ userId: validUser.userId }), "Invalid token"],
        ["a different scheme (Basic)", `Basic ${sign({ userId: validUser.userId })}`, "Invalid token"],
        ["garbage instead of a token", "Bearer not-a-real-token", "Unauthorized: Invalid token"],
        [
            "a token signed with another secret",
            `Bearer ${sign({ userId: validUser.userId }, "another-secret")}`,
            "Unauthorized: Invalid token",
        ],
        [
            "a token signed with another algorithm",
            `Bearer ${sign({ userId: validUser.userId }, config.JWT_SECRET, { algorithm: "HS512" })}`,
            "Unauthorized: Invalid token",
        ],
        [
            "a token whose payload is not JSON",
            `Bearer ${withPayloadNotJson(sign({ userId: validUser.userId }))}`,
            "Unauthorized: Invalid token",
        ],
        [
            "an expired token",
            `Bearer ${sign({ userId: validUser.userId }, config.JWT_SECRET, { expiresIn: -10 })}`,
            "Unauthorized: Token expired",
        ],
        ["a valid token without a userId", `Bearer ${sign({ userName: "dana" })}`, "Invalid token"],
        ["a valid token whose userId is not 9 digits", `Bearer ${sign({ userId: "abc" })}`, "Invalid token"],
        ["a valid token whose userId is a number", `Bearer ${sign({ userId: 123456789 })}`, "Invalid token"],
    ])("answers 401 for %s, says why and nothing more", async (_label, authorization, error) => {
        const res = await getProfile(authorization);
        expect(res.status).toBe(401);
        expect(res.body).toEqual({ error });
    });
});
