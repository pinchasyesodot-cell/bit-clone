"use client";

import { useEffect, useState } from "react";
import { CircleCheck, CircleX, LoaderCircle, type LucideIcon, X } from "lucide-react";
import { useT } from "next-i18next/client";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { sagaCleared, type SagaStatus } from "@/store/sagaSlice";
import styles from "./SagaProgress.module.scss";

// The way to success, in order. Each status is a step: PENDING debits the payer, PROCESSING credits the payee.
const STEPS: SagaStatus[] = ["PENDING", "PROCESSING", "COMPLETED"];

// A local saga ends in milliseconds: each step stays at least this long, so the user sees it happen.
const MIN_STEP_MS = 700;
const HIDE_AFTER_MS = 5000;

// How each status looks: its color, its icon, and whether the icon spins while the transfer works.
const LOOK: Record<SagaStatus, { tone: string; Icon: LucideIcon; spin: boolean }> = {
    PENDING: { tone: styles.working, Icon: LoaderCircle, spin: true },
    PROCESSING: { tone: styles.working, Icon: LoaderCircle, spin: true },
    COMPENSATING: { tone: styles.warning, Icon: LoaderCircle, spin: true },
    COMPLETED: { tone: styles.done, Icon: CircleCheck, spin: false },
    FAILED: { tone: styles.failed, Icon: CircleX, spin: false },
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
    const { tone, Icon, spin } = LOOK[shown];

    return (
        <div className={`${styles.banner} ${tone}`}>
            <Icon size="1.375rem" aria-hidden="true" className={spin ? styles.spin : undefined} />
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
