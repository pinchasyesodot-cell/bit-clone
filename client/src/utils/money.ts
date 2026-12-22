// The API keeps money in agorot; this shows it in shekels, the way the language writes it.
export const formatShekels = (agorot: number, language: string): string =>
    new Intl.NumberFormat(language, { style: "currency", currency: "ILS" }).format(agorot / 100);
