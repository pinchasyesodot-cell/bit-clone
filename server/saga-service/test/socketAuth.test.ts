import { jest } from "@jest/globals";
import jwt from "jsonwebtoken";
import type { ExtendedError } from "socket.io";
import { config } from "../src/config/env.js";
import type { AppSocket } from "../src/types/socket.js";

jest.unstable_mockModule("../src/utils/logger.js", () => ({
    logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

const { socketAuth } = await import("../src/middlewares/socketAuth.js");

type FakeSocket = {
    handshake: { auth: { token?: string }; headers: { cookie?: string } };
    data: { userId?: string };
};

const runAuth = (token?: string, cookie?: string) => {
    const socket: FakeSocket = {
        handshake: { auth: token === undefined ? {} : { token }, headers: cookie === undefined ? {} : { cookie } },
        data: {},
    };
    const next = jest.fn<(err?: ExtendedError) => void>();
    socketAuth(socket as unknown as AppSocket, next);
    return { socket, next };
};

const sign = (payload: object, secret: string = config.JWT_SECRET, options: jwt.SignOptions = {}): string =>
    jwt.sign(payload, secret, options);

describe("socketAuth", () => {
    it("accepts a valid token and stores the userId as a string on the socket", () => {
        const { socket, next } = runAuth(sign({ userId: "123456789" }));

        expect(next).toHaveBeenCalledTimes(1);
        expect(next).toHaveBeenCalledWith();
        expect(socket.data.userId).toBe("123456789");
    });

    it("takes the token from the login cookie when auth has none", () => {
        const { socket, next } = runAuth(undefined, `token=${sign({ userId: "012345678" })}`);

        expect(next).toHaveBeenCalledWith();
        expect(socket.data.userId).toBe("012345678");
    });

    it("rejects a bad token in the cookie", () => {
        const { socket, next } = runAuth(undefined, "token=garbage");

        expect(next.mock.calls[0]?.[0]?.message).toBe("Unauthorized");
        expect(socket.data.userId).toBeUndefined();
    });

    it.each([
        ["no token", undefined],
        ["garbage instead of a token", "not-a-real-token"],
        ["a token signed with another secret", sign({ userId: "123456789" }, "another-secret")],
        ["an expired token", sign({ userId: "123456789" }, config.JWT_SECRET, { expiresIn: -10 })],
        [
            "a token signed with another algorithm",
            sign({ userId: "123456789" }, config.JWT_SECRET, { algorithm: "HS512" }),
        ],
        ["a valid token without a userId", sign({})],
        ["a valid token whose userId is not 9 digits", sign({ userId: "abc" })],
        ["a valid token whose userId is a number instead of a string", sign({ userId: 123456789 })],
    ])("rejects %s", (_label, token) => {
        const { socket, next } = runAuth(token);

        expect(next).toHaveBeenCalledTimes(1);
        const error = next.mock.calls[0]?.[0];
        expect(error).toBeInstanceOf(Error);
        expect(error?.message).toBe("Unauthorized");
        expect(socket.data.userId).toBeUndefined();
    });
});
