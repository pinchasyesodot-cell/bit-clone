import { getRequestSummary, type RequestSummary } from "@/api/requests";
import { searchUsers } from "@/api/users";
import { Card } from "@/components/Card/Card";
import { PageHeader } from "@/components/PageHeader/PageHeader";
import { RequestButton } from "@/components/RequestDialog/RequestButton";
import { getT } from "@/i18n/server";
import { initials } from "@/utils/initials";
import { SearchBox } from "./SearchBox";
import { loadUsersSearchParams } from "./searchParams";
import styles from "./page.module.scss";

// userId → pending counts, so each row finds its numbers without a search.
const pendingByUserId = (summary: RequestSummary[]) => new Map(summary.map((entry) => [entry.userId, entry]));

const UsersPage = async ({ searchParams }: PageProps<"/users">) => {
    const { q } = await loadUsersSearchParams(searchParams);
    const [{ t }, users, summary] = await Promise.all([getT(), searchUsers(q), getRequestSummary()]);

    const pendingByUser = pendingByUserId(summary);

    return (
        <>
            <PageHeader title={t("pages.users.title")} description={t("pages.users.description")} />
            <SearchBox />

            <div className={styles.results}>
                {users.length === 0 ? (
                    <Card>
                        <p className={styles.empty}>{t("pages.users.empty")}</p>
                    </Card>
                ) : (
                    <ul className={styles.list}>
                        {users.map((user) => {
                            const pending = pendingByUser.get(user.userId);

                            return (
                                <li key={user.userId} className={styles.row}>
                                    <span className={styles.avatar} aria-hidden="true">
                                        {initials(user.userName)}
                                    </span>
                                    <div className={styles.who}>
                                        <span className={styles.name}>{user.userName}</span>
                                        <span className={styles.id}>{user.userId}</span>
                                        <div className={styles.badges}>
                                            {pending?.incomingPending ? (
                                                <span className={`${styles.badge} ${styles.incoming}`}>
                                                    {t("pages.users.incoming", { count: pending.incomingPending })}
                                                </span>
                                            ) : null}
                                            {pending?.outgoingPending ? (
                                                <span className={`${styles.badge} ${styles.outgoing}`}>
                                                    {t("pages.users.outgoing", { count: pending.outgoingPending })}
                                                </span>
                                            ) : null}
                                        </div>
                                    </div>
                                    <RequestButton user={user} />
                                </li>
                            );
                        })}
                    </ul>
                )}
            </div>
        </>
    );
};

export default UsersPage;
