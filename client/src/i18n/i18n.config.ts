import { defineConfig } from "next-i18next";

export const i18nConfig = defineConfig({
    supportedLngs: ["he", "en"],
    fallbackLng: "he",
    // The language lives in a cookie, not in the URL: /account, not /he/account.
    localeInPath: false,
    // A dynamic import lets the bundler include the JSON files in the build.
    resourceLoader: (language, namespace) => import(`./locales/${language}/${namespace}.json`),
});
