import { Card } from "@/components/Card/Card";
import { PageHeader } from "@/components/PageHeader/PageHeader";
import { getT } from "@/i18n/server";

const RequestsPage = async () => {
    const { t } = await getT();

    return (
        <>
            <PageHeader title={t("pages.requests.title")} description={t("pages.requests.description")} />
            <Card>
                <p>{t("pages.requests.placeholder")}</p>
            </Card>
        </>
    );
};

export default RequestsPage;
