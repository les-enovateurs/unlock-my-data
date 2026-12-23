type Fine = { date?: string | null; fine_eur: number | null };

/** True when the contributor text already reports this fine: same year and same
 *  amount. Anything less certain returns false, so a fine is shown twice rather
 *  than hidden by mistake. */
export function isFineInText(fine: Fine, text: string | undefined): boolean {
    const year = fine.date?.slice(0, 4);
    if (!text || !year || !fine.fine_eur || !text.includes(year)) return false;
    const grouped = String(fine.fine_eur).replace(/\B(?=(\d{3})+$)/g, "[\\s.,]?");
    const millions = String(fine.fine_eur / 1e6).replace(".", "[.,]");
    return new RegExp(`(?<![\\d.,]|\\d\\s)(?:${grouped}\\s*(?:€|euros?)|€\\s?${grouped}(?!\\d)|€?${millions}(?:[.,]0+)?\\s*(?:M€|millions?))`, "i").test(text);
}
