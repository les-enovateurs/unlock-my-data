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
    fines?: { matched_on: string; country: string | null }[];
}

export function toVerdictInput(s: VerdictSources): VerdictInput {
    const breachKinds: BreachKind[] = [];
    if (s.lastBreach) breachKinds.push("breach");
    // A fine matched on the parent group is not a fine on this service.
    const ownFines = (s.fines || []).filter(f => f.matched_on === "alias");
    if (s.sanctionedByCnil === true || ownFines.some(f => f.country === "France")) breachKinds.push("cnil");
    if (ownFines.some(f => f.country !== "France")) breachKinds.push("eu");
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
