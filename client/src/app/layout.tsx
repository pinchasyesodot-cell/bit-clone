import type { Metadata } from "next";
import { Heebo } from "next/font/google";
import "@radix-ui/colors/slate.css";
import "@radix-ui/colors/blue.css";
import "@radix-ui/colors/green.css";
import "@radix-ui/colors/red.css";
import "@radix-ui/colors/amber.css";
import "./globals.scss";
import { getResources, getT } from "@/i18n/server";
import { I18nProvider } from "next-i18next/client";
import { NuqsAdapter } from "nuqs/adapters/next/app";

const heebo = Heebo({ subsets: ["hebrew", "latin"], variable: "--font-heebo" });

export const metadata: Metadata = {
    title: "BIT",
    description: "Local money transfers",
};

const RootLayout = async ({ children }: LayoutProps<"/">) => {
    const { i18n, lng } = await getT();
    return (
        <html lang={lng} dir={i18n.dir(lng)} className={heebo.variable}>
            <body>
                <I18nProvider language={lng} resources={getResources(i18n)}>
                    <NuqsAdapter>{children}</NuqsAdapter>
                </I18nProvider>
            </body>
        </html>
    );
};

export default RootLayout;
