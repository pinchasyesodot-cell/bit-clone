import { SagaStatus } from "./SagaType.js";

// REQUEST: the creator asks the target for money; when the target approves, the target pays.
// SEND: the creator offers money to the target; when the target approves, the creator pays.
export enum RequestType {
    REQUEST = "REQUEST",
    SEND = "SEND",
}

// What the target decided. After APPROVED the request follows its transfer (the saga).
export enum RequestDecision {
    PENDING = "PENDING",
    APPROVED = "APPROVED",
    DECLINED = "DECLINED",
}

export const REQUEST_STATUSES = [
    SagaStatus.PENDING,
    SagaStatus.PROCESSING,
    SagaStatus.COMPLETED,
    SagaStatus.FAILED,
    SagaStatus.COMPENSATING,
    "DECLINED",
] as const;

// PENDING waits for the target. An approved request is PROCESSING until its saga ends.
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export interface MoneyRequest {
    requestId: string;
    type: RequestType;
    creatorId: string;
    targetId: string;
    amount: number;
    description: string;
    decision: RequestDecision;
    decidedAt?: Date;
    // Set once the saga of an approved request exists, so the repair check can skip it.
    sagaStarted?: boolean;
    createdAt: Date;
}

export type NewRequest = Pick<MoneyRequest, "type" | "targetId" | "amount" | "description">;

export interface Parties {
    payerId: string;
    payeeId: string;
}

// What the API returns: the request, who pays whom, and where it stands.
export interface RequestView extends Omit<MoneyRequest, "decision" | "sagaStarted">, Parties {
    status: RequestStatus;
    sagaId?: string;
}

export type RequestBox = "incoming" | "outgoing" | "all";

export interface RequestListQuery {
    box: RequestBox;
    status?: RequestStatus;
    page: number;
    limit: number;
}

export interface RequestPage {
    items: RequestView[];
    page: number;
    limit: number;
    total: number;
}

// Pending requests between the user and one other user, for the users page.
export interface CounterpartSummary {
    userId: string;
    incomingPending: number;
    outgoingPending: number;
}

export const partiesOf = (request: Pick<MoneyRequest, "type" | "creatorId" | "targetId">): Parties =>
    request.type === RequestType.REQUEST
        ? { payerId: request.targetId, payeeId: request.creatorId }
        : { payerId: request.creatorId, payeeId: request.targetId };
