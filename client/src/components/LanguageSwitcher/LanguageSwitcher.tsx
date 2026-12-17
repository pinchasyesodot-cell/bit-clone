"use client";

import { Languages } from "lucide-react";
import { useChangeLanguage, useT } from "next-i18next/client";
import styles from "./LanguageSwitcher.module.scss";

export const LanguageSwitcher = () => {
    const { t, i18n } = useT();
    const changeLanguage = useChangeLanguage();
    const otherLanguage = i18n.language === "he" ? "en" : "he";

    return (
        <button
            type="button"
            className={styles.button}
            lang={otherLanguage}
            onClick={() => void changeLanguage(otherLanguage)}
        >
            <Languages size={18} aria-hidden="true" />
            {t("language.switch")}
        </button>
    );
};
