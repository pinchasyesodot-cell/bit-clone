"use server";

import { revalidatePath } from "next/cache";
import { apiRequest } from "@/api/apiFetch";
import { StatusCodes } from "http-status-codes/build/cjs/status-codes";
import { config } from "@/config/config";

export type DecisionState = {
    error?: "rejected" | "unavailable";
    // Set after an approval: the transfer the UI follows.
    sagaId?: string;
};

// One action for both buttons: the clicked button sends its name and value (decision=approve or decline).
export const decideRequest = async (_prevState: DecisionState, formData: FormData): Promise<DecisionState> => {
    const requestId = String(formData.get("requestId") ?? "");
    const decision = formData.get("decision");
    if (decision !== "approve" && decision !== "decline") return { error: "rejected" };

    const response = await apiRequest(`${config.api.endpoints.requests}/${encodeURIComponent(requestId)}/${decision}`, {
        method: "POST",
    });

    if (!response || response.status >= StatusCodes.INTERNAL_SERVER_ERROR) return { error: "unavailable" };
    if (!response.ok) return { error: "rejected" };

    // Statuses, balances and pending counts changed.
    revalidatePath("/requests");
    revalidatePath("/account");
    revalidatePath("/users");
    const view = (await response.json()) as { sagaId?: string };
    return { sagaId: view.sagaId };
};
