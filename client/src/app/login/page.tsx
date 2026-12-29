import Link from "next/link";
import { AuthCard } from "@/components/AuthCard/AuthCard";
import { getT } from "@/i18n/server";
import { LoginForm } from "./LoginForm";
import { loadLoginSearchParams } from "./searchParams";

const LoginPage = async ({ searchParams }: PageProps<"/login">) => {
    const [{ t }, { signedUp }] = await Promise.all([getT(), loadLoginSearchParams(searchParams)]);

    return (
        <AuthCard
            title={t("pages.login.title")}
            subtitle={t("pages.login.subtitle")}
            notice={signedUp ? t("pages.login.signedUp") : undefined}
            footer={
                <>
                    {t("pages.login.noAccount")} <Link href="/signup">{t("pages.login.toSignup")}</Link>
                </>
            }
        >
            <LoginForm />
        </AuthCard>
    );
};

export default LoginPage;
