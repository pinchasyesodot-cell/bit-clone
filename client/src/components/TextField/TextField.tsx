import { useId, type InputHTMLAttributes } from "react";
import styles from "./TextField.module.scss";

type TextFieldProps = InputHTMLAttributes<HTMLInputElement> & {
    label: string;
    hint?: string;
};

export const TextField = ({ label, hint, ...inputProps }: TextFieldProps) => {
    const id = useId();
    const hintId = `${id}-hint`;

    return (
        <div className={styles.field}>
            <label htmlFor={id} className={styles.label}>
                {label}
            </label>
            <input id={id} className={styles.input} aria-describedby={hint ? hintId : undefined} {...inputProps} />
            {hint && (
                <p id={hintId} className={styles.hint}>
                    {hint}
                </p>
            )}
        </div>
    );
};
