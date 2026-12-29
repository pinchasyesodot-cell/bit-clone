"use client";

import { useTransition } from "react";
import { Search } from "lucide-react";
import { useT } from "next-i18next/client";
import { debounce, useQueryState } from "nuqs";
import { usersSearchParams } from "./searchParams";
import styles from "./SearchBox.module.scss";

export const SearchBox = () => {
    const { t } = useT();
    const [isPending, startTransition] = useTransition();
    const [q, setQ] = useQueryState(
        "q",
        usersSearchParams.q.withOptions({
            // Re-render the server page with the new search...
            shallow: false,
            // ...300ms after the last key, not on every key.
            limitUrlUpdates: debounce(300),
            // isPending is true while the server works on it.
            startTransition,
        })
    );

    return (
        <div className={styles.box}>
            <Search size="1.125rem" aria-hidden="true" className={styles.icon} />
            <input
                type="search"
                className={styles.input}
                value={q}
                onChange={(event) => void setQ(event.target.value)}
                placeholder={t("pages.users.searchPlaceholder")}
                aria-label={t("pages.users.searchLabel")}
            />
            {isPending && (
                <span className={styles.pending} role="status">
                    {t("pages.users.searching")}
                </span>
            )}
        </div>
    );
};
