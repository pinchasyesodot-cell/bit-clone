import type { ButtonHTMLAttributes } from "react";
import styles from "./Button.module.scss";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: "primary" | "secondary";
};

export const Button = ({ variant = "primary", type = "button", ...props }: ButtonProps) => {
    return <button type={type} {...props} className={`${styles.button} ${styles[variant]}`} />;
};
