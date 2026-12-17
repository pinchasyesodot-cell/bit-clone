import { Sidebar } from "@/components/Sidebar/Sidebar";
import styles from "./layout.module.scss";
import { Brand } from "@/components/Brand/Brand";
import { LanguageSwitcher } from "@/components/LanguageSwitcher/LanguageSwitcher";

const AppLayout = ({ children }: Readonly<{ children: React.ReactNode }>) => {
    return (
        <div className={styles.shell}>
            <Sidebar />
            <div className={styles.column}>
                <header className={styles.topbar}>
                    <Brand />
                    <LanguageSwitcher />
                </header>
                <main className={styles.content}>{children}</main>
            </div>
        </div>
    );
};

export default AppLayout;
