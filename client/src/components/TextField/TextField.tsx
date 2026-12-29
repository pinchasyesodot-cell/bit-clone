"use client";

import { useId, useState, type InputHTMLAttributes } from "react";
import styles from "./TextField.module.scss";

type TextFieldProps = InputHTMLAttributes<HTMLInputElement> & {
    label: string;
    hint?: string;
    // Shown instead of the hint while the browser rejects the value (pattern, required, ...).
    invalidMessage?: string;
};

export const TextField = ({
    label,
    hint,
    invalidMessage,
    onBlur,
    onInput,
    onInvalid,
    ...inputProps
}: TextFieldProps) => {
    const id = useId();
    const messageId = `${id}-message`;
    const [invalid, setInvalid] = useState(false);
    const message = invalid && invalidMessage ? invalidMessage : hint;

    return (
        <div className={styles.field}>
            <label htmlFor={id} className={styles.label}>
                {label}
            </label>
            <input
                id={id}
                className={styles.input}
                aria-invalid={invalid}
                aria-describedby={message ? messageId : undefined}
                // Leaving the field with a wrong value: show the message.
                onBlur={(event) => {
                    const input = event.currentTarget;
                    setInvalid(input.value !== "" && !input.validity.valid);
                    onBlur?.(event);
                }}
                // Already showing it: clear it the moment the value is fixed.
                onInput={(event) => {
                    if (invalid) setInvalid(!event.currentTarget.validity.valid);
                    onInput?.(event);
                }}
                // A submit with a wrong or missing value.
                onInvalid={(event) => {
                    setInvalid(true);
                    onInvalid?.(event);
                }}
                {...inputProps}
            />
            {message && (
                <p id={messageId} className={invalid ? styles.error : styles.hint}>
                    {message}
                </p>
            )}
        </div>
    );
};
