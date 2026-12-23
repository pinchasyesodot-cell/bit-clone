import "server-only";
import { apiFetch } from "./apiFetch";

export type RequestStatus = "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED" | "COMPENSATING" | "DECLINED";

export type MoneyRequest = {
    requestId: string;
    // REQUEST: the creator asks for money. SEND: the creator offers to pay.
    type: "REQUEST" | "SEND";
    creatorId: string;
    targetId: string;
    // Worked out by the server from type, creator and target.
    payerId: string;
    payeeId: string;
    // In agorot.
    amount: number;
    description: string;
    createdAt: string;
    status: RequestStatus;
};

export type RequestPage = { items: MoneyRequest[]; total: number; page: number; limit: number };

export type Box = "incoming" | "outgoing";

// One entry per other user with requests pending between us.
export type RequestSummary = { userId: string; incomingPending: number; outgoingPending: number };

const PAGE_SIZE = 10;

export const listRequests = (box: Box, page: number) =>
    apiFetch<RequestPage>(
        `/api/requests?${new URLSearchParams({ box, page: String(page), limit: String(PAGE_SIZE) })}`
    );

export const getRequestSummary = () => apiFetch<RequestSummary[]>("/api/requests/summary");
