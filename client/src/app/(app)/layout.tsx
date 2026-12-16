import { Sidebar } from "@/components/Sidebar/Sidebar";
import styles from "./layout.module.scss";
import { Brand } from "@/components/Brand/Brand";

const AppLayout = ({ children }: Readonly<{ children: React.ReactNode }>) => {
    return (
        <div className={styles.shell}>
            <Sidebar />
            <div className={styles.column}>
                <header className={styles.topbar}>
                    <Brand />
                </header>
                <main className={styles.content}>{children}</main>
            </div>
        </div>
    );
};

export default AppLayout;
