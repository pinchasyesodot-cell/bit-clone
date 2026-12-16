import { createProxy } from "next-i18next/proxy";
import { i18nConfig } from "@/i18n/i18n.config";

export const proxy = createProxy(i18nConfig);

export const config = {
    // Pages only: skip API calls, Next.js internals and static files.
    matcher: ["/((?!api|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml).*)"],
};
