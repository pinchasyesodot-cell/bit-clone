import type { ButtonHTMLAttributes } from "react";
import styles from "./Button.module.scss";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: "primary" | "secondary";
    size?: "md" | "sm";
};

export const Button = ({ variant = "primary", size = "md", type = "button", ...props }: ButtonProps) => {
    return <button type={type} {...props} className={`${styles.button} ${styles[variant]} ${styles[size]}`} />;
};
