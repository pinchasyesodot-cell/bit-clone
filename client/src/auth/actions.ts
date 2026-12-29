"use server";

import { config } from "@/config/config";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export const logout = async () => {
    (await cookies()).delete(config.auth.tokenCookie);
    redirect(config.api.endpoints.login);
};
