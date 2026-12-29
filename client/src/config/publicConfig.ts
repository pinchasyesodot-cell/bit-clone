import { from } from "env-var";

// Next replaces process.env.NEXT_PUBLIC_* only when it is written out in full,
// so the value is passed in by name instead of being looked up inside env-var.
const env = from({ NEXT_PUBLIC_SOCKET_URL: process.env.NEXT_PUBLIC_SOCKET_URL });

// Settings the browser reads too, so nothing secret goes here.
export const publicConfig = {
    socketUrl: env.get("NEXT_PUBLIC_SOCKET_URL").required().asUrlObject().origin,
    // The services check these too; the forms check them first, to say exactly what is wrong.
    limits: {
        userIdLength: 9,
        descriptionMaxLength: 200,
        // In agorot: 1,000,000 ₪.
        maxAmount: 100_000_000,
        passwordMinLength: 6,
        passwordMaxLength: 72,
    },
};
