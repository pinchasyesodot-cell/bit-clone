import { createServerI18next } from "next-i18next/server";
import { i18nConfig } from "./i18n.config";

// One i18next instance for the whole server, bound to our config.
// Server Components import getT from here, never from next-i18next directly.
export const { getT, getResources } = createServerI18next(i18nConfig);
