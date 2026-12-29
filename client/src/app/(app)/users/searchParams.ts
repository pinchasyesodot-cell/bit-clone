import { createLoader, parseAsString } from "nuqs/server";

// The search lives in the URL (?q=...), so the server page and the search box read the same value.
export const usersSearchParams = {
    q: parseAsString.withDefault(""),
};

export const loadUsersSearchParams = createLoader(usersSearchParams);
