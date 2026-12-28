import "server-only";
import { apiFetch, apiRequest } from "./apiFetch";
import { config } from "@/config/config";

export type Account = {
    userId: string;
    accountNumber: string;
    // In agorot: 1 ₪ = 100 agorot, so money is always a whole number.
    balance: number;
    status: string;
    type: string;
};

export const getMyAccount = (): Promise<Account> => apiFetch<Account>(config.api.endpoints.myAccount);

// For the layout: undefined when the account service is down, so one service can't take down every page.
export const getMyBalance = async (): Promise<number | undefined> => {
    const response = await apiRequest(config.api.endpoints.myAccount);
    if (!response?.ok) return undefined;
    const account = (await response.json()) as Account;
    return account.balance;
};
