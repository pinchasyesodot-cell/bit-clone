import "server-only";
import { apiFetch } from "./apiFetch";
import { config } from "@/config/config";

export type User = { userId: string; userName: string };

// No search: the first users by name. The API never returns the signed-in user.
export const searchUsers = (search: string) => {
    const query = new URLSearchParams({ limit: String(config.pageSizes.users) });
    if (search) query.set("search", search);
    return apiFetch<User[]>(`${config.api.endpoints.users}?${query}`);
};

// Names for a list of IDs, in one call. No IDs, no call.
export const getUsersByIds = async (ids: string[]) =>
    ids.length === 0
        ? []
        : apiFetch<User[]>(`${config.api.endpoints.users}?${new URLSearchParams({ ids: ids.join(",") })}`);
