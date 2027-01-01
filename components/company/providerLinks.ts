export type ServiceLink = { slug: string; name: string };
export type BreachProvider = { name: string; slug?: string; others: ServiceLink[] };

export type GroupProof = { type: "legal" | "technical"; title: string; url: string; quote: string; checked_at: string };

export type Providers = Record<string, { name: string; service?: string }>;
export type LinkedFiche = { name: string; status?: string; group?: string; group_proofs?: GroupProof[]; leaks?: { provider?: string }[] };

const HIDDEN_STATUSES = new Set(["draft", "changes_requested"]);

/** Published services under each key that `keysOf` reads from their fiche. */
function servicesByKey(fiches: Record<string, LinkedFiche>, keysOf: (fiche: LinkedFiche) => (string | undefined)[]): Record<string, ServiceLink[]> {
    const out: Record<string, ServiceLink[]> = {};
    for (const [slug, fiche] of Object.entries(fiches)) {
        if (fiche.status && HIDDEN_STATUSES.has(fiche.status)) continue;
        for (const key of new Set(keysOf(fiche))) {
            if (key) (out[key] ??= []).push({ slug, name: fiche.name });
        }
    }
    for (const services of Object.values(out)) services.sort((a, b) => a.name.localeCompare(b.name));
    return out;
}

/** Published services reporting a breach at each provider, by provider key. */
export const servicesByProvider = (fiches: Record<string, LinkedFiche>) =>
    servicesByKey(fiches, (f) => (f.leaks ?? []).map((l) => l.provider));

/** A shared developer account or certificate is a hint, not proof of control. */
export const isGroupProven = (fiche: { group_proofs?: GroupProof[] }) =>
    (fiche.group_proofs ?? []).some((p) => p.type === "legal");

/** Published services whose group is proven, by group key. */
export const servicesByGroup = (fiches: Record<string, LinkedFiche>) =>
    servicesByKey(fiches, (f) => [isGroupProven(f) ? f.group : undefined]);

/** What a fiche shows next to a breach that happened at `key`. */
export function breachProvider(key: string | undefined, currentSlug: string, providers: Providers, affected: Record<string, ServiceLink[]>): BreachProvider | undefined {
    const provider = key ? providers[key] : undefined;
    if (!key || !provider) return undefined;
    return {
        name: provider.name,
        slug: provider.service,
        others: (affected[key] ?? []).filter((s) => s.slug !== currentSlug),
    };
}

/** Services hit through `slug`, when that service is itself a provider. */
export function servicesHitThrough(slug: string, providers: Providers, affected: Record<string, ServiceLink[]>): ServiceLink[] {
    return Object.entries(providers)
        .filter(([, p]) => p.service === slug)
        .flatMap(([key]) => affected[key] ?? [])
        .filter((s) => s.slug !== slug);
}
