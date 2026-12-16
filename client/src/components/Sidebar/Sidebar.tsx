"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "./Sidebar.module.scss";

const LINKS = [
    { href: "/requests", label: "בקשות" },
    { href: "/account", label: "החשבון שלי" },
    { href: "/users", label: "משתמשים" },
];

export function Sidebar() {
    const pathname = usePathname();

    return (
        <nav className={styles.sidebar}>
            <div className={styles.logo}>BIT</div>
            <ul className={styles.links}>
                {LINKS.map(({ href, label }) => (
                    <li key={href}>
                        <Link href={href} className={pathname.startsWith(href) ? styles.active : undefined}>
                            {label}
                        </Link>
                    </li>
                ))}
            </ul>
        </nav>
    );
}
