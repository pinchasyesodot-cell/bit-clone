import { jest } from "@jest/globals";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { RequestRepository } from "../src/repository/request.repository.js";
import { requestModel } from "../src/models/requestModel.js";
import { sagaModel } from "../src/models/sagaModel.js";
import { RequestDecision, RequestType, type MoneyRequest } from "../src/interfaces/RequestType.js";
import { SagaStatus } from "../src/interfaces/SagaType.js";

jest.setTimeout(120_000);

let mongod: MongoMemoryServer;

const ME = "111111111";
const OTHER = "222222222";
const THIRD = "333333333";

let counter = 0;
const nextId = (): string => `0193f2a4-6b1c-7d3e-a1b2-${String(++counter).padStart(12, "0")}`;

const newRequest = (overrides: Partial<Omit<MoneyRequest, "createdAt">> = {}): Omit<MoneyRequest, "createdAt"> => ({
    requestId: nextId(),
    type: RequestType.REQUEST,
    creatorId: ME,
    targetId: OTHER,
    amount: 500,
    description: "pizza",
    decision: RequestDecision.PENDING,
    ...overrides,
});

const sagaFor = async (requestId: string, status: SagaStatus): Promise<string> => {
    const sagaId = nextId();
    await sagaModel.create({ sagaId, senderId: OTHER, receiverId: ME, amount: 500, status, requestId });
    return sagaId;
};

beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    await requestModel.init();
    await sagaModel.init();
});

afterAll(async () => {
    await mongoose.disconnect();
    await mongod.stop();
});

beforeEach(async () => {
    await requestModel.deleteMany({});
    await sagaModel.deleteMany({});
});

describe("RequestRepository.create and findById", () => {
    it("stores the request and returns it with createdAt and without database fields", async () => {
        const input = newRequest();

        const saved = await RequestRepository.create(input);

        const found = await RequestRepository.findById(input.requestId);

        expect(saved).toEqual({ ...input, createdAt: saved.createdAt });
        expect(saved.createdAt).toBeInstanceOf(Date);
        expect(found).toEqual({ ...input, createdAt: saved.createdAt });
    });

    it("refuses a description longer than 200 characters", async () => {
        await expect(RequestRepository.create(newRequest({ description: "x".repeat(201) }))).rejects.toThrow();
    });
});

describe("RequestRepository.decide", () => {
    it("decides a PENDING request once and stamps decidedAt", async () => {
        const { requestId } = await RequestRepository.create(newRequest());

        const approved = await RequestRepository.decide(requestId, RequestDecision.APPROVED);

        expect(approved?.decision).toBe(RequestDecision.APPROVED);
        expect(approved?.decidedAt).toBeInstanceOf(Date);
        expect(await RequestRepository.decide(requestId, RequestDecision.DECLINED)).toBeNull();
    });

    it("lets exactly one of a racing approve and decline win", async () => {
        const { requestId } = await RequestRepository.create(newRequest());

        const results = await Promise.all([
            RequestRepository.decide(requestId, RequestDecision.APPROVED),
            RequestRepository.decide(requestId, RequestDecision.DECLINED),
        ]);

        expect(results.filter((result) => result !== null)).toHaveLength(1);
    });
});

describe("RequestRepository status (read from the saga)", () => {
    it.each([
        ["PENDING while waiting for the target", RequestDecision.PENDING, undefined, "PENDING"],
        ["DECLINED when the target said no", RequestDecision.DECLINED, undefined, "DECLINED"],
        ["PROCESSING when approved but the saga is not stored yet", RequestDecision.APPROVED, undefined, "PROCESSING"],
        ["PROCESSING while the debit is not confirmed", RequestDecision.APPROVED, SagaStatus.PENDING, "PROCESSING"],
        ["the saga status after that", RequestDecision.APPROVED, SagaStatus.COMPENSATING, "COMPENSATING"],
        ["COMPLETED when the saga completed", RequestDecision.APPROVED, SagaStatus.COMPLETED, "COMPLETED"],
        ["FAILED when the saga failed", RequestDecision.APPROVED, SagaStatus.FAILED, "FAILED"],
    ])("is %s", async (_label, decision, sagaStatus, expected) => {
        const { requestId } = await RequestRepository.create(newRequest({ decision }));
        const sagaId = sagaStatus ? await sagaFor(requestId, sagaStatus) : undefined;

        const view = await RequestRepository.findView(requestId);

        expect(view?.status).toBe(expected);
        expect(view?.sagaId).toBe(sagaId);
        expect(view).not.toHaveProperty("decision");
        expect(view).not.toHaveProperty("_id");
    });

    it("says who pays whom", async () => {
        const asked = await RequestRepository.create(newRequest({ type: RequestType.REQUEST }));
        const offered = await RequestRepository.create(newRequest({ type: RequestType.SEND }));

        expect(await RequestRepository.findView(asked.requestId)).toMatchObject({ payerId: OTHER, payeeId: ME });
        expect(await RequestRepository.findView(offered.requestId)).toMatchObject({ payerId: ME, payeeId: OTHER });
    });

    it("returns null for an unknown request", async () => {
        expect(await RequestRepository.findView(nextId())).toBeNull();
    });
});

