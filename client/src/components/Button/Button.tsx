import type { ButtonHTMLAttributes } from "react";
import styles from "./Button.module.scss";

type Variant = "primary" | "secondary";
type Size = "md" | "sm";

// The button look, for a <Link> that should look like a button.
export const buttonClassName = (variant: Variant = "primary", size: Size = "md") =>
    `${styles.button} ${styles[variant]} ${styles[size]}`;

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: Variant;
    size?: Size;
};

export const Button = ({ variant = "primary", size = "md", type = "button", ...props }: ButtonProps) => {
    return <button type={type} {...props} className={buttonClassName(variant, size)} />;
};
