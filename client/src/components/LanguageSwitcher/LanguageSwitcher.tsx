"use client";

import { Languages } from "lucide-react";
import { useChangeLanguage, useT } from "next-i18next/client";
import { Button } from "../Button/Button";

export const LanguageSwitcher = () => {
    const { t, i18n } = useT();
    const changeLanguage = useChangeLanguage();
    const otherLanguage = i18n.language === "he" ? "en" : "he";

    return (
        <Button
            variant="secondary"
            size="sm"
            lang={otherLanguage}
            title={t("language.switch")}
            onClick={() => void changeLanguage(otherLanguage)}
        >
            <Languages size="1.125rem" aria-hidden="true" />
            <span className="hide-on-phone">{t("language.switch")}</span>
        </Button>
    );
};
