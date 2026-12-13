// user-service sets this httpOnly cookie at login, so the browser sends the token without any script seeing it.
export const TOKEN_COOKIE = "token";

export type TokenLookup = { token: string } | { error: "missing" | "malformed" };

export const readCookie = (cookieHeader: string | undefined, name: string): string | undefined => {
    if (!cookieHeader) return undefined;
    for (const part of cookieHeader.split(";")) {
        const separator = part.indexOf("=");
        if (separator === -1 || part.slice(0, separator).trim() !== name) continue;
        const value = part.slice(separator + 1).trim();
        try {
            return decodeURIComponent(value);
        } catch {
            return value;
        }
    }
    return undefined;
};

// An Authorization header wins over the cookie, so API clients (Postman, other services) keep working.
export const findToken = (authorization: string | undefined, cookieHeader: string | undefined): TokenLookup => {
    if (authorization !== undefined) {
        const [scheme, token] = authorization.split(" ");
        return scheme === "Bearer" && token ? { token } : { error: "malformed" };
    }
    const token = readCookie(cookieHeader, TOKEN_COOKIE);
    return token ? { token } : { error: "missing" };
};