describe("RequestRepository.list", () => {
    const query = { box: "all" as const, page: 1, limit: 20 };

    it("lists the user's incoming and outgoing requests, newest first, and nobody else's", async () => {
        const outgoing = await RequestRepository.create(newRequest({ creatorId: ME, targetId: OTHER }));
        const incoming = await RequestRepository.create(newRequest({ creatorId: OTHER, targetId: ME }));
        await RequestRepository.create(newRequest({ creatorId: OTHER, targetId: THIRD }));

        const all = await RequestRepository.list(ME, query);
        const inbox = await RequestRepository.list(ME, { ...query, box: "incoming" });
        const sent = await RequestRepository.list(ME, { ...query, box: "outgoing" });

        expect(all.items.map((item) => item.requestId)).toEqual([incoming.requestId, outgoing.requestId]);
        expect(all.total).toBe(2);
        expect(inbox.items.map((item) => item.requestId)).toEqual([incoming.requestId]);
        expect(sent.items.map((item) => item.requestId)).toEqual([outgoing.requestId]);
    });

    it("filters by the status read from the saga", async () => {
        const done = await RequestRepository.create(newRequest({ decision: RequestDecision.APPROVED }));
        await sagaFor(done.requestId, SagaStatus.COMPLETED);
        await RequestRepository.create(newRequest());

        const completed = await RequestRepository.list(ME, { ...query, status: SagaStatus.COMPLETED });

        expect(completed.items.map((item) => item.requestId)).toEqual([done.requestId]);
        expect(completed.total).toBe(1);
    });

    it("pages through the results and counts them all", async () => {
        for (let i = 0; i < 5; i++) await RequestRepository.create(newRequest());

        const second = await RequestRepository.list(ME, { ...query, page: 2, limit: 2 });
        const past = await RequestRepository.list(ME, { ...query, page: 4, limit: 2 });

        expect(second.items).toHaveLength(2);
        expect(second.total).toBe(5);
        expect(past.items).toHaveLength(0);
        expect(past.total).toBe(5);
    });
});

describe("RequestRepository.summary", () => {
    it("counts pending requests per other user, in both directions", async () => {
        await RequestRepository.create(newRequest({ creatorId: OTHER, targetId: ME }));
        await RequestRepository.create(newRequest({ creatorId: OTHER, targetId: ME }));
        await RequestRepository.create(newRequest({ creatorId: ME, targetId: OTHER }));
        await RequestRepository.create(newRequest({ creatorId: ME, targetId: THIRD }));
        await RequestRepository.create(
            newRequest({ creatorId: ME, targetId: THIRD, decision: RequestDecision.APPROVED })
        );
        await RequestRepository.create(newRequest({ creatorId: OTHER, targetId: THIRD }));

        expect(await RequestRepository.summary(ME)).toEqual([
            { userId: OTHER, incomingPending: 2, outgoingPending: 1 },
            { userId: THIRD, incomingPending: 0, outgoingPending: 1 },
        ]);
    });
});

describe("RequestRepository.findApprovedWithoutSaga", () => {
    it("finds approved requests older than the cutoff until their saga is marked as started", async () => {
        const { requestId } = await RequestRepository.create(newRequest());
        await RequestRepository.decide(requestId, RequestDecision.APPROVED);
        await RequestRepository.create(newRequest());
        const inTheFuture = new Date(Date.now() + 60_000);

        expect((await RequestRepository.findApprovedWithoutSaga(inTheFuture)).map((r) => r.requestId)).toEqual([
            requestId,
        ]);
        expect(await RequestRepository.findApprovedWithoutSaga(new Date(Date.now() - 60_000))).toHaveLength(0);

        await RequestRepository.markSagaStarted(requestId);
        expect(await RequestRepository.findApprovedWithoutSaga(inTheFuture)).toHaveLength(0);
    });
});
