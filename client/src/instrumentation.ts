// Next.js calls register() once when the server starts.
// Importing the config here makes a missing variable fail at startup, not on the first use.
export const register = async () => {
    await import("./config/env");
    await import("./config/publicEnv");
};
