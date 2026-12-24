import { from } from "env-var";

// Values the browser needs. Next replaces process.env.NEXT_PUBLIC_* only when it is written out in full,
// so the value is passed in by name instead of being looked up inside env-var.
const env = from({ NEXT_PUBLIC_SOCKET_URL: process.env.NEXT_PUBLIC_SOCKET_URL });

export const SOCKET_URL = env.get("NEXT_PUBLIC_SOCKET_URL").required().asUrlObject().origin;
