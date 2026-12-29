import { NextResponse, type NextRequest } from "next/server";
import { createProxy } from "next-i18next/proxy";
import { i18nConfig } from "@/i18n/i18n.config";
import { config as appConfig } from "@/config/config";

const i18nProxy = createProxy(i18nConfig);

// Pages for signed-out users. Every other page needs a token.
const AUTH_PAGES = ["/login", "/signup"];

export const proxy = (request: NextRequest) => {
    const { pathname } = request.nextUrl;
    const isSignedIn = request.cookies.has(appConfig.auth.tokenCookie);
    const isAuthPage = AUTH_PAGES.some((page) => pathname === page || pathname.startsWith(`${page}/`));

    if (!isSignedIn && !isAuthPage) {
        return NextResponse.redirect(new URL("/login", request.url));
    }
    if (isSignedIn && isAuthPage) {
        return NextResponse.redirect(new URL("/account", request.url));
    }

    // Allowed through: the i18n proxy picks the language as before.
    return i18nProxy(request);
};

export const config = {
    // Pages only: skip API calls, Next.js internals and static files.
    matcher: ["/((?!api|health|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml).*)"],
};
