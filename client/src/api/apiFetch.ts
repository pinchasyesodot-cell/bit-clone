import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { config } from "@/config/config";
import { StatusCodes } from "http-status-codes";

type ApiRequestInit = { method?: "GET" | "POST"; body?: unknown };

// Any call to the API through nginx, as the signed-in user. Returns undefined when the API can't be reached.
// No token, or a token the service rejects, ends the session.
export const apiRequest = async (
    path: string,
    { method = "GET", body }: ApiRequestInit = {}
): Promise<Response | undefined> => {
    const token = (await cookies()).get(config.auth.tokenCookie)?.value;
    if (!token) redirect("/login");

    let response: Response;
    try {
        response = await fetch(new URL(path, config.api.url), {
            method,
            headers: {
                Authorization: `Bearer ${token}`,
                ...(body === undefined ? {} : { "Content-Type": "application/json" }),
            },
            body: body === undefined ? undefined : JSON.stringify(body),
            cache: "no-store",
        });
    } catch (error) {
        console.error(`${path}: could not reach the API`, error);
        return undefined;
    }

    // Outside try/catch on purpose: redirect() works by throwing.
    if (response.status === StatusCodes.UNAUTHORIZED) redirect("/session-expired");
    return response;
};

// GET and read the JSON; anything but 2xx is an error for error.tsx to show.
export const apiFetch = async <T>(path: string): Promise<T> => {
    const response = await apiRequest(path);
    if (!response?.ok) throw new Error(`${path}: the API answered ${response?.status ?? "nothing"}`);
    return (await response.json()) as T;
};
