import Link from "next/link";
import { getMyAccount } from "@/api/account";
import { getRequestSummary, type RequestSummary } from "@/api/requests";
import { getSessionUser } from "@/auth/session";
import { Card } from "@/components/Card/Card";
import { PageHeader } from "@/components/PageHeader/PageHeader";
import { getT } from "@/i18n/server";
import { formatShekels } from "@/utils/money";
import styles from "./page.module.scss";

// Pending requests in each direction, over everyone I have requests with.
const countPending = (summary: RequestSummary[]) => ({
    incoming: summary.reduce((sum, entry) => sum + entry.incomingPending, 0),
    outgoing: summary.reduce((sum, entry) => sum + entry.outgoingPending, 0),
});

const AccountPage = async () => {
    // The four calls don't depend on each other, so they run at the same time.
    const [{ t, lng }, user, account, summary] = await Promise.all([
        getT(),
        getSessionUser(),
        getMyAccount(),
        getRequestSummary(),
    ]);

    const { incoming, outgoing } = countPending(summary);

    return (
        <>
            <PageHeader title={t("pages.account.title")} description={t("pages.account.description")} />
            <div className={styles.grid}>
                <Card>
                    <h2 className={styles.cardTitle}>{t("pages.account.balance")}</h2>
                    <p className={styles.balance}>{formatShekels(account.balance, lng)}</p>
                </Card>

                <Card>
                    <h2 className={styles.cardTitle}>{t("pages.account.details")}</h2>
                    <dl className={styles.details}>
                        <div>
                            <dt>{t("pages.account.accountNumber")}</dt>
                            <dd>{account.accountNumber}</dd>
                        </div>
                        <div>
                            <dt>{t("pages.account.name")}</dt>
                            <dd>{user.userName}</dd>
                        </div>
                        <div>
                            <dt>{t("pages.account.userId")}</dt>
                            <dd>{user.userId}</dd>
                        </div>
                    </dl>
                </Card>

                <Card>
                    <h2 className={styles.cardTitle}>{t("pages.account.pending")}</h2>
                    <div className={styles.pending}>
                        <p>{t("pages.account.incoming", { count: incoming })}</p>
                        <p>{t("pages.account.outgoing", { count: outgoing })}</p>
                        <Link href="/requests" className={styles.link}>
                            {t("pages.account.toRequests")}
                        </Link>
                    </div>
                </Card>
            </div>
        </>
    );
};

export default AccountPage;
