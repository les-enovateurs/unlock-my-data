export type ServiceLink = { slug: string; name: string };
export type BreachProvider = { name: string; slug?: string; others: ServiceLink[] };

export type Providers = Record<string, { name: string; service?: string }>;
type LinkedFiche = { name: string; status?: string; leaks?: { provider?: string }[] };

const HIDDEN_STATUSES = new Set(["draft", "changes_requested"]);

/** Published services reporting a breach at each provider, by provider key. */
export function servicesByProvider(fiches: Record<string, LinkedFiche>): Record<string, ServiceLink[]> {
    const out: Record<string, ServiceLink[]> = {};
    for (const [slug, fiche] of Object.entries(fiches)) {
        if (fiche.status && HIDDEN_STATUSES.has(fiche.status)) continue;
        for (const key of new Set((fiche.leaks ?? []).map((l) => l.provider))) {
            if (key) (out[key] ??= []).push({ slug, name: fiche.name });
        }
    }
    for (const services of Object.values(out)) services.sort((a, b) => a.name.localeCompare(b.name));
    return out;
}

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
