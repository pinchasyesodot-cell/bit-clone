import "server-only";
import { cache } from "react";
import { apiFetch } from "@/api/apiFetch";
import { config } from "@/config/config";

export type SessionUser = { userId: string; userName: string };

// The signed-in user, as user-service sees it: it verifies the token on this call.
// cache() runs it once per request, even if the layout and the page both ask.
export const getSessionUser = cache(() => apiFetch<SessionUser>(config.api.endpoints.profile));
