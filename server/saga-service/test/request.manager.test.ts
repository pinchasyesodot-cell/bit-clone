import { jest } from "@jest/globals";
import { RequestDecision, RequestType, type MoneyRequest, type RequestView } from "../src/interfaces/RequestType.js";
import { SagaStatus, type Saga, type SagaWithoutIdAndStatus } from "../src/interfaces/SagaType.js";

const mockCreate = jest.fn<(request: Omit<MoneyRequest, "createdAt">) => Promise<MoneyRequest>>();
const mockFindById = jest.fn<(requestId: string) => Promise<MoneyRequest | null>>();
const mockDecide = jest.fn<(requestId: string, decision: RequestDecision) => Promise<MoneyRequest | null>>();
const mockMarkSagaStarted = jest.fn<(requestId: string) => Promise<void>>();
const mockFindApprovedWithoutSaga = jest.fn<(cutoff: Date) => Promise<MoneyRequest[]>>();
const mockFindView = jest.fn<(requestId: string) => Promise<RequestView | null>>();
const mockCreateSaga =
    jest.fn<(saga: SagaWithoutIdAndStatus, key?: string) => Promise<{ saga: Saga; created: boolean }>>();
const mockEmit = jest.fn<(userId: string, event: string, data: unknown) => void>();

jest.unstable_mockModule("../src/repository/request.repository.js", () => ({
    RequestRepository: {
        create: mockCreate,
        findById: mockFindById,
        decide: mockDecide,
        markSagaStarted: mockMarkSagaStarted,
        findApprovedWithoutSaga: mockFindApprovedWithoutSaga,
        findView: mockFindView,
        list: jest.fn(),
        summary: jest.fn(),
    },
}));
jest.unstable_mockModule("../src/managers/saga.manager.js", () => ({
    SagaManager: { createSaga: mockCreateSaga },
}));
jest.unstable_mockModule("../src/service/socket.service.js", () => ({
    default: { emitToUser: mockEmit },
}));
jest.unstable_mockModule("../src/utils/logger.js", () => ({
    logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

const { RequestManager } = await import("../src/managers/request.manager.js");

const CREATOR = "111111111";
const TARGET = "222222222";
const STRANGER = "333333333";
const REQUEST_ID = "0193f2a4-6b1c-7d3e-a1b2-c3d4e5f60718";
const CREATED_AT = new Date("2026-12-10T10:00:00Z");

const makeRequest = (overrides: Partial<MoneyRequest> = {}): MoneyRequest => ({
    requestId: REQUEST_ID,
    type: RequestType.REQUEST,
    creatorId: CREATOR,
    targetId: TARGET,
    amount: 500,
    description: "pizza",
    decision: RequestDecision.PENDING,
    createdAt: CREATED_AT,
    ...overrides,
});

const viewFor = (status: RequestView["status"]): RequestView => ({
    requestId: REQUEST_ID,
    type: RequestType.REQUEST,
    creatorId: CREATOR,
    targetId: TARGET,
    amount: 500,
    description: "pizza",
    createdAt: CREATED_AT,
    payerId: TARGET,
    payeeId: CREATOR,
    status,
});

beforeEach(() => {
    RequestManager.isRepairing = false;
    mockCreate.mockImplementation((request) => Promise.resolve({ ...request, createdAt: CREATED_AT }));
    mockFindById.mockResolvedValue(makeRequest());
    mockDecide.mockImplementation((_id, decision) => Promise.resolve(makeRequest({ decision, decidedAt: new Date() })));
    mockMarkSagaStarted.mockResolvedValue(undefined);
    mockFindApprovedWithoutSaga.mockResolvedValue([]);
    mockFindView.mockResolvedValue(viewFor(SagaStatus.PROCESSING));
    mockCreateSaga.mockImplementation((saga) =>
        Promise.resolve({ saga: { ...saga, sagaId: "s", status: SagaStatus.PENDING }, created: true })
    );
});

describe("create", () => {
    it("stores a PENDING request from the user in the token and tells the target", async () => {
        const view = await RequestManager.create(CREATOR, {
            type: RequestType.REQUEST,
            targetId: TARGET,
            amount: 500,
            description: "pizza",
        });

        expect(mockCreate).toHaveBeenCalledWith(
            expect.objectContaining({ creatorId: CREATOR, targetId: TARGET, decision: RequestDecision.PENDING })
        );
        expect(view).toMatchObject({ status: "PENDING", payerId: TARGET, payeeId: CREATOR });
        expect(view).not.toHaveProperty("decision");
        expect(view.requestId).toMatch(/^[0-9a-f-]{36}$/);
        expect(mockEmit).toHaveBeenCalledWith(TARGET, "request:created", view);
    });

    it("refuses a request to yourself and stores nothing", async () => {
        await expect(
            RequestManager.create(CREATOR, { type: RequestType.SEND, targetId: CREATOR, amount: 5, description: "" })
        ).rejects.toMatchObject({ statusCode: 400 });
        expect(mockCreate).not.toHaveBeenCalled();
    });
});

describe("approve", () => {
    it.each([
        ["REQUEST: the target pays the creator", RequestType.REQUEST, TARGET, CREATOR],
        ["SEND: the creator pays the target", RequestType.SEND, CREATOR, TARGET],
    ])("%s", async (_label, type, payer, payee) => {
        mockFindById.mockResolvedValue(makeRequest({ type }));
        mockDecide.mockResolvedValue(makeRequest({ type, decision: RequestDecision.APPROVED }));

        const view = await RequestManager.approve(TARGET, REQUEST_ID);

        expect(mockDecide).toHaveBeenCalledWith(REQUEST_ID, RequestDecision.APPROVED);
        expect(mockCreateSaga).toHaveBeenCalledWith(
            { senderId: payer, receiverId: payee, amount: 500, requestId: REQUEST_ID },
            REQUEST_ID
        );
        expect(mockMarkSagaStarted).toHaveBeenCalledWith(REQUEST_ID);
        expect(view.status).toBe(SagaStatus.PROCESSING);
    });

    it("stores the approval before starting the transfer", async () => {
        await RequestManager.approve(TARGET, REQUEST_ID);

        const decidedAt = mockDecide.mock.invocationCallOrder[0] ?? 0;
        const sagaAt = mockCreateSaga.mock.invocationCallOrder[0] ?? 0;
        expect(decidedAt).toBeLessThan(sagaAt);
    });

    it("approving again starts no second decision and asks for the same saga (idempotent)", async () => {
        mockFindById.mockResolvedValue(makeRequest({ decision: RequestDecision.APPROVED }));

        await RequestManager.approve(TARGET, REQUEST_ID);

        expect(mockDecide).not.toHaveBeenCalled();
        expect(mockCreateSaga).toHaveBeenCalledWith(expect.anything(), REQUEST_ID);
    });

    it("answers 403 to the creator, who cannot approve their own request", async () => {
        await expect(RequestManager.approve(CREATOR, REQUEST_ID)).rejects.toMatchObject({ statusCode: 403 });
        expect(mockDecide).not.toHaveBeenCalled();
        expect(mockCreateSaga).not.toHaveBeenCalled();
    });

    it("answers 404 to anyone else, as if the request did not exist", async () => {
        await expect(RequestManager.approve(STRANGER, REQUEST_ID)).rejects.toMatchObject({ statusCode: 404 });
        mockFindById.mockResolvedValue(null);
        await expect(RequestManager.approve(TARGET, REQUEST_ID)).rejects.toMatchObject({ statusCode: 404 });
        expect(mockCreateSaga).not.toHaveBeenCalled();
    });

    it("answers 409 for a declined request and moves no money", async () => {
        mockFindById.mockResolvedValue(makeRequest({ decision: RequestDecision.DECLINED }));

        await expect(RequestManager.approve(TARGET, REQUEST_ID)).rejects.toMatchObject({ statusCode: 409 });
        expect(mockCreateSaga).not.toHaveBeenCalled();
    });

    it("answers 409 when a decline won the race, and moves no money", async () => {
        mockDecide.mockResolvedValue(null);
        mockFindById
            .mockResolvedValueOnce(makeRequest())
            .mockResolvedValueOnce(makeRequest({ decision: RequestDecision.DECLINED }));

        await expect(RequestManager.approve(TARGET, REQUEST_ID)).rejects.toMatchObject({ statusCode: 409 });
        expect(mockCreateSaga).not.toHaveBeenCalled();
    });

    it("keeps the approval when starting the saga fails, so the repair check can finish it", async () => {
        mockCreateSaga.mockRejectedValue(new Error("mongo is down"));

        await expect(RequestManager.approve(TARGET, REQUEST_ID)).rejects.toThrow("mongo is down");
        expect(mockDecide).toHaveBeenCalledWith(REQUEST_ID, RequestDecision.APPROVED);
        expect(mockMarkSagaStarted).not.toHaveBeenCalled();
    });
});

describe("decline", () => {
    it("declines a pending request and tells the creator", async () => {
        const view = await RequestManager.decline(TARGET, REQUEST_ID);

        expect(mockDecide).toHaveBeenCalledWith(REQUEST_ID, RequestDecision.DECLINED);
        expect(view.status).toBe("DECLINED");
        expect(mockEmit).toHaveBeenCalledWith(CREATOR, "request:declined", view);
        expect(mockCreateSaga).not.toHaveBeenCalled();
    });

    it("declining again answers the request as it is, without a second event", async () => {
        mockFindById.mockResolvedValue(makeRequest({ decision: RequestDecision.DECLINED }));
        mockFindView.mockResolvedValue(viewFor("DECLINED"));

        const view = await RequestManager.decline(TARGET, REQUEST_ID);

        expect(view.status).toBe("DECLINED");
        expect(mockDecide).not.toHaveBeenCalled();
        expect(mockEmit).not.toHaveBeenCalled();
    });

    it.each([
        ["already approved", [makeRequest({ decision: RequestDecision.APPROVED })]],
        ["approved in a race", [makeRequest(), makeRequest({ decision: RequestDecision.APPROVED })]],
    ])("answers 409 for a request %s", async (_label, reads) => {
        mockDecide.mockResolvedValue(null);
        for (const read of reads) mockFindById.mockResolvedValueOnce(read);

        await expect(RequestManager.decline(TARGET, REQUEST_ID)).rejects.toMatchObject({ statusCode: 409 });
        expect(mockEmit).not.toHaveBeenCalled();
    });

    it("answers 403 to the creator", async () => {
        await expect(RequestManager.decline(CREATOR, REQUEST_ID)).rejects.toMatchObject({ statusCode: 403 });
    });
});

describe("get", () => {
    it("shows the request to both sides and to nobody else", async () => {
        await expect(RequestManager.get(CREATOR, REQUEST_ID)).resolves.toMatchObject({ requestId: REQUEST_ID });
        await expect(RequestManager.get(TARGET, REQUEST_ID)).resolves.toMatchObject({ requestId: REQUEST_ID });
        await expect(RequestManager.get(STRANGER, REQUEST_ID)).rejects.toMatchObject({ statusCode: 404 });
    });
});

describe("startMissingSagas (repair of approvals whose saga was not created)", () => {
    it("starts the saga of every approved request that has none, after 10 seconds", async () => {
        expect(RequestManager.REPAIR_AFTER_MS).toBe(10_000);
        const first = makeRequest({ decision: RequestDecision.APPROVED });
        const second = makeRequest({ decision: RequestDecision.APPROVED, requestId: "r-2", type: RequestType.SEND });
        mockFindApprovedWithoutSaga.mockResolvedValue([first, second]);

        await RequestManager.startMissingSagas();

        expect(mockCreateSaga).toHaveBeenCalledTimes(2);
        expect(mockCreateSaga).toHaveBeenCalledWith(
            { senderId: CREATOR, receiverId: TARGET, amount: 500, requestId: "r-2" },
            "r-2"
        );
        expect(mockMarkSagaStarted).toHaveBeenCalledWith(REQUEST_ID);
        expect(mockMarkSagaStarted).toHaveBeenCalledWith("r-2");
    });

    it("keeps going when one of them fails, and leaves it for the next check", async () => {
        mockFindApprovedWithoutSaga.mockResolvedValue([
            makeRequest({ decision: RequestDecision.APPROVED }),
            makeRequest({ decision: RequestDecision.APPROVED, requestId: "r-2" }),
        ]);
        mockCreateSaga.mockRejectedValueOnce(new Error("broker down"));

        await RequestManager.startMissingSagas();

        expect(mockMarkSagaStarted).toHaveBeenCalledTimes(1);
        expect(mockMarkSagaStarted).toHaveBeenCalledWith("r-2");
    });

    it("survives a database failure and never runs twice at the same time", async () => {
        mockFindApprovedWithoutSaga.mockRejectedValueOnce(new Error("mongo is down"));
        await expect(RequestManager.startMissingSagas()).resolves.toBeUndefined();
        expect(RequestManager.isRepairing).toBe(false);

        let release: (requests: MoneyRequest[]) => void = () => undefined;
        mockFindApprovedWithoutSaga.mockReturnValue(
            new Promise<MoneyRequest[]>((resolve) => {
                release = resolve;
            })
        );
        const running = RequestManager.startMissingSagas();
        await RequestManager.startMissingSagas();
        release([]);
        await running;
        expect(mockFindApprovedWithoutSaga).toHaveBeenCalledTimes(2);
    });
});
