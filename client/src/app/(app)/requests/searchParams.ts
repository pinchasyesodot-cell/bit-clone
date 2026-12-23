import { createLoader, createSerializer, parseAsInteger, parseAsStringLiteral } from "nuqs/server";

export const requestsSearchParams = {
    box: parseAsStringLiteral(["incoming", "outgoing"] as const).withDefault("incoming"),
    page: parseAsInteger.withDefault(1),
};

// Reads ?box=...&page=... in the server page.
export const loadRequestsSearchParams = createLoader(requestsSearchParams);

// Builds links: requestsUrl("/requests", { box: "outgoing", page: 2 }) → "/requests?box=outgoing&page=2".
export const requestsUrl = createSerializer(requestsSearchParams);
