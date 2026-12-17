import { Card } from "@/components/Card/Card";
import { PageHeader } from "@/components/PageHeader/PageHeader";
import { getT } from "@/i18n/server";

const AccountPage = async () => {
    const { t } = await getT();

    return (
        <>
            <PageHeader title={t("pages.account.title")} description={t("pages.account.description")} />
            <Card>
                <p>{t("pages.account.placeholder")}</p>
            </Card>
        </>
    );
};

export default AccountPage;
