import { Sidebar } from "@/components/Sidebar/Sidebar";
import styles from "./layout.module.scss";

export default function AppLayout({ children }: Readonly<{ children: React.ReactNode }>) {
    return (
        <div className={styles.shell}>
            <Sidebar />
            <main className={styles.main}>{children}</main>
        </div>
    );
}
