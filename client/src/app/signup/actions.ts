"use server";

import { StatusCodes } from "http-status-codes";
import { redirect } from "next/navigation";
import { config } from "@/config/config";
import { loginUrl } from "../login/searchParams";

export type SignupState = {
    error?: "mismatch" | "exists" | "invalid" | "unavailable";
    // Sent back so the form keeps them after a failed attempt (React resets forms after an action).
    // The passwords are not: they are typed again.
    userId: string;
    userName: string;
};

export const signup = async (_prevState: SignupState, formData: FormData): Promise<SignupState> => {
    const userId = String(formData.get("userId") ?? "");
    const userName = String(formData.get("userName") ?? "").trim();
    const password = String(formData.get("password") ?? "");
    const kept = { userId, userName };

    // Checked here only: the service needs the password once.
    if (password !== formData.get("confirmPassword")) return { error: "mismatch", ...kept };

    let response: Response;
    try {
        response = await fetch(new URL(config.api.endpoints.signup, config.api.url), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ userId, userName, password }),
            cache: "no-store",
        });
    } catch (error) {
        console.error("signup: could not reach user-service", error);
        return { error: "unavailable", ...kept };
    }

    if (response.status === StatusCodes.CONFLICT) return { error: "exists", ...kept };
    // The service refused a value the form let through, such as a password of spaces only.
    if (response.status === StatusCodes.BAD_REQUEST) return { error: "invalid", ...kept };
    if (!response.ok) return { error: "unavailable", ...kept };

    // Outside try/catch on purpose: redirect() works by throwing.
    redirect(loginUrl("/login", { signedUp: true }));
};
