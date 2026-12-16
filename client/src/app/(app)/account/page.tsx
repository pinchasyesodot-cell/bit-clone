import { Card } from "@/components/Card/Card";
import { PageHeader } from "@/components/PageHeader/PageHeader";

const AccountPage = () => {
    return (
        <>
            <PageHeader title="החשבון שלי" description="היתרה ופרטי החשבון שלך" />
            <Card>
                <p>כאן תופיע היתרה.</p>
            </Card>
        </>
    );
};

export default AccountPage;
