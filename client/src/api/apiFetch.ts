import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { API_URL } from "@/config/env";

// GET from the API through nginx, as the signed-in user.
// No token, or a token the service rejects, ends the session.
export const apiFetch = async <T>(path: string): Promise<T> => {
    const token = (await cookies()).get("token")?.value;
    if (!token) redirect("/login");

    const response = await fetch(new URL(path, API_URL), {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
    });

    // A token the service rejects (expired, forged): /session-expired clears it.
    if (response.status === 401) redirect("/session-expired");
    if (!response.ok) throw new Error(`${path}: the API answered ${response.status}`);

    return (await response.json()) as T;
};
