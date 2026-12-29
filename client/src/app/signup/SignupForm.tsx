"use client";

import { useActionState } from "react";
import { useT } from "next-i18next/client";
import { Button } from "@/components/Button/Button";
import { TextField } from "@/components/TextField/TextField";
import { publicConfig } from "@/config/publicConfig";
import styles from "@/components/AuthCard/AuthForm.module.scss";
import { signup, type SignupState } from "./actions";

const initialState: SignupState = { userId: "", userName: "" };

// The same rules the service checks. The pattern allows printable English characters only,
// so a password typed by mistake with a Hebrew keyboard is caught here.
const { userIdLength, passwordMinLength, passwordMaxLength } = publicConfig.limits;
const PASSWORD_PATTERN = "[ -~]+";

export const SignupForm = () => {
    const { t } = useT();
    const [state, formAction, isPending] = useActionState(signup, initialState);

    return (
        <form action={formAction} className={styles.form}>
            <TextField
                label={t("pages.signup.userId")}
                hint={t("pages.signup.userIdHint")}
                invalidMessage={t("pages.signup.userIdInvalid")}
                name="userId"
                defaultValue={state.userId}
                inputMode="numeric"
                autoComplete="username"
                pattern={`[0-9]{${userIdLength}}`}
                maxLength={userIdLength}
                required
            />
            <TextField
                label={t("pages.signup.userName")}
                name="userName"
                defaultValue={state.userName}
                autoComplete="name"
                required
            />
            <TextField
                label={t("pages.signup.password")}
                hint={t("pages.signup.passwordHint")}
                invalidMessage={t("pages.signup.passwordInvalid")}
                name="password"
                type="password"
                autoComplete="new-password"
                minLength={passwordMinLength}
                maxLength={passwordMaxLength}
                pattern={PASSWORD_PATTERN}
                required
            />
            <TextField
                label={t("pages.signup.confirmPassword")}
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                required
            />
            {state.error && (
                <p role="alert" className={styles.error}>
                    {t(`pages.signup.errors.${state.error}`)}
                </p>
            )}
            <Button type="submit" disabled={isPending}>
                {isPending ? t("pages.signup.submitting") : t("pages.signup.submit")}
            </Button>
        </form>
    );
};
