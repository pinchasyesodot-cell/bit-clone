"use client";

import { useActionState, useEffect, useRef } from "react";
import { useT } from "next-i18next/client";
import type { User } from "@/api/users";
import { Button } from "@/components/Button/Button";
import { TextField } from "@/components/TextField/TextField";
import { createRequest, type RequestFormState } from "./actions";
import styles from "./RequestDialog.module.scss";
import { publicConfig } from "@/config/publicConfig";

const initialState: RequestFormState = { sent: false };

type RequestDialogProps = {
    user: User;
    onClose: () => void;
    onSent: () => void;
};

export const RequestDialog = ({ user, onClose, onSent }: RequestDialogProps) => {
    const { t } = useT();
    const dialogRef = useRef<HTMLDialogElement>(null);
    const [state, formAction, isPending] = useActionState(createRequest, initialState);
    // One dialog per user on the page, so the ID includes theirs.
    const titleId = `request-title-${user.userId}`;

    // Runs each time <Activity> shows this dialog, and cleans up when it hides it.
    useEffect(() => {
        const dialog = dialogRef.current;
        dialog?.showModal();
        return () => dialog?.close();
    }, []);

    useEffect(() => {
        if (state.sent) onSent();
    }, [state, onSent]);

    return (
        <dialog ref={dialogRef} className={styles.dialog} onClose={onClose} aria-labelledby={titleId}>
            <h2 id={titleId} className={styles.title}>
                {t("requestDialog.title", { name: user.userName })}
            </h2>
            <p className={styles.subtitle}>{user.userId}</p>

            <form action={formAction} className={styles.form}>
                <input type="hidden" name="targetId" value={user.userId} />

                <fieldset className={styles.fieldset}>
                    <legend className={styles.legend}>{t("requestDialog.type")}</legend>
                    <div className={styles.types}>
                        <label className={styles.option}>
                            <input type="radio" name="type" value="REQUEST" defaultChecked />
                            {t("requestDialog.request")}
                        </label>
                        <label className={styles.option}>
                            <input type="radio" name="type" value="SEND" />
                            {t("requestDialog.send")}
                        </label>
                    </div>
                </fieldset>

                <TextField
                    label={t("requestDialog.amount")}
                    hint={t("requestDialog.amountHint")}
                    invalidMessage={t("requestDialog.amountInvalid")}
                    name="amount"
                    inputMode="decimal"
                    pattern="[0-9]+(\.[0-9]{1,2})?"
                    autoComplete="off"
                    required
                />
                <TextField
                    label={t("requestDialog.description")}
                    name="description"
                    maxLength={publicConfig.limits.descriptionMaxLength}
                />

                {state.error && (
                    <p role="alert" className={styles.error}>
                        {t(`requestDialog.errors.${state.error}`)}
                    </p>
                )}

                <div className={styles.actions}>
                    <Button variant="secondary" onClick={onClose}>
                        {t("requestDialog.cancel")}
                    </Button>
                    <Button type="submit" disabled={isPending}>
                        {isPending ? t("requestDialog.submitting") : t("requestDialog.submit")}
                    </Button>
                </div>
            </form>
        </dialog>
    );
};
