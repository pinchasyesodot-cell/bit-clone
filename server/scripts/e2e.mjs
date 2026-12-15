// End-to-end check of the running stack, through nginx, the way the web client talks to it:
// signup, login with the cookie, search, accounts, money requests, transfers, refund, and Socket.IO events.
//
// Usage (from the server folder, with `docker compose up` running):
//   node scripts/e2e.mjs
// Every run makes new users with random IDs, so it can run again on the same data.
// The refund check freezes an account through `docker exec` (container db-account).

import { execFileSync } from "node:child_process";
import { randomInt, randomUUID } from "node:crypto";
import { createRequire } from "node:module";

const BASE_URL = process.env.BASE_URL ?? "http://localhost";
const PASSWORD = "E2e-Test-1234";
// socket.io-client is a dev dependency of saga-service (npm ci there first)
const { io } = createRequire(new URL("../saga-service/package.json", import.meta.url))("socket.io-client");

let failures = 0;
const check = (label, ok, detail = "") => {
    console.log(`${ok ? "  ✓" : "  ✗"} ${label}${ok || !detail ? "" : `  (${detail})`}`);
    if (!ok) failures++;
};
const section = (title) => console.log(`\n${title}`);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const call = async (method, path, { body, cookie, headers = {} } = {}) => {
    const res = await fetch(`${BASE_URL}${path}`, {
        method,
        headers: {
            ...(body && { "Content-Type": "application/json" }),
            ...(cookie && { Cookie: cookie }),
            ...headers,
        },
        ...(body && { body: JSON.stringify(body) }),
    });
    const text = await res.text();
    let parsed;
    try {
        parsed = text ? JSON.parse(text) : undefined;
    } catch {
        parsed = text;
    }
    return { status: res.status, body: parsed, headers: res.headers };
};

const waitFor = async (label, read, done, timeoutMs = 20_000) => {
    const start = Date.now();
    let last;
    while (Date.now() - start < timeoutMs) {
        last = await read();
        if (done(last)) return last;
        await sleep(300);
    }
    throw new Error(`timed out waiting for ${label}; last: ${JSON.stringify(last?.body ?? last)}`);
};

const newId = (leadingZero = false) =>
    leadingZero ? `0${String(randomInt(10_000_000, 99_999_999))}` : String(randomInt(100_000_000, 999_999_999));

const signupAndLogin = async (userId, userName) => {
    const signup = await call("POST", "/api/users", {
        body: { userId, userName, password: PASSWORD },
    });
    check(`signup ${userName} (${userId})`, signup.status === 201, `${signup.status} ${JSON.stringify(signup.body)}`);
    const login = await call("POST", "/api/users/login", {
        body: { userId, password: PASSWORD },
    });
    const setCookie = login.headers.getSetCookie()[0] ?? "";
    check(`login ${userName} sets an httpOnly cookie`, login.status === 200 && /HttpOnly/i.test(setCookie));
    return setCookie.split(";")[0];
};

const balanceOf = async (cookie) => (await call("GET", "/api/accounts/me", { cookie })).body?.balance;

const listen = (cookie) => {
    const events = [];
    const socket = io(BASE_URL, {
        extraHeaders: { Cookie: cookie },
        transports: ["websocket"],
        reconnection: false,
    });
    socket.onAny((event, data) => events.push({ event, data }));
    const connected = new Promise((resolve, reject) => {
        socket.on("connect", resolve);
        socket.on("connect_error", reject);
    });
    return { socket, events, connected };
};

const finalRequest = (cookie, requestId) =>
    waitFor(
        `request ${requestId} to finish`,
        () => call("GET", `/api/requests/${requestId}`, { cookie }),
        (res) => ["COMPLETED", "FAILED", "DECLINED"].includes(res.body?.status)
    );

const freeze = (userId, status) =>
    execFileSync("docker", [
        "exec",
        "db-account",
        "mongosh",
        "bit-clone-account",
        "--quiet",
        "--eval",
        `db.accounts.updateOne({ userId: '${userId}' }, { $set: { status: '${status}' } })`,
    ]);

