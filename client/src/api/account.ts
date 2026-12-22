import "server-only";
import { apiFetch } from "./apiFetch";

export type Account = {
    userId: string;
    accountNumber: string;
    // In agorot: 1 ₪ = 100 agorot, so money is always a whole number.
    balance: number;
    status: string;
    type: string;
};

// One entry per other user with requests pending between us.
export type RequestSummary = { userId: string; incomingPending: number; outgoingPending: number };

export const getMyAccount = () => apiFetch<Account>("/api/accounts/me");
export const getRequestSummary = () => apiFetch<RequestSummary[]>("/api/requests/summary");
