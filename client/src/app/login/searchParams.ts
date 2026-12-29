import { createLoader, createSerializer, parseAsBoolean } from "nuqs/server";

export const loginSearchParams = {
    // Set by the signup page, so the login page can say the account is ready.
    signedUp: parseAsBoolean.withDefault(false),
};

// Reads ?signedUp=true in the login page.
export const loadLoginSearchParams = createLoader(loginSearchParams);

// Builds the address: loginUrl("/login", { signedUp: true }) → "/login?signedUp=true".
export const loginUrl = createSerializer(loginSearchParams);
