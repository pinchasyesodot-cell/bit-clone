"use client";

import { Activity, useState } from "react";
import { ArrowLeftRight } from "lucide-react";
import { useT } from "next-i18next/client";
import type { User } from "@/api/users";
import { Button } from "@/components/Button/Button";
import { RequestDialog } from "./RequestDialog";

export const RequestButton = ({ user }: { user: User }) => {
    const { t } = useT();
    const [open, setOpen] = useState(false);
    // A new key after a request is sent: React starts the form from scratch.
    const [formKey, setFormKey] = useState(0);

    return (
        <>
            <Button
                variant="secondary"
                size="sm"
                onClick={() => setOpen(true)}
                aria-label={t("requestDialog.openFor", { name: user.userName })}
            >
                <ArrowLeftRight size="1rem" aria-hidden="true" />
                {t("requestDialog.open")}
            </Button>

            {/* Hidden, not removed: a half-filled request is still there when it opens again. */}
            <Activity mode={open ? "visible" : "hidden"}>
                <RequestDialog
                    key={formKey}
                    user={user}
                    onClose={() => setOpen(false)}
                    onSent={() => {
                        setOpen(false);
                        setFormKey((key) => key + 1);
                    }}
                />
            </Activity>
        </>
    );
};
