"use client";

import { useEffect, useState } from "react";
import { CircleCheck, CircleX, LoaderCircle, X } from "lucide-react";
import { useT } from "next-i18next/client";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { sagaCleared, type SagaStatus } from "@/store/sagaSlice";
import styles from "./SagaProgress.module.scss";

// The way to success, in order. Each status is a step: PENDING debits the payer, PROCESSING credits the payee.
const STEPS: SagaStatus[] = ["PENDING", "PROCESSING", "COMPLETED"];

// A local saga ends in milliseconds: each step stays at least this long, so the user sees it happen.
const MIN_STEP_MS = 700;
const HIDE_AFTER_MS = 5000;

const TONE: Record<SagaStatus, string> = {
    PENDING: styles.working,
    PROCESSING: styles.working,
    COMPENSATING: styles.warning,
    COMPLETED: styles.done,
    FAILED: styles.failed,
};

export const SagaProgress = () => {
    const activeSagaId = useAppSelector((state) => state.saga.activeSagaId);

    return (
        // Always in the page, so screen readers already listen to it when the text inside changes.
        <div role="status" className={styles.region}>
            {/* A new key for each saga: its banner starts again from step 1. */}
            {activeSagaId && <SagaBanner key={activeSagaId} />}
        </div>
    );
};

const SagaBanner = () => {
    const { t } = useT();
    const dispatch = useAppDispatch();
    const status = useAppSelector((state) => state.saga.status);

    // How many steps are on screen. It moves up one step at a time, never past the real status.
    const [shownSteps, setShownSteps] = useState(1);
    const realSteps = status ? STEPS.indexOf(status) + 1 : 0;

    useEffect(() => {
        if (shownSteps >= realSteps) return;
        const timer = setTimeout(() => setShownSteps((steps) => steps + 1), MIN_STEP_MS);
        return () => clearTimeout(timer);
    }, [shownSteps, realSteps]);

    // A failure is shown at once; the way to success is shown step by step.
    const failed = status === "FAILED" || status === "COMPENSATING";
    const shown: SagaStatus | undefined = failed ? status : STEPS[shownSteps - 1];
    const finished = shown === "COMPLETED" || shown === "FAILED";

    useEffect(() => {
        if (!finished) return;
        const timer = setTimeout(() => dispatch(sagaCleared()), HIDE_AFTER_MS);
        return () => clearTimeout(timer);
    }, [finished, dispatch]);

    if (!shown) return null;

    return (
        <div className={`${styles.banner} ${TONE[shown]}`}>
            {shown === "COMPLETED" ? (
                <CircleCheck size="1.375rem" aria-hidden="true" />
            ) : shown === "FAILED" ? (
                <CircleX size="1.375rem" aria-hidden="true" />
            ) : (
                <LoaderCircle size="1.375rem" aria-hidden="true" className={styles.spin} />
            )}
            <div className={styles.text}>
                {!failed && <p className={styles.step}>{t("saga.step", { step: shownSteps, total: STEPS.length })}</p>}
                <p>{t(`saga.status.${shown}`)}</p>
            </div>
            <button
                type="button"
                className={styles.close}
                onClick={() => dispatch(sagaCleared())}
                aria-label={t("saga.close")}
            >
                <X size="1rem" aria-hidden="true" />
            </button>
        </div>
    );
};
