"use server";

import { revalidatePath } from "next/cache";
import { apiRequest } from "@/api/apiFetch";

export type DecisionState = {
    error: "rejected" | "unavailable" | null;
    // Set after an approval: the transfer the UI follows.
    sagaId: string | null;
};

// One action for both buttons: the clicked button sends its name and value (decision=approve or decline).
export const decideRequest = async (_prevState: DecisionState, formData: FormData): Promise<DecisionState> => {
    const requestId = String(formData.get("requestId") ?? "");
    const decision = formData.get("decision");
    if (decision !== "approve" && decision !== "decline") return { error: "rejected", sagaId: null };

    const response = await apiRequest(`/api/requests/${encodeURIComponent(requestId)}/${decision}`, {
        method: "POST",
    });

    if (response === null || response.status >= 500) return { error: "unavailable", sagaId: null };
    if (!response.ok) return { error: "rejected", sagaId: null };

    // Statuses, balances and pending counts changed.
    revalidatePath("/requests");
    revalidatePath("/account");
    revalidatePath("/users");
    const view = (await response.json()) as { sagaId?: string };
    return { error: null, sagaId: view.sagaId ?? null };
};
