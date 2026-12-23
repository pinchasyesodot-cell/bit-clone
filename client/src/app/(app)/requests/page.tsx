import Link from "next/link";
import { listRequests, type MoneyRequest } from "@/api/requests";
import { getUsersByIds } from "@/api/users";
import { getSessionUser } from "@/auth/session";
import { Card } from "@/components/Card/Card";
import { PageHeader } from "@/components/PageHeader/PageHeader";
import { getT } from "@/i18n/server";
import { initials } from "@/utils/initials";
import { formatShekels } from "@/utils/money";
import { RequestActions } from "./RequestActions";
import { loadRequestsSearchParams, requestsUrl } from "./searchParams";
import styles from "./page.module.scss";

const TABS = ["incoming", "outgoing"] as const;

const STATUS_STYLE: Record<MoneyRequest["status"], string> = {
    PENDING: styles.pending,
    PROCESSING: styles.processing,
    COMPLETED: styles.completed,
    FAILED: styles.failed,
    COMPENSATING: styles.pending,
    DECLINED: styles.declined,
};

const RequestsPage = async ({ searchParams }: PageProps<"/requests">) => {
    const params = await loadRequestsSearchParams(searchParams);
    const box = params.box;
    const page = Math.max(1, params.page);

    const [{ t, lng }, me, requests] = await Promise.all([getT(), getSessionUser(), listRequests(box, page)]);

    // The other side of each request: who sent it to me, or who I sent it to.
    const otherIds = [
        ...new Set(requests.items.map((request) => (box === "incoming" ? request.creatorId : request.targetId))),
    ];
    const names = new Map((await getUsersByIds(otherIds)).map((user) => [user.userId, user.userName]));

    const lastPage = Math.max(1, Math.ceil(requests.total / requests.limit));
    const date = new Intl.DateTimeFormat(lng, { dateStyle: "medium", timeStyle: "short" });

    return (
        <>
            <PageHeader title={t("pages.requests.title")} description={t("pages.requests.description")} />

            <nav aria-label={t("pages.requests.tabsLabel")} className={styles.tabs}>
                {TABS.map((tab) => (
                    <Link
                        key={tab}
                        href={requestsUrl("/requests", { box: tab, page: 1 })}
                        aria-current={box === tab ? "page" : undefined}
                        className={styles.tab}
                    >
                        {t(`pages.requests.tabs.${tab}`)}
                    </Link>
                ))}
            </nav>

            {requests.items.length === 0 ? (
                <Card>
                    <p className={styles.empty}>{t("pages.requests.empty")}</p>
                </Card>
            ) : (
                <ul className={styles.list}>
                    {requests.items.map((request) => {
                        const otherId = box === "incoming" ? request.creatorId : request.targetId;
                        const name = names.get(otherId) ?? t("pages.requests.unknownUser");
                        const iPay = request.payerId === me.userId;

                        return (
                            <li key={request.requestId} className={styles.row}>
                                <span className={styles.avatar} aria-hidden="true">
                                    {initials(name)}
                                </span>

                                <div className={styles.main}>
                                    <p className={styles.title}>
                                        {t(`pages.requests.titles.${box}.${request.type}`, { name })}
                                    </p>
                                    {request.description && <p className={styles.description}>{request.description}</p>}
                                    <p className={styles.date}>{date.format(new Date(request.createdAt))}</p>
                                </div>

                                <div className={styles.side}>
                                    <span className={`${styles.amount} ${iPay ? styles.out : styles.in}`}>
                                        {formatShekels(iPay ? -request.amount : request.amount, lng, { signed: true })}
                                    </span>
                                    <span className={`${styles.badge} ${STATUS_STYLE[request.status]}`}>
                                        {t(`pages.requests.status.${request.status}`)}
                                    </span>
                                </div>

                                {box === "incoming" && request.status === "PENDING" && (
                                    <div className={styles.actions}>
                                        <RequestActions requestId={request.requestId} />
                                    </div>
                                )}
                            </li>
                        );
                    })}
                </ul>
            )}

            {lastPage > 1 && (
                <nav aria-label={t("pages.requests.pagingLabel")} className={styles.pager}>
                    {page > 1 ? (
                        <Link href={requestsUrl("/requests", { box, page: page - 1 })}>
                            {t("pages.requests.previous")}
                        </Link>
                    ) : (
                        <span />
                    )}
                    <span>{t("pages.requests.pageOf", { page, lastPage })}</span>
                    {page < lastPage ? (
                        <Link href={requestsUrl("/requests", { box, page: page + 1 })}>{t("pages.requests.next")}</Link>
                    ) : (
                        <span />
                    )}
                </nav>
            )}
        </>
    );
};

export default RequestsPage;
