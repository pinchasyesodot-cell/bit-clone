import { getT } from "@/i18n/server";
import styles from "./loading.module.scss";

// Shown while a page in the app is still fetching its data.
const Loading = async () => {
    const { t } = await getT();

    return (
        <div role="status" className={styles.skeleton}>
            <span className="visually-hidden">{t("common.loading")}</span>
            <div className={`${styles.block} ${styles.title}`} />
            <div className={`${styles.block} ${styles.subtitle}`} />
            <div className={styles.cards}>
                <div className={`${styles.block} ${styles.card}`} />
                <div className={`${styles.block} ${styles.card}`} />
                <div className={`${styles.block} ${styles.card}`} />
            </div>
        </div>
    );
};

export default Loading;
