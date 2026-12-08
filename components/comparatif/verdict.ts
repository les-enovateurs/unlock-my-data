import { EU_COUNTRIES } from "@/constants/euCountries";

// Dominant tech giants (US + Chinese). Matched as a substring against the
// parent group, or the service's own name when it has none: Amazon's fiche
// has no group_name because Amazon *is* the group.
const TECH_GIANT_KEYWORDS = [
    "google", "alphabet", "meta", "facebook", "microsoft", "apple", "amazon",
    "alibaba", "bytedance", "tencent", "pdd holdings", "baidu", "xiaomi",
    "huawei", "x corp", "samsung",
];

export function isTechGiant(groupName: string | null | undefined, serviceName: string): boolean {
    const g = (groupName || serviceName).toLowerCase();
    return TECH_GIANT_KEYWORDS.some(k => g.includes(k));
}

// Same buckets as the label shown in the trackers row. One tracker more or
// less is not a verdict: 4 vs 5 must not crown a winner.
export function trackersGood(n: number | null): boolean | null {
    if (n == null) return null;
    if (n <= 2) return true;
    if (n <= 6) return null;
    return false;
}

export type BreachKind = "breach" | "cnil" | "eu";

export interface VerdictInput {
    euStorage: boolean;
    // True when the fiche says nothing and EU hosting is guessed from the
    // country of the head office.
    euFromCountry: boolean;
    bigTech: boolean;
    trackers: number | null;
    breach: boolean;
    breachKinds: BreachKind[];
}

export interface VerdictSources {
    name: string;
    countryCode?: string;
    lastBreach?: string | null;
    groupName?: string | null;
    outsideEuStorage?: boolean | null;
    sanctionedByCnil?: boolean;
    trackers?: unknown[];
    euFines?: { matched_on: string }[];
}

export function toVerdictInput(s: VerdictSources): VerdictInput {
    const breachKinds: BreachKind[] = [];
    if (s.lastBreach) breachKinds.push("breach");
    if (s.sanctionedByCnil === true) breachKinds.push("cnil");
    // A fine matched on the parent group is not a fine on this service.
    if ((s.euFines || []).some(e => e.matched_on === "alias")) breachKinds.push("eu");
    const euFromCountry = s.outsideEuStorage == null;
    return {
        euStorage: euFromCountry
            ? EU_COUNTRIES.has((s.countryCode || "").toLowerCase())
            : !s.outsideEuStorage,
        euFromCountry,
        bigTech: isTechGiant(s.groupName, s.name),
        trackers: Array.isArray(s.trackers) ? s.trackers.length : null,
        breach: breachKinds.length > 0,
        breachKinds,
    };
}

export const CRITERIA = ["eu", "independent", "trackers", "incidents"] as const;
export type Criterion = typeof CRITERIA[number];

// The rows the table shows, in the same true/false/null terms as their colour.
export function criteria(m: VerdictInput): (boolean | null)[] {
    return [m.euStorage, !m.bigTech, trackersGood(m.trackers), !m.breach];
}

export type Verdict =
    | { winner: "a" | "b"; won: Criterion[] }
    | { winner: null; reason: "tie" | "giant" | "noTrackers"; giant?: "a" | "b" };

// The winner is the service that takes more rows, i.e. exactly what the green
// cells show. A hidden weighted score let a ±1 tracker gap outweigh everything
// the reader could see.
export function verdictOf(a: VerdictInput, b: VerdictInput): Verdict {
    // Without a tracker measure on one side, the verdict would rest on the
    // other rows alone: Clearview AI came out "more respectful" than Amazon.
    if (a.trackers == null || b.trackers == null) return { winner: null, reason: "noTrackers" };
    const ca = criteria(a), cb = criteria(b);
    const wonByA = CRITERIA.filter((_, i) => ca[i] === true && cb[i] !== true);
    const wonByB = CRITERIA.filter((_, i) => cb[i] === true && ca[i] !== true);
    if (wonByA.length === wonByB.length) return { winner: null, reason: "tie" };
    const winner = wonByA.length > wonByB.length ? "a" : "b";
    // Hard rule: a site that tells people to leave the giants never crowns one
    // over an independent service. The rows still show where the giant scores.
    const [w, l] = winner === "a" ? [a, b] : [b, a];
    if (w.bigTech && !l.bigTech) return { winner: null, reason: "giant", giant: winner };
    return { winner, won: winner === "a" ? wonByA : wonByB };
}
