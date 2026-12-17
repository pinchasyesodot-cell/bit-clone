import { getT } from "@/i18n/server";

const LoginPage = async () => {
    const { t } = await getT();

    return <h1>{t("pages.login.title")}</h1>;
};

export default LoginPage;
