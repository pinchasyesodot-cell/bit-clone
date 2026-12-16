import { Sidebar } from "@/components/Sidebar/Sidebar";
import styles from "./layout.module.scss";

const AppLayout = ({ children }: Readonly<{ children: React.ReactNode }>) => {
    return (
        <div className={styles.shell}>
            <Sidebar />
            <main className={styles.main}>
                <div className={styles.content}>{children}</div>
            </main>
        </div>
    );
};

export default AppLayout;