try {
    const A = { id: newId(true), name: `E2E Alice ${randomInt(1000)}` };
    const B = { id: newId(), name: `E2E Bob ${randomInt(1000)}` };

    section("Users and login");
    A.cookie = await signupAndLogin(A.id, A.name);
    B.cookie = await signupAndLogin(B.id, B.name);
    const profile = await call("GET", "/api/users/profile", { cookie: A.cookie });
    check("the cookie alone authenticates, and keeps the leading 0", profile.body?.userId === A.id);
    const numeric = await call("POST", "/api/users", {
        body: { userId: 123456789, userName: "x", password: PASSWORD },
    });
    check("a numeric userId is rejected", numeric.status === 400);

    section("Search");
    const found = await call("GET", `/api/users?search=${encodeURIComponent(B.name.slice(4))}`, { cookie: A.cookie });
    check(
        "finds the other user by part of the name",
        found.body?.some?.((u) => u.userId === B.id)
    );
    const self = await call("GET", `/api/users?search=${encodeURIComponent(A.name)}`, { cookie: A.cookie });
    check("never returns the searcher", Array.isArray(self.body) && !self.body.some((u) => u.userId === A.id));
    const byIds = await call("GET", `/api/users?ids=${B.id}`, {
        cookie: A.cookie,
    });
    check("looks up names by IDs", byIds.body?.[0]?.userName === B.name);

    section("Accounts");
    await waitFor(
        "both accounts",
        async () => [await balanceOf(A.cookie), await balanceOf(B.cookie)],
        (b) => b.every((x) => typeof x === "number")
    );
    let [balanceA, balanceB] = [await balanceOf(A.cookie), await balanceOf(B.cookie)];
    check(
        "each new account starts with OPENING_BALANCE (10,000 ₪)",
        balanceA === 1_000_000 && balanceB === 1_000_000,
        `${balanceA}, ${balanceB}`
    );

    const a = listen(A.cookie);
    const b = listen(B.cookie);
    await Promise.all([a.connected, b.connected]);
    check("both connect to Socket.IO with the login cookie", a.socket.connected && b.socket.connected);

    section("Request: A asks B for 25 ₪, B approves");
    const asked = await call("POST", "/api/requests", {
        cookie: A.cookie,
        body: {
            targetId: B.id,
            type: "REQUEST",
            amount: 2_500,
            description: "e2e pizza",
        },
    });
    check(
        "created as PENDING, B pays A",
        asked.status === 201 && asked.body.status === "PENDING" && asked.body.payerId === B.id
    );
    await sleep(500);
    check(
        "B hears request:created",
        b.events.some((e) => e.event === "request:created" && e.data.requestId === asked.body.requestId)
    );
    const summary = await call("GET", "/api/requests/summary", {
        cookie: B.cookie,
    });
    check(
        "B's summary shows 1 pending from A",
        summary.body?.some?.((s) => s.userId === A.id && s.incomingPending === 1)
    );
    const byCreator = await call("POST", `/api/requests/${asked.body.requestId}/approve`, { cookie: A.cookie });
    check("the creator cannot approve (403)", byCreator.status === 403);
    const approved = await call("POST", `/api/requests/${asked.body.requestId}/approve`, { cookie: B.cookie });
    check("B approves", approved.status === 200 && Boolean(approved.body.sagaId));
    const done = await finalRequest(A.cookie, asked.body.requestId);
    check("the request ends COMPLETED", done.body.status === "COMPLETED", done.body.status);
    check(
        "A +25 ₪, B -25 ₪",
        (await balanceOf(A.cookie)) === balanceA + 2_500 && (await balanceOf(B.cookie)) === balanceB - 2_500
    );
    balanceA += 2_500;
    balanceB -= 2_500;
    await sleep(300);
    check(
        "both sides hear saga:completed",
        [a, b].every((s) =>
            s.events.some((e) => e.event === "saga:completed" && e.data.sagaId === approved.body.sagaId)
        )
    );
    const stranger = await call("GET", `/api/saga/${approved.body.sagaId}`, {
        cookie: await signupAndLogin(newId(), "E2E Stranger"),
    });
    check("a third user cannot see the saga (404)", stranger.status === 404);

    section("Request: A offers B 10 ₪, B declines");
    const offered = await call("POST", "/api/requests", {
        cookie: A.cookie,
        body: { targetId: B.id, type: "SEND", amount: 1_000 },
    });
    const declined = await call("POST", `/api/requests/${offered.body.requestId}/decline`, { cookie: B.cookie });
    check("declined", declined.status === 200 && declined.body.status === "DECLINED");
    await sleep(500);
    check(
        "A hears request:declined",
        a.events.some((e) => e.event === "request:declined" && e.data.requestId === offered.body.requestId)
    );
    const late = await call("POST", `/api/requests/${offered.body.requestId}/approve`, { cookie: B.cookie });
    check(
        "approving after declining answers 409, no money moves",
        late.status === 409 && (await balanceOf(A.cookie)) === balanceA
    );

    section("Double click on approve");
    const twice = await call("POST", "/api/requests", {
        cookie: A.cookie,
        body: { targetId: B.id, type: "REQUEST", amount: 700 },
    });
    const [first, second] = await Promise.all([
        call("POST", `/api/requests/${twice.body.requestId}/approve`, {
            cookie: B.cookie,
        }),
        call("POST", `/api/requests/${twice.body.requestId}/approve`, {
            cookie: B.cookie,
        }),
    ]);
    check(
        "both clicks answer 200 with the same saga",
        first.status === 200 && second.status === 200 && first.body.sagaId === second.body.sagaId,
        `${first.status}/${second.status}`
    );
    await finalRequest(A.cookie, twice.body.requestId);
    check(
        "the money moved once",
        (await balanceOf(A.cookie)) === balanceA + 700 && (await balanceOf(B.cookie)) === balanceB - 700
    );
    balanceA += 700;
    balanceB -= 700;

    section("Direct transfer with an Idempotency-Key");
    const key = randomUUID();
    const send = () =>
        call("POST", "/api/saga", {
            cookie: A.cookie,
            headers: { "Idempotency-Key": key },
            body: { receiverId: B.id, amount: 300 },
        });
    const sent = await send();
    const again = await send();
    check(
        "the first answers 201, the retry 200 with the same saga",
        sent.status === 201 && again.status === 200 && again.body.sagaId === sent.body.sagaId
    );
    await waitFor(
        "the transfer",
        () => call("GET", `/api/saga/${sent.body.sagaId}`, { cookie: B.cookie }),
        (r) => r.body?.status === "COMPLETED"
    );
    check("transferred once", (await balanceOf(B.cookie)) === balanceB + 300);
    balanceA -= 300;
    balanceB += 300;

    section("Refund: the receiver's account is frozen");
    freeze(B.id, "FROZEN");
    try {
        const refused = await call("POST", "/api/saga", {
            cookie: A.cookie,
            body: { receiverId: B.id, amount: 5_000 },
        });
        const failed = await waitFor(
            "the refund",
            () => call("GET", `/api/saga/${refused.body.sagaId}`, { cookie: A.cookie }),
            (r) => r.body?.status === "FAILED"
        );
        check("the saga ends FAILED", failed.body.status === "FAILED");
        check("A got the money back", (await balanceOf(A.cookie)) === balanceA);
        check(
            "A heard saga:compensating, then saga:failed",
            ["saga:compensating", "saga:failed"].every((name) =>
                a.events.some((e) => e.event === name && e.data.sagaId === refused.body.sagaId)
            )
        );
    } finally {
        freeze(B.id, "ACTIVE");
    }

    section("Failed-login limit and logout");
    const victim = newId();
    const wrong = () =>
        call("POST", "/api/users/login", {
            body: { userId: victim, password: "Wrong-12345" },
        });
    const statuses = [];
    for (let i = 0; i < 6; i++) statuses.push((await wrong()).status);
    check(
        "5 failed logins answer 401, the 6th 429",
        statuses.slice(0, 5).every((s) => s === 401) && statuses[5] === 429,
        statuses.join(",")
    );
    const out = await call("POST", "/api/users/logout", { cookie: A.cookie });
    check("logout clears the cookie", out.status === 204 && /token=;/.test(out.headers.getSetCookie()[0] ?? ""));

    a.socket.close();
    b.socket.close();
} catch (error) {
    failures++;
    console.error(`\n  ✗ stopped: ${error instanceof Error ? error.message : String(error)}`);
}

console.log(failures === 0 ? "\nAll end-to-end checks passed." : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
