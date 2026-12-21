import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { API_URL } from "@/config/env";

export type SessionUser = { userId: string; userName: string };

// The signed-in user, as user-service sees it: it verifies the token on this call.
// cache() runs it once per request, even if the layout and the page both ask.
export const getSessionUser = cache(async (): Promise<SessionUser> => {
    const token = (await cookies()).get("token")?.value;
    if (!token) redirect("/login");

    const response = await fetch(new URL("/api/users/profile", API_URL), {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
    });

    // A token user-service rejects (expired, forged): /session-expired clears it.
    if (response.status === 401) redirect("/session-expired");
    if (!response.ok) throw new Error(`profile: user-service answered ${response.status}`);

    return (await response.json()) as SessionUser;
});
