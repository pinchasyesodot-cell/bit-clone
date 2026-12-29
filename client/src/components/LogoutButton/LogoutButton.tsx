"use client";

import { LogOut } from "lucide-react";
import { useT } from "next-i18next/client";
import { logout } from "@/auth/actions";
import { Button } from "@/components/Button/Button";

export const LogoutButton = () => {
    const { t } = useT();

    return (
        <form action={logout}>
            <Button type="submit" variant="secondary" size="sm" title={t("nav.logout")}>
                <LogOut size="1.125rem" aria-hidden="true" />
                <span className="hide-on-phone">{t("nav.logout")}</span>
            </Button>
        </form>
    );
};
