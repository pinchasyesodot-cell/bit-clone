import type { Metadata } from "next";
import { Heebo } from "next/font/google";
import "@radix-ui/colors/slate.css";
import "@radix-ui/colors/blue.css";
import "@radix-ui/colors/green.css";
import "@radix-ui/colors/red.css";
import "@radix-ui/colors/amber.css";
import "./globals.scss";

const heebo = Heebo({ subsets: ["hebrew", "latin"], variable: "--font-heebo" });

export const metadata: Metadata = {
    title: "BIT",
    description: "Local money transfers",
};

const RootLayout = ({ children }: LayoutProps<"/">) => {
    return (
        <html lang="he" dir="rtl" className={heebo.variable}>
            <body>{children}</body>
        </html>
    );
};

export default RootLayout;
