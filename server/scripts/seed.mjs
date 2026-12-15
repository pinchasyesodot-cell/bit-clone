// Fills the local stack with users and a few open requests, through the API (so account-service opens
// every account exactly as it does for a real signup). Running it again skips the users that exist.
//
// Usage (from the server folder, with `docker compose up` running):
//   node scripts/seed.mjs
// Optional: BASE_URL (default http://localhost), SEED_PASSWORD (default Test1234!) -- development data only.

const BASE_URL = process.env.BASE_URL ?? "http://localhost";
const PASSWORD = process.env.SEED_PASSWORD ?? "Test1234!";

// Fixed IDs, so running the seed twice does not create a second set. The first one starts with 0 on purpose.
const USERS = [
    ["011111118", "נועה כהן"],
    ["200000017", "איתי לוי"],
    ["200000025", "מאיה מזרחי"],
    ["200000033", "יונתן פרץ"],
    ["200000041", "תמר ביטון"],
    ["200000058", "אורי אברהם"],
    ["200000066", "שירה פרידמן"],
    ["200000074", "דניאל שפירא"],
    ["200000082", "רוני אזולאי"],
    ["200000090", "Dana Cohen"],
    ["200000108", "Avi Levi"],
    ["200000116", "Michal Gold"],
];

// creator, target, type, amount in agorot, description
const REQUESTS = [
    ["011111118", "200000017", "REQUEST", 4_500, "פיצה של יום חמישי"],
    ["011111118", "200000025", "REQUEST", 12_000, "כרטיסים להופעה"],
    ["200000033", "011111118", "SEND", 2_000, "החזר על הקפה"],
    ["200000041", "011111118", "REQUEST", 7_550, "מתנה משותפת"],
    ["200000090", "200000108", "REQUEST", 30_000, "Rent share"],
];

const call = async (method, path, { body, cookie } = {}) => {
    const res = await fetch(`${BASE_URL}${path}`, {
        method,
        headers: {
            ...(body && { "Content-Type": "application/json" }),
            ...(cookie && { Cookie: cookie }),
        },
        ...(body && { body: JSON.stringify(body) }),
    });
    const text = await res.text();
    return {
        status: res.status,
        body: text ? JSON.parse(text) : undefined,
        headers: res.headers,
    };
};

const loginCookie = async (userId) => {
    const res = await call("POST", "/api/users/login", {
        body: { userId, password: PASSWORD },
    });
    if (res.status !== 200) throw new Error(`login ${userId}: ${res.status} ${JSON.stringify(res.body)}`);
    return res.headers.getSetCookie()[0].split(";")[0];
};

let created = 0;
for (const [userId, userName] of USERS) {
    const res = await call("POST", "/api/users", {
        body: { userId, userName, password: PASSWORD },
    });
    if (res.status === 201) created++;
    else if (res.status !== 409) throw new Error(`signup ${userId}: ${res.status} ${JSON.stringify(res.body)}`);
}
console.log(`users: ${created} created, ${USERS.length - created} already there`);

if (created === 0) {
    console.log("requests: skipped, the users were seeded before");
} else {
    const cookies = new Map();
    for (const [creator, targetId, type, amount, description] of REQUESTS) {
        if (!cookies.has(creator)) cookies.set(creator, await loginCookie(creator));
        const res = await call("POST", "/api/requests", {
            cookie: cookies.get(creator),
            body: { targetId, type, amount, description },
        });
        if (res.status !== 201)
            throw new Error(`request ${creator}->${targetId}: ${res.status} ${JSON.stringify(res.body)}`);
    }
    console.log(`requests: ${REQUESTS.length} created, all waiting for an answer`);
}
console.log(`password for every seeded user: ${PASSWORD === "Test1234!" ? "Test1234!" : "(SEED_PASSWORD)"}`);
