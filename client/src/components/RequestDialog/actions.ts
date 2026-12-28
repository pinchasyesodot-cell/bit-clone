"use server";

import { revalidatePath } from "next/cache";
import { apiRequest } from "@/api/apiFetch";
import { StatusCodes } from "http-status-codes";

export type RequestFormState = {
    error?: "invalid" | "rejected" | "unavailable";
    sent: boolean;
};

// The most the server accepts in one request: 1,000,000 ₪.
const MAX_AMOUNT = 100_000_000;

// "25" → 2500, "25.5" → 2550. Built from the digits, not by multiplying a float:
// 0.29 * 100 is 28.999999999999996 in JavaScript.
const toAgorot = (shekels: string): number | undefined => {
    if (!/^\d+(\.\d{1,2})?$/.test(shekels)) return undefined;
    const [whole, fraction = ""] = shekels.split(".");
    return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
};

export const createRequest = async (_prevState: RequestFormState, formData: FormData): Promise<RequestFormState> => {
    const amount = toAgorot(String(formData.get("amount") ?? "").trim());
    if (amount === undefined || amount < 1 || amount > MAX_AMOUNT) return { error: "invalid", sent: false };

    const response = await apiRequest("/api/requests", {
        method: "POST",
        body: {
            targetId: formData.get("targetId"),
            type: formData.get("type"),
            amount,
            description: String(formData.get("description") ?? ""),
        },
    });

    if (!response || response.status >= StatusCodes.INTERNAL_SERVER_ERROR) return { error: "unavailable", sent: false };
    if (!response.ok) return { error: "rejected", sent: false };

    // The pending counts changed: render these pages again with fresh data.
    revalidatePath("/users");
    revalidatePath("/account");
    return { sent: true };
};
