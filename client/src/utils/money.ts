// The API keeps money in agorot; this shows it in shekels, the way the language writes it.
// signed: always show + or -, for money coming in or going out.
export const formatShekels = (agorot: number, language: string, { signed = false } = {}): string =>
    new Intl.NumberFormat(language, {
        style: "currency",
        currency: "ILS",
        signDisplay: signed ? "always" : "auto",
    }).format(agorot / 100);
