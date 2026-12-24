import { getSessionUser } from "@/auth/session";
import { Brand } from "@/components/Brand/Brand";
import { LanguageSwitcher } from "@/components/LanguageSwitcher/LanguageSwitcher";
import { LogoutButton } from "@/components/LogoutButton/LogoutButton";
import { Sidebar } from "@/components/Sidebar/Sidebar";
import styles from "./layout.module.scss";
import { LiveUpdates } from "@/components/LiveUpdates/LiveUpdates";

const AppLayout = async ({ children }: Readonly<{ children: React.ReactNode }>) => {
    const user = await getSessionUser();

    return (
        <div className={styles.shell}>
            <LiveUpdates />
            <Sidebar user={user} />
            <div className={styles.column}>
                <header className={styles.topbar}>
                    <Brand />
                    <div className={styles.topbarActions}>
                        <LanguageSwitcher />
                        <LogoutButton />
                    </div>
                </header>
                <main className={styles.content}>{children}</main>
            </div>
        </div>
    );
};

export default AppLayout;
