import type { FicheBreach } from "./FicheAvancee";
import { pickLang } from "@/lib/pickLang";
import type { Leak } from "@/types/form";
import type { BreachProvider } from "./providerLinks";

type HibpBreach = { title?: string; name?: string; breachDate: string; pwnCount?: number; description?: string; dataClasses?: string[] };
type BlfBreach = {
    date: string; processor?: string | null; volume?: string | null; sensitive?: boolean; data_types?: string[];
    description?: string | null; links?: string[];
    source?: string | null; verified_by_manual?: boolean;
};
// Contributor reports in the data don't always carry every field `Leak` requires.
type ContributedLeak = Partial<Leak> & Pick<Leak, "date">;

const day = (iso: string) => (iso || "").slice(0, 10);

/**
 * One list from the three breach sources: Have I Been Pwned, Bonjour la Fuite (scraped into
 * `data_breaches`) and contributor reports (`leaks`). A contributor report supersedes the
 * Bonjour la Fuite entry it was written from, either flagged on that entry or named by date.
 * Named by date against Have I Been Pwned, it is merged instead: HIBP keeps its exact count
 * and data classes, the report adds its links and its contributor.
 */
export function mergeBreaches(
    serviceName: string,
    lang: string,
    hibp: HibpBreach[],
    blf: BlfBreach[] | null | undefined,
    leaks: ContributedLeak[] | null | undefined,
    stripHtml: (s: string) => string,
    providerOf: (key: string | undefined) => BreachProvider | undefined = () => undefined,
): FicheBreach[] {
    const replaced = new Set((leaks ?? []).map((l) => l.replaces_breach_date).filter(Boolean).map((d) => day(d!)));
    const leakLinks = (l: ContributedLeak) => [l.media_link, l.proof_url].filter((u): u is string => Boolean(u));
    const mergedLeaks = new Set<ContributedLeak>();
    const fromHibp = hibp.map((b): FicheBreach => {
        const leak = (leaks ?? []).find((l) => l.replaces_breach_date && day(l.replaces_breach_date) === day(b.breachDate));
        if (leak) mergedLeaks.add(leak);
        return {
            source: "hibp",
            name: b.title || b.name || serviceName,
            date: b.breachDate,
            count: b.pwnCount || 0,
            kind: /scrap/i.test(`${b.title} ${b.name} ${b.description}`) ? "scrape" : "intrusion",
            classes: b.dataClasses || [],
            desc: b.description ? stripHtml(b.description) : "",
            links: leak ? leakLinks(leak) : [],
            contributor: leak?.contributor,
            provider: providerOf(leak?.provider),
        };
    });
    const fromBlf = (blf ?? [])
        .filter((b) => !b.verified_by_manual && !replaced.has(day(b.date)))
        .map((b): FicheBreach => ({
            source: "blf",
            name: b.processor || serviceName,
            date: day(b.date),
            volume: b.volume || undefined,
            sensitive: b.sensitive || undefined,
            classes: b.data_types || [],
            desc: b.description || "",
            links: b.links || [],
        }));
    const fromLeaks = (leaks ?? []).filter((l) => !mergedLeaks.has(l)).map((l): FicheBreach => ({
        source: "contributor",
        name: serviceName,
        date: day(l.date),
        classes: [],
        desc: pickLang(l, "type", lang) || "",
        links: leakLinks(l),
        contributor: l.contributor,
        provider: providerOf(l.provider),
    }));
    return [...fromHibp, ...fromBlf, ...fromLeaks].sort((a, b) => (a.date < b.date ? 1 : -1));
}
