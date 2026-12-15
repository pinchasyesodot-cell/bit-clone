import { jest } from "@jest/globals";
import type { User } from "../src/interfaces/userType.js";

// No database: every login fails as for a user that does not exist.
const mockGetUserLogin = jest.fn<(userId: string) => Promise<User | null>>();
jest.unstable_mockModule("../src/repository/user.repository.js", () => ({
    UserRepository: { getUserLogin: mockGetUserLogin },
}));
jest.unstable_mockModule("../src/config/rabbitmq.js", () => ({
    rabbitMQConfig: { publishMessage: jest.fn() },
}));

const { default: request } = await import("supertest");
const { default: server } = await import("../src/server.js");
const { config } = await import("../src/config/env.js");
const { Hash } = await import("../src/utils/hash.js");

// The service runs behind nginx (trust proxy 1), so the client address comes from X-Forwarded-For.
const login = (userId: string, password = "Wrong123!", address = "203.0.113.1") =>
    request(server).post("/api/users/login").set("X-Forwarded-For", address).send({ userId, password });

beforeEach(() => {
    mockGetUserLogin.mockResolvedValue(null);
});

describe("login rate limit", () => {
    it("allows LOGIN_RATE_LIMIT failed logins per user ID, then answers 429 without checking the password", async () => {
        expect(config.LOGIN_RATE_LIMIT).toBe(5);
        for (let attempt = 0; attempt < 5; attempt++) {
            expect((await login("400000001")).status).toBe(401);
        }

        const blocked = await login("400000001");

        expect(blocked.status).toBe(429);
        expect(blocked.body).toEqual({ error: "Too many failed logins, try again in 15 minutes" });
        expect(mockGetUserLogin).toHaveBeenCalledTimes(5);
    });

    it("counts each user ID on its own, so one blocked ID does not block another", async () => {
        for (let attempt = 0; attempt < 5; attempt++) await login("400000002");

        expect((await login("400000002")).status).toBe(429);
        expect((await login("400000003")).status).toBe(401);
    });

    it("counts each client address on its own, so a stranger cannot lock the owner out", async () => {
        for (let attempt = 0; attempt < 5; attempt++) await login("400000005", "Wrong123!", "198.51.100.7");

        expect((await login("400000005", "Wrong123!", "198.51.100.7")).status).toBe(429);
        expect((await login("400000005", "Wrong123!", "203.0.113.50")).status).toBe(401);
    });

    it("does not count a successful login", async () => {
        const password = "Right123!";
        const user = { userId: "400000004", userName: "ok", password: await Hash.hashPassword(password) };
        mockGetUserLogin.mockResolvedValue(user);

        for (let attempt = 0; attempt < 7; attempt++) {
            expect((await login(user.userId, password)).status).toBe(200);
        }
    });

    it("does not count a request that fails validation", async () => {
        for (let attempt = 0; attempt < 7; attempt++) {
            expect((await request(server).post("/api/users/login").send({ userId: "1" })).status).toBe(400);
        }
    });
});
