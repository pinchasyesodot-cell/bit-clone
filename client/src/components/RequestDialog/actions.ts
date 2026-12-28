"use server";

import { revalidatePath } from "next/cache";
import { apiRequest } from "@/api/apiFetch";
import { StatusCodes } from "http-status-codes";
import { publicConfig } from "@/config/publicConfig";
import { config } from "@/config/config";

export type RequestFormState = {
    error?: "invalid" | "rejected" | "unavailable";
    sent: boolean;
};

// "25" → 2500, "25.5" → 2550. Built from the digits, not by multiplying a float:
// 0.29 * 100 is 28.999999999999996 in JavaScript.
const toAgorot = (shekels: string): number | undefined => {
    if (!/^\d+(\.\d{1,2})?$/.test(shekels)) return undefined;
    const [whole, fraction = ""] = shekels.split(".");
    return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
};

export const createRequest = async (_prevState: RequestFormState, formData: FormData): Promise<RequestFormState> => {
    const amount = toAgorot(String(formData.get("amount") ?? "").trim());
    if (amount === undefined || amount < 1 || amount > publicConfig.limits.maxAmount)
        return { error: "invalid", sent: false };

    const response = await apiRequest(config.api.endpoints.requests, {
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
