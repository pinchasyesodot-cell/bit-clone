import Link from "next/link";
import { SearchX } from "lucide-react";
import { buttonClassName } from "@/components/Button/Button";
import { Card } from "@/components/Card/Card";
import { getT } from "@/i18n/server";
import styles from "./not-found.module.scss";

// Shown for any address that has no page, with a 404 status.
const NotFound = async () => {
    const { t } = await getT();

    return (
        <main className={styles.page}>
            <Card>
                <div className={styles.content}>
                    <SearchX size="2.5rem" aria-hidden="true" className={styles.icon} />
                    <h1 className={styles.title}>{t("notFound.title")}</h1>
                    <p className={styles.text}>{t("notFound.text")}</p>
                    <Link href="/" className={buttonClassName()}>
                        {t("notFound.home")}
                    </Link>
                </div>
            </Card>
        </main>
    );
};

export default NotFound;
