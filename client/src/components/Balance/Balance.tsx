"use client";

import { useT } from "next-i18next/client";
import { useAppSelector } from "@/store/hooks";
import { formatShekels } from "@/utils/money";
import styles from "./Balance.module.scss";

type BalanceProps = {
    // The sidebar shows "Balance:" before the number; the phone top bar has no room for it.
    showLabel?: boolean;
};

export const Balance = ({ showLabel = false }: BalanceProps) => {
    const { t, i18n } = useT();
    const balance = useAppSelector((state) => state.account.balance);

    return (
        <span className={styles.balance}>
            <span className={showLabel ? undefined : "visually-hidden"}>{t("nav.balance")}: </span>
            {balance === undefined ? (
                <span title={t("nav.balanceUnavailable")}>
                    <span aria-hidden="true">—</span>
                    <span className="visually-hidden">{t("nav.balanceUnavailable")}</span>
                </span>
            ) : (
                formatShekels(balance, i18n.language)
            )}
        </span>
    );
};
