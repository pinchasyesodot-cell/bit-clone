import "server-only";
import { apiFetch } from "./apiFetch";

export type User = { userId: string; userName: string };

const PAGE_SIZE = 20;

// No search: the first users by name. The API never returns the signed-in user.
export const searchUsers = (search: string) => {
    const query = new URLSearchParams({ limit: String(PAGE_SIZE) });
    if (search) query.set("search", search);
    return apiFetch<User[]>(`/api/users?${query}`);
};

// Names for a list of IDs, in one call. No IDs, no call.
export const getUsersByIds = async (ids: string[]) =>
    ids.length === 0 ? [] : apiFetch<User[]>(`/api/users?${new URLSearchParams({ ids: ids.join(",") })}`);
