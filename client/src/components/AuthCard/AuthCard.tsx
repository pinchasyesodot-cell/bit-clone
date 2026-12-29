import { Brand } from "@/components/Brand/Brand";
import { Card } from "@/components/Card/Card";
import { LanguageSwitcher } from "@/components/LanguageSwitcher/LanguageSwitcher";
import styles from "./AuthCard.module.scss";

type AuthCardProps = {
    title: string;
    subtitle: string;
    // Good news above the form, such as "you're signed up".
    notice?: string;
    // Under the form: the way to the other page (sign in ↔ sign up).
    footer: React.ReactNode;
    children: React.ReactNode;
};

// The frame of the pages for signed-out users: the language switch in the corner, one card in the middle.
export const AuthCard = ({ title, subtitle, notice, footer, children }: AuthCardProps) => (
    <main className={styles.page}>
        <div className={styles.corner}>
            <LanguageSwitcher />
        </div>
        <div className={styles.panel}>
            <Card>
                <div className={styles.header}>
                    <Brand />
                    <h1 className={styles.title}>{title}</h1>
                    <p className={styles.subtitle}>{subtitle}</p>
                </div>
                {notice && (
                    <p role="status" className={styles.notice}>
                        {notice}
                    </p>
                )}
                {children}
                <p className={styles.footer}>{footer}</p>
            </Card>
        </div>
    </main>
);
