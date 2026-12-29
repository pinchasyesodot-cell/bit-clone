"use client";

import { useEffect } from "react";
import { useT } from "next-i18next/client";
import { Button } from "@/components/Button/Button";
import { Card } from "@/components/Card/Card";
import styles from "./ErrorState.module.scss";

type ErrorStateProps = {
    error: unknown;
    retry: () => void;
};

export const ErrorState = ({ error, retry }: ErrorStateProps) => {
    const { t } = useT();

    // The details stay in the console; the user gets a plain message.
    useEffect(() => {
        console.error(error);
    }, [error]);

    return (
        <div className={styles.wrapper}>
            <Card>
                <div role="alert" className={styles.content}>
                    <h1 className={styles.title}>{t("error.title")}</h1>
                    <p className={styles.text}>{t("error.text")}</p>
                    <Button onClick={retry}>{t("error.retry")}</Button>
                </div>
            </Card>
        </div>
    );
};
