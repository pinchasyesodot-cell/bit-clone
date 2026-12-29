"use client";

import { useActionState } from "react";
import { useT } from "next-i18next/client";
import { Button } from "@/components/Button/Button";
import { TextField } from "@/components/TextField/TextField";
import { login, type LoginState } from "./actions";
import styles from "@/components/AuthCard/AuthForm.module.scss";
import { publicConfig } from "@/config/publicConfig";

const initialState: LoginState = { userId: "" };

export const LoginForm = () => {
    const { t } = useT();
    const [state, formAction, isPending] = useActionState(login, initialState);

    return (
        <form action={formAction} className={styles.form}>
            <TextField
                label={t("pages.login.userId")}
                hint={t("pages.login.userIdHint")}
                invalidMessage={t("pages.login.userIdInvalid")}
                name="userId"
                defaultValue={state.userId}
                inputMode="numeric"
                autoComplete="username"
                pattern={`^[0-9]{${publicConfig.limits.userIdLength}}$`}
                maxLength={publicConfig.limits.userIdLength}
                required
            />
            <TextField
                label={t("pages.login.password")}
                name="password"
                type="password"
                autoComplete="current-password"
                required
            />
            {state.error && (
                <p role="alert" className={styles.error}>
                    {t(`pages.login.errors.${state.error}`)}
                </p>
            )}
            <Button type="submit" disabled={isPending}>
                {isPending ? t("pages.login.submitting") : t("pages.login.submit")}
            </Button>
        </form>
    );
};
