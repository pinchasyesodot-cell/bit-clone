"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "next-i18next/client";
import { ArrowLeftRight, Users, Wallet } from "lucide-react";
import { Brand } from "@/components/Brand/Brand";
import { LanguageSwitcher } from "@/components/LanguageSwitcher/LanguageSwitcher";
import styles from "./Sidebar.module.scss";

const LINKS = [
    { href: "/account", labelKey: "nav.account", Icon: Wallet },
    { href: "/requests", labelKey: "nav.requests", Icon: ArrowLeftRight },
    { href: "/users", labelKey: "nav.users", Icon: Users },
] as const;

export const Sidebar = () => {
    const pathname = usePathname();
    const { t } = useT();

    return (
        <nav className={styles.sidebar} aria-label={t("nav.label")}>
            <div className={styles.brandSlot}>
                <Brand />
            </div>
            <ul className={styles.links}>
                {LINKS.map(({ href, labelKey, Icon }) => (
                    <li key={href}>
                        <Link href={href} aria-current={pathname.startsWith(href) ? "page" : undefined}>
                            <Icon size={20} aria-hidden="true" />
                            <span>{t(labelKey)}</span>
                        </Link>
                    </li>
                ))}
            </ul>
            <div className={styles.footer}>
                <LanguageSwitcher />
            </div>
        </nav>
    );
};
