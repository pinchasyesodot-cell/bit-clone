"use server";

import { API_URL } from "@/config/env";
import { StatusCodes } from "http-status-codes";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export type LoginState = {
    error?: "invalid" | "tooMany" | "unavailable";
    // Sent back so the form keeps the ID after a failed attempt (React resets forms after an action).
    userId: string;
};

// Same lifetime as the token user-service issues (Max-Age=3600).
const TOKEN_MAX_AGE_SECONDS = 60 * 60;

export const login = async (_prevState: LoginState, formData: FormData): Promise<LoginState> => {
    const userId = String(formData.get("userId") ?? "");

    let response: Response;
    try {
        response = await fetch(new URL("/api/users/login", API_URL), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ userId, password: formData.get("password") }),
            cache: "no-store",
        });
    } catch (error) {
        console.error("login: could not reach user-service", error);
        return { error: "unavailable", userId };
    }

    if (response.status === StatusCodes.TOO_MANY_REQUESTS) return { error: "tooMany", userId };
    if (!response.ok) return { error: "invalid", userId };

    const token = response.headers.get("authorization")?.replace(/^Bearer /, "");
    if (!token) return { error: "unavailable", userId };

    (await cookies()).set("token", token, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: TOKEN_MAX_AGE_SECONDS,
    });

    // Outside try/catch on purpose: redirect() works by throwing.
    redirect("/account");
};
