"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "next-i18next/client";
import { ArrowLeftRight, Users, Wallet } from "lucide-react";
import type { SessionUser } from "@/auth/session";
import { Brand } from "@/components/Brand/Brand";
import { LanguageSwitcher } from "@/components/LanguageSwitcher/LanguageSwitcher";
import { LogoutButton } from "@/components/LogoutButton/LogoutButton";
import styles from "./Sidebar.module.scss";
import { Balance } from "../Balance/Balance";

const LINKS = [
    { href: "/account", labelKey: "nav.account", Icon: Wallet },
    { href: "/requests", labelKey: "nav.requests", Icon: ArrowLeftRight },
    { href: "/users", labelKey: "nav.users", Icon: Users },
] as const;

export const Sidebar = ({ user }: { user: SessionUser }) => {
    const pathname = usePathname();
    const { t } = useT();

    return (
        <nav className={styles.sidebar} aria-label={t("nav.label")}>
            <div className={styles.brandSlot}>
                <Brand />
            </div>
            <ul className={styles.links}>
                {LINKS.map(({ href, labelKey, Icon }) => {
                    // The link of the page we are on, or of a page under it.
                    const isCurrent = pathname.startsWith(href);
                    return (
                        <li key={href}>
                            <Link href={href} aria-current={isCurrent ? "page" : undefined}>
                                <Icon size="1.25rem" aria-hidden="true" />
                                <span>{t(labelKey)}</span>
                            </Link>
                        </li>
                    );
                })}
            </ul>
            <div className={styles.footer}>
                <p className={styles.user}>
                    <span className={styles.userName}>{user.userName}</span>
                    <span className={styles.userId}>{user.userId}</span>
                    <Balance showLabel />
                </p>
                <div className={styles.footerActions}>
                    <LanguageSwitcher />
                    <LogoutButton />
                </div>
            </div>
        </nav>
    );
};
