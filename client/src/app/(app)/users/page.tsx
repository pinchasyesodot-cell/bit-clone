import { Card } from "@/components/Card/Card";
import { PageHeader } from "@/components/PageHeader/PageHeader";
import { getT } from "@/i18n/server";

const UsersPage = async () => {
    const { t } = await getT();

    return (
        <>
            <PageHeader title={t("pages.users.title")} description={t("pages.users.description")} />
            <Card>
                <p>{t("pages.users.placeholder")}</p>
            </Card>
        </>
    );
};

export default UsersPage;
