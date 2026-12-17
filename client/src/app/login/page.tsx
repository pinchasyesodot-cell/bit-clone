import { Brand } from "@/components/Brand/Brand";
import { Card } from "@/components/Card/Card";
import { LanguageSwitcher } from "@/components/LanguageSwitcher/LanguageSwitcher";
import { getT } from "@/i18n/server";
import { LoginForm } from "./LoginForm";
import styles from "./page.module.scss";

const LoginPage = async () => {
    const { t } = await getT();

    return (
        <main className={styles.page}>
            <div className={styles.corner}>
                <LanguageSwitcher />
            </div>
            <div className={styles.panel}>
                <Card>
                    <div className={styles.header}>
                        <Brand />
                        <h1 className={styles.title}>{t("pages.login.title")}</h1>
                        <p className={styles.subtitle}>{t("pages.login.subtitle")}</p>
                    </div>
                    <LoginForm />
                </Card>
            </div>
        </main>
    );
};

export default LoginPage;
