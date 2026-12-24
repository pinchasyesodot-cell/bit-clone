import { getMyAccount } from "@/api/account";
import { getSessionUser } from "@/auth/session";
import { Brand } from "@/components/Brand/Brand";
import { LanguageSwitcher } from "@/components/LanguageSwitcher/LanguageSwitcher";
import { LiveUpdates } from "@/components/LiveUpdates/LiveUpdates";
import { LogoutButton } from "@/components/LogoutButton/LogoutButton";
import { Sidebar } from "@/components/Sidebar/Sidebar";
import { StoreProvider } from "@/store/StoreProvider";
import styles from "./layout.module.scss";
import { Balance } from "@/components/Balance/Balance";
import { SagaProgress } from "@/components/SagaProgress/SagaProgress";

const AppLayout = async ({ children }: Readonly<{ children: React.ReactNode }>) => {
    const [user, account] = await Promise.all([getSessionUser(), getMyAccount()]);

    return (
        <StoreProvider balance={account.balance}>
            <div className={styles.shell}>
                <LiveUpdates />
                <SagaProgress />
                <Sidebar user={user} />
                <div className={styles.column}>
                    <header className={styles.topbar}>
                        <Brand />
                        <Balance />
                        <div className={styles.topbarActions}>
                            <LanguageSwitcher />
                            <LogoutButton />
                        </div>
                    </header>
                    <main className={styles.content}>{children}</main>
                </div>
            </div>
        </StoreProvider>
    );
};

export default AppLayout;
