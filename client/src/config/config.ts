import "server-only";
import env from "env-var";

// Settings for the Next.js server, in one place. Values from the environment are checked when this
// file loads, so a missing or malformed one fails at startup instead of as "the service is unavailable".
export const config = {
    api: {
        url: env.get("API_URL").required().asUrlObject().origin,
        endpoints: {
            login: "/api/users/login",
            profile: "/api/users/profile",
            users: "/api/users",
            myAccount: "/api/accounts/me",
            requests: "/api/requests",
            requestSummary: "/api/requests/summary",
            signup: "/api/users",
        },
    },
    auth: {
        tokenCookie: "token",
        // Same lifetime as the token user-service issues (Max-Age=3600).
        tokenMaxAgeSeconds: 60 * 60,
    },
    pageSizes: {
        requests: 10,
        users: 10,
    },
};
