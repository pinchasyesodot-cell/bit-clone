import { Card } from "@/components/Card/Card";
import { PageHeader } from "@/components/PageHeader/PageHeader";

const RequestsPage = () => {
    return (
        <>
            <PageHeader title="בקשות" description="בקשות שקיבלת ובקשות ששלחת" />
            <Card>
                <p>כאן תופיע רשימת הבקשות.</p>
            </Card>
        </>
    );
};

export default RequestsPage;
