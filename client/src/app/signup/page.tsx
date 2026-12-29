import Link from "next/link";
import { AuthCard } from "@/components/AuthCard/AuthCard";
import { getT } from "@/i18n/server";
import { SignupForm } from "./SignupForm";

const SignupPage = async () => {
    const { t } = await getT();

    return (
        <AuthCard
            title={t("pages.signup.title")}
            subtitle={t("pages.signup.subtitle")}
            footer={
                <>
                    {t("pages.signup.haveAccount")} <Link href="/login">{t("pages.signup.toLogin")}</Link>
                </>
            }
        >
            <SignupForm />
        </AuthCard>
    );
};

export default SignupPage;
