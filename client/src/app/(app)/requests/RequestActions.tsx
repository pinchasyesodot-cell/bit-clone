"use client";

import { useActionState } from "react";
import { useT } from "next-i18next/client";
import { Button } from "@/components/Button/Button";
import { useAppDispatch } from "@/store/hooks";
import { sagaStarted } from "@/store/sagaSlice";
import { decideRequest, type DecisionState } from "./actions";
import styles from "./RequestActions.module.scss";

const initialState: DecisionState = { error: null, sagaId: null };

export const RequestActions = ({ requestId }: { requestId: string }) => {
    const { t } = useT();
    const dispatch = useAppDispatch();

    // The server action, plus one step in the browser: once it returns a sagaId, follow that transfer.
    const [state, formAction, isPending] = useActionState(async (prevState: DecisionState, formData: FormData) => {
        const result = await decideRequest(prevState, formData);
        if (result.sagaId) dispatch(sagaStarted(result.sagaId));
        return result;
    }, initialState);

    return (
        <form action={formAction} className={styles.actions}>
            <input type="hidden" name="requestId" value={requestId} />
            <Button type="submit" size="sm" name="decision" value="approve" disabled={isPending}>
                {t("pages.requests.approve")}
            </Button>
            <Button type="submit" size="sm" variant="secondary" name="decision" value="decline" disabled={isPending}>
                {t("pages.requests.decline")}
            </Button>
            {state.error && (
                <p role="alert" className={styles.error}>
                    {t(`pages.requests.errors.${state.error}`)}
                </p>
            )}
        </form>
    );
};
