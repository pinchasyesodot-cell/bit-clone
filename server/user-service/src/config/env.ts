import "dotenv/config";
import env from "env-var";

export const config = {
    PORT: env.get("PORT").required().asPortNumber(),
    NODE_ENV: env.get("NODE_ENV").required().asString(),
    MONGO_URI: env.get("MONGO_URI").required().asString(),
    JWT_SECRET: env.get("JWT_SECRET").required().asString(),
    URL_CLIENT: env.get("URL_CLIENT").required().asUrlObject().origin,
    RABBITMQ_URI: env.get("RABBITMQ_URI").required().asString(),
    // Send the login cookie over HTTPS only. Turn on wherever the site is served over HTTPS.
    COOKIE_SECURE: env.get("COOKIE_SECURE").default("false").asBool(),
    // Failed logins allowed per address and user ID in 15 minutes.
    LOGIN_RATE_LIMIT: env.get("LOGIN_RATE_LIMIT").default("5").asIntPositive(),
};
