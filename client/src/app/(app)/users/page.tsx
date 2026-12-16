import { Card } from "@/components/Card/Card";
import { PageHeader } from "@/components/PageHeader/PageHeader";

const UsersPage = () => {
    return (
        <>
            <PageHeader title="משתמשים" description="חיפוש משתמשים ופתיחת בקשה" />
            <Card>
                <p>כאן תופיע רשימת המשתמשים.</p>
            </Card>
        </>
    );
};

export default UsersPage;
