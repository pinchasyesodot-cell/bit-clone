"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeftRight, Users, Wallet } from "lucide-react";
import styles from "./Sidebar.module.scss";

const LINKS = [
    { href: "/account", label: "החשבון שלי", Icon: Wallet },
    { href: "/requests", label: "בקשות", Icon: ArrowLeftRight },
    { href: "/users", label: "משתמשים", Icon: Users },
];

export const Sidebar = () => {
    const pathname = usePathname();

    return (
        <nav className={styles.sidebar} aria-label="תפריט ראשי">
            <div className={styles.brand}>
                <span className={styles.mark} aria-hidden="true">
                    ₪
                </span>
                BIT
            </div>
            <ul className={styles.links}>
                {LINKS.map(({ href, label, Icon }) => (
                    <li key={href}>
                        <Link href={href} aria-current={pathname.startsWith(href) ? "page" : undefined}>
                            <Icon size={20} aria-hidden="true" />
                            <span>{label}</span>
                        </Link>
                    </li>
                ))}
            </ul>
        </nav>
    );
};
