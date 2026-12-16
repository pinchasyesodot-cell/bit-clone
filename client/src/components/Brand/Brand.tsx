import styles from "./Brand.module.scss";

export const Brand = () => {
    return (
        <div className={styles.brand}>
            <span className={styles.mark} aria-hidden="true">
                ₪
            </span>
            BIT
        </div>
    );
};
