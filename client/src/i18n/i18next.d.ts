import "i18next";
import type common from "./locales/he/common.json";

// Teach TypeScript the translation keys, so t("nav.acount") fails typecheck.
declare module "i18next" {
    interface CustomTypeOptions {
        defaultNS: "common";
        resources: { common: typeof common };
    }
}
