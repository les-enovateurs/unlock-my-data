export function fmtDate(iso: string | undefined, lang: string) {
    if (!iso) return "";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleDateString(lang === "fr" ? "fr-FR" : "en-US", { year: "numeric", month: "short", day: "numeric" });
}

/* Enforcement-tracker dates come in three precisions: "2019", "2019-07" and
   "2019-07-22". Passing the first two to fmtDate would invent a day and a month
   that the regulator never published, so each precision is formatted as-is. */
export function fmtFineDate(raw: string | undefined, lang: string) {
    if (!raw) return "";
    const locale = lang === "fr" ? "fr-FR" : "en-US";
    if (/^\d{4}$/.test(raw)) return raw;
    const ym = /^(\d{4})-(\d{2})$/.exec(raw);
    if (ym) {
        return new Date(Number(ym[1]), Number(ym[2]) - 1, 1)
            .toLocaleDateString(locale, { year: "numeric", month: "long" });
    }
    return fmtDate(raw, lang);
}

export function fmtEuro(n: number, lang: string) {
    return new Intl.NumberFormat(lang === "en" ? "en-GB" : "fr-FR", {
        style: "currency", currency: "EUR", maximumFractionDigits: 0,
    })
        .format(n)
        // fr-FR groups with U+202F (narrow no-break space), which the display
        // font renders so tight that "2 619 051 000" reads as one digit run.
        .replace(/\u202f/g, "\u00a0");
}
