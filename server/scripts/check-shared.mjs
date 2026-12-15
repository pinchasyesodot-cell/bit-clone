// The services are built and deployed apart, so a few small files are copied into each of them
// instead of being shared through a package. This check keeps the copies identical:
// change one, run `node scripts/check-shared.mjs --fix <service>` to copy it to the others, and commit them together.
//
// Usage (from the server folder):
//   node scripts/check-shared.mjs              fails when any copy differs
//   node scripts/check-shared.mjs --fix saga-service   copies saga-service's version over the others

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SERVER = join(dirname(fileURLToPath(import.meta.url)), "..");

const ALL = ["saga-service", "account-service", "user-service"];

// file (under src/) -> the services that must hold the same copy
const SHARED = {
    "utils/authToken.ts": ALL,
    "utils/wrapAsync.ts": ALL,
    "utils/errorMessage.ts": ALL,
    "utils/logger.ts": ALL,
    "utils/mongoErrors.ts": ALL,
    "middlewares/validateToken.ts": ALL,
    "types/express.index.d.ts": ALL,
    "utils/jwt.ts": ["saga-service", "account-service"],
    "utils/AppError.ts": ["saga-service", "account-service"],
    "utils/InvalidMessageError.ts": ["saga-service", "account-service"],
    "validations/validateMessage.ts": ["saga-service", "account-service"],
    "config/db.ts": ["saga-service", "account-service"],
    "middlewares/validateRequest.ts": ["saga-service", "user-service"],
};

const read = (service, file) => readFileSync(join(SERVER, service, "src", file), "utf8").replace(/\r\n/g, "\n");

const fixFrom = process.argv[2] === "--fix" ? process.argv[3] : undefined;
if (process.argv[2] === "--fix" && !ALL.includes(fixFrom)) {
    console.error(`--fix needs one of: ${ALL.join(", ")}`);
    process.exit(2);
}

let drifted = 0;
for (const [file, services] of Object.entries(SHARED)) {
    const source = fixFrom && services.includes(fixFrom) ? fixFrom : services[0];
    const expected = read(source, file);
    for (const service of services) {
        if (service === source || read(service, file) === expected) continue;
        if (fixFrom) {
            writeFileSync(join(SERVER, service, "src", file), expected);
            console.log(`copied ${source}/src/${file} -> ${service}`);
        } else {
            console.error(`DIFFERS: ${service}/src/${file} is not the same as ${source}/src/${file}`);
            drifted++;
        }
    }
}

if (drifted > 0) {
    console.error(`\n${drifted} shared file(s) drifted. Make the change in one service, then run:`);
    console.error("  node scripts/check-shared.mjs --fix <that-service>");
    process.exit(1);
}
if (!fixFrom) console.log(`All ${Object.keys(SHARED).length} shared files are identical in every service.`);
