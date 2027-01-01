import fs from 'node:fs/promises';
import contributorAliases from "@/public/data/contributor-aliases.json";
import path from 'node:path';

import slugs from '../../public/data/manual/slugs.json';
import servicesData from '../../public/data/services.json';
import providersData from '../../public/data/providers.json';
import { groupNameOf } from '@/lib/groups';
import publishedQuotes from '../../public/data/policy-analysis/_quotes.json';
import publishedHistory from '../../public/data/policy-analysis/_history.json';
import { notFound } from 'next/navigation';
import SupportCallout from '@/components/support/SupportCallout';
import { Metadata } from 'next';

import {
    getEntrepriseData,
    getBreachData,
    getTermsArchiveData,
    getEnforcementFines
} from './manual-components/data';
import { findSimilarServices } from './manual-components/helpers';
import { altLabel } from './manual-components/altLabels';
import { t } from './manual-components/i18n';

import { compareVersions, findApkLabApp, isOwnReport, type ApkLabStatic } from '@/lib/apkLab';
import { toEasyAccess } from '@/constants/formOptions';
import { reportFor } from '@/lib/playstore';
import { countryCoordinates, toTransferCode, transferCountryName } from '@/lib/map/country-coordinates';
import { localizedCountry } from '@/lib/geo/serviceGeo';
import { EU_COUNTRIES } from '@/constants/euCountries';
import { isHealthPermission, permissionLabel } from '@/data/permissionLabels';
import type { KeyQuoteEntry } from './KeyQuotes';
import type { PolicyChange } from './PolicyHistory';
import FicheAvancee, {
    FicheAnalysis,
    FicheApk,
    FicheApkLab,
    FicheContributor,
    FicheDocument,
    FicheMemo,
    FichePerm,
    FicheProps,
    FicheTracker,
    FicheVulnerability
} from './FicheAvancee';
import { mergeBreaches } from './ficheBreaches';
import { breachProvider, servicesByGroup, servicesByProvider, servicesHitThrough, type Providers, type ServiceLink } from './providerLinks';
import { FICHE_TAB_LABELS, ficheHref, ficheTabIds, groupHref, type FicheTabId } from './ficheTabs';
import type { ReviewSidecar } from '@/components/review/reviewTypes';
import { contactsFor } from '@/lib/contacts';
import { pickLang } from '@/lib/pickLang';

/**
 * Fiches whose `comments` field is an editorial reading meant for readers.
 * On older fiches the same field holds contributor-to-contributor remarks —
 * disagreements, open questions — which have no place on the public page.
 * Allowlist until those are sorted out, one fiche at a time.
 */
const NOTES_SLUGS = new Set([
    'clementoni-airo',
    'curio',
    'lexibook-elo',
    'loona',
    'miko',
    'vtech-bear',
    'vtech-kidicom-chat',
    'vtech-kidiconnect',
]);

export async function generateStaticParams() {
    return slugs
}

export async function generateMetadata({ params }: { params: { slug: string, lang: string } }): Promise<Metadata> {
    const lang = params.lang || 'fr';
    const entreprise = await getEntrepriseData(params.slug);
    return {
        title: entreprise ? `${entreprise.name} - ${t(lang, 'companyDetailsSuffix')}` : t(lang, 'companyNotFoundTitle'),
        description: entreprise?.name ? t(lang, 'companyDetailsDescription', entreprise.name) : undefined
    };
}

type PermCatalogEntry = {
    description?: string;
    label?: string;
    protection_level?: string;
};

type TrackerCatalogEntry = { id: number; name: string };

type TrackerCompanies = {
    companies: Record<string, { name: string; country: string | null; source: string | null }>;
    trackers: Record<string, string>;
};

const EU_DESTINATIONS = new Set([...EU_COUNTRIES, "eu", "eea"]);

const ACQUISITION_LABELS: Record<string, string> = {
    apkpure: "APKPure",
    "google-play": "Google Play",
};


function isTruthyFlag(v: unknown): boolean {
    if (typeof v === "boolean") return v;
    if (typeof v === "string") return /^(true|oui|yes|1)$/i.test(v.trim());
    return false;
}

function stripHtml(s: string): string {
    return s.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
}

function parseStringList(v: unknown): string[] {
    if (Array.isArray(v)) return v.map(String);
    if (typeof v === "string") {
        try {
            return JSON.parse(v.replace(/'/g, '"'));
        } catch {
            return v ? [v] : [];
        }
    }
    return [];
}

async function loadJson<T>(importer: () => Promise<{ default: T }>): Promise<T | null> {
    try {
        return (await importer()).default;
    } catch {
        return null;
    }
}

/**
 * Read an optional JSON data file from disk at build time.
 *
 * Used for directories that may be empty or absent (the human-review sidecars
 * only land once a review PR is merged): a dynamic `import()` is resolved by the
 * bundler, so a missing directory fails the build before any `try/catch` runs.
 */
async function loadJsonFile<T>(relativePath: string): Promise<T | null> {
    try {
        // turbopackIgnore keeps the tracer from walking the whole project for this read
        const raw = await fs.readFile(path.join(/* turbopackIgnore: true */ process.cwd(), relativePath), 'utf8');
        return JSON.parse(raw) as T;
    } catch {
        return null;
    }
}

const providers: Providers = providersData;

type LinkedServices = Record<'byProvider' | 'byGroup', Record<string, ServiceLink[]>>;

let linkedServices: Promise<LinkedServices> | undefined;

/** Reads every fiche, so once per build worker rather than once per page. */
function loadLinkedServices() {
    linkedServices ??= Promise.all(slugs.map(async ({ slug }) => [slug, await getEntrepriseData(slug)] as const))
        .then((entries) => {
            const fiches = Object.fromEntries(entries.flatMap(([slug, f]) => (f ? [[slug, f]] : [])));
            return { byProvider: servicesByProvider(fiches), byGroup: servicesByGroup(fiches) };
        });
    return linkedServices;
}

/** Groups with their own page: at least two published services, each with a legal proof. */
export async function groupPages() {
    const { byGroup } = await loadLinkedServices();
    return Object.entries(byGroup).filter(([, services]) => services.length > 1).map(([group, services]) => ({ group, services }));
}

export default async function Manual({ slug, lang = 'fr', tab = 'ess' }: { slug: string, lang: string, tab?: FicheTabId }) {
    return (
        <>
            <FicheAvancee {...await buildFicheProps(slug, lang)} tab={tab} />
            <div className="mx-auto max-w-5xl px-4 pb-16 sm:px-6 lg:px-8">
                <SupportCallout lang={lang} />
            </div>
        </>
    );
}

const TAB_DESCRIPTIONS: Record<Exclude<FicheTabId, 'ess'>, { fr: (n: string) => string; en: (n: string) => string }> = {
    tech: {
        fr: (n) => `Permissions et pisteurs de l'application ${n} : ce que l'analyse de son APK révèle.`,
        en: (n) => `Permissions and trackers in the ${n} app: what its APK analysis reveals.`,
    },
    droits: {
        fr: (n) => `Récupérer ou supprimer vos données chez ${n} : démarche, contact et délai de réponse.`,
        en: (n) => `Get or delete your data at ${n}: procedure, contact and response time.`,
    },
    fuites: {
        fr: (n) => `Fuites de données chez ${n}, où partent vos données et les sanctions RGPD prononcées contre l'entreprise.`,
        en: (n) => `Data breaches at ${n}, where your data goes and the GDPR fines issued against the company.`,
    },
    donnees: {
        fr: (n) => `Ce que dit la politique de confidentialité de ${n}, et l'évolution de ses conditions d'utilisation.`,
        en: (n) => `What ${n}'s privacy policy says, and how its terms of service changed.`,
    },
};

/** Tab availability does not depend on the language, so one build of the props decides for both routes. */
export async function ficheTabStaticParams(slug: string) {
    // buildFicheProps calls notFound() for a catalogue entry without a fiche, which would abort the export.
    if (!(await getEntrepriseData(slug))) return [];
    const tabs = ficheTabIds(await buildFicheProps(slug, 'fr'));
    return tabs.filter((tab) => tab !== 'ess').map((tab) => ({ tab }));
}

/** Quotes are published without the analysis that opens the policy tab: such a fiche
 *  has no `donnees` page, and its root already shows the featured quote. */
export async function policyTabHref(lang: string, slug: string, quoteHash = '') {
    const hasTab = (await ficheTabStaticParams(slug)).some(({ tab }) => tab === 'donnees');
    return hasTab ? ficheHref(lang, slug, 'donnees') + quoteHash : ficheHref(lang, slug);
}

export function ficheTabMetadata(slug: string, tab: Exclude<FicheTabId, 'ess'>, lang: 'fr' | 'en'): Metadata {
    const name = (servicesData as { slug: string; name: string }[]).find((s) => s.slug === slug)?.name.trim() ?? slug;
    const title = `${name} : ${FICHE_TAB_LABELS[tab][lang]} | Unlock My Data`;
    const description = TAB_DESCRIPTIONS[tab][lang](name);
    const url = (l: string) => `https://unlock-my-data.com${ficheHref(l, slug, tab)}`;
    return {
        title,
        description,
        alternates: { canonical: url(lang), languages: { 'fr-FR': url('fr'), 'en-US': url('en') } },
        openGraph: { title, description, url: url(lang), type: 'website' },
    };
}

/** Whether our analysis replaces the compare/ report: complete, and of a newer version. */
const supersedes = (ours: ApkLabStatic | null | undefined, reportVersion?: string) =>
    Boolean(ours?.permissions && ours.trackers && compareVersions(ours.version_name, reportVersion) > 0);

/**
 * A new app analysis, review or key quotes refresh the fiche too, without
 * touching its JSON.
 * Not source.checked_at: the pipeline stamps it on every check, even when the text is unchanged.
 */
export async function ficheLastChangeAt(slug: string): Promise<string | undefined> {
    const entreprise = await getEntrepriseData(slug);
    const review = await loadJsonFile<ReviewSidecar>(`public/data/policy-analysis/reviews/${slug}.json`);
    const keyQuotes = (publishedQuotes as Record<string, KeyQuoteEntry>)[slug];
    const policyHistory = (publishedHistory as Record<string, PolicyChange[]>)[slug];
    const appReport = entreprise && reportFor(entreprise, entreprise.playstore
        ? await loadJson<any>(() => import(`../../public/data/compare/${slug}.json`))
        : null);
    const ours = findApkLabApp({ slug, handle: entreprise?.playstore?.id })?.static;
    const appAnalysedAt = supersedes(ours, appReport?.version) ? ours?.observed_at : appReport?.report_date;
    return [entreprise?.created_at, entreprise?.updated_at, appAnalysedAt, review?.updated_at, keyQuotes?.updated_at, keyQuotes?.created_at, policyHistory?.[0]?.created_at]
        .filter((d): d is string => Boolean(d)).sort().at(-1);
}

const canonicalName = (name: string) =>
    (contributorAliases as Record<string, string>)[name?.trim()] ?? name?.trim();

type ContributionEvent = { author: string; type: "create" | "update" };

/** Everyone credited on the fiche, in order of first contribution, with what each did. */
async function ficheContributors(slug: string, review: ReviewSidecar | null): Promise<FicheContributor[]> {
    const history = (await loadJsonFile<ContributionEvent[]>(`public/data/contributions-history/${slug}.json`)) ?? [];
    const events = [
        ...history.map((e) => ({ name: canonicalName(e.author), role: e.type })),
        ...(review?.reviewers ?? []).map((r) => ({ name: canonicalName(r.name), role: "review" as const })),
    ];
    const byName = new Map<string, Set<FicheContributor["roles"][number]>>();
    for (const { name, role } of events) {
        if (!name?.trim()) continue;
        byName.set(name, (byName.get(name) ?? new Set()).add(role));
    }
    return [...byName].map(([name, roles]) => ({ name, roles: [...roles] }));
}

export async function buildFicheProps(slug: string, lang: string): Promise<FicheProps> {
    const entreprise = await getEntrepriseData(slug);

    if (!entreprise) {
        notFound();
    }

    const isFr = lang === 'fr';
    const pick = (fr?: string | null, en?: string | null) => (isFr ? fr : (en || fr)) || undefined;

    let apk: FicheApk = null;
    let perms: FichePerm[] = [];
    let trackers: FicheTracker[] = [];

    const permCatalogFile = isFr ? 'permissions_fr' : 'permissions';
    const permCatalogRaw = await loadJson<any>(() => import(`../../public/data/compare/${permCatalogFile}.json`));
    const permCatalog: Record<string, PermCatalogEntry> = permCatalogRaw?.[0]?.permissions || {};
    // Le catalogue Exodus ne décrit que 66 des 610 permissions que les fiches déclarent.
    // `permissionLabel` le consulte d'abord, retombe sur notre complément, puis sur le
    // nom technique court — jamais sur une traduction improvisée.
    const label = (full: string) => permissionLabel(full, permCatalog[full]?.label, lang);

    const report = reportFor(entreprise, entreprise.playstore
        ? await loadJson<any>(() => import(`../../public/data/compare/${slug}.json`))
        : null);
    const reportVersion: string | undefined = report ? report.version || report.version_name : undefined;
    const labDoc = findApkLabApp({ slug, handle: report?.handle ?? entreprise.playstore?.id });
    const ours = labDoc?.static;
    const useOurs = supersedes(ours, reportVersion);
    const foundTrackers = ours?.trackers && ours.version_name === reportVersion
        ? new Set(ours.trackers.map((tr) => tr.id))
        : null;

    let apkAnalysis: { permissions: string[]; trackers: { id: number; name: string | null }[] } | null = null;
    if (labDoc && ours && useOurs) {
        apk = {
            handle: labDoc.handle,
            analyzer: 'apk-lab',
            source: ACQUISITION_LABELS[ours.acquisition ?? ''] || ours.acquisition || '',
            versionAnalysed: ours.version_name,
            reportDate: ours.observed_at,
            apkHash: ours.apk_sha256,
        };
        apkAnalysis = { permissions: ours.permissions ?? [], trackers: ours.trackers ?? [] };
    } else if (report) {
        apk = {
            handle: report.handle,
            analyzer: isOwnReport({ version: reportVersion, report_date: report.report_date }, labDoc) ? 'apk-lab' : 'exodus',
            source: report.source === 'google' ? 'Google Play' : report.source,
            versionAnalysed: reportVersion,
            versionName: report.version_name,
            versionCode: report.version_code,
            reportDate: report.report_date || report.updated,
            apkHash: report.apk_hash,
        };
        apkAnalysis = {
            permissions: report.permissions || [],
            trackers: ((report.trackers || []) as number[]).map((id) => ({ id, name: null })),
        };
    }

    if (apkAnalysis) {
        // Manifests are stored as measured: Lexibook declares
        // `android.permission.HIGH_SAMPLING_RATE_SENSORS` twice, once with a trailing
        // space. Untrimmed it missed every catalogue lookup and the fiche listed the
        // same permission twice, one line readable and one line raw.
        const declaredPerms: string[] = [...new Set(
            apkAnalysis.permissions.map((x) => x.trim()).filter(Boolean)
        )];
        perms = declaredPerms.map((full: string): FichePerm => {
            const entry = permCatalog[full];
            const short = label(full);
            // Le catalogue Exodus ignore Health Connect : ses 693 entrées ne portent aucune
            // `android.permission.health.*`, donc la glycémie et l'activité sexuelle
            // arrivaient ici en permissions ordinaires. Android les déclare toutes en
            // `dangerous`, et le RGPD en fait des données sensibles (art. 9).
            const dangerous = Boolean(entry?.protection_level?.includes('dangerous'))
                || isHealthPermission(full);
            // catalog quirk: `name` sometimes duplicates the description — prefer label, else the raw id
            const desc = entry?.description && entry.description !== short ? entry.description : undefined;
            return { perm: short, full, desc: dangerous ? desc : undefined, dangerous };
        });
        // sensitive first, then alphabetical
        perms.sort((a, b) => Number(b.dangerous) - Number(a.dangerous) || a.perm.localeCompare(b.perm));

        const trackerCatalog = await loadJson<TrackerCatalogEntry[]>(() => import('../../public/data/compare/trackers.json')) || [];
        const trackerCompanies = await loadJson<TrackerCompanies>(() => import('../../public/data/compare/tracker-companies.json'));
        const trackerLinks = await loadJson<Record<string, { name: string; slug: string }[]>>(() => import('../../public/data/compare/tracker-links.json')) || {};
        // tracker-links.json porte le titre du binaire analysé, pas le nom du service :
        // l'app du Stade Rochelais y figure sous « #fievreSR ». On réétiquette depuis le
        // catalogue, et on écarte les slugs qui n'y sont plus — leur puce menait à un 404.
        const catalogNames = new Map(
            (servicesData as { slug: string; name: string }[]).map(s => [s.slug, s.name.trim()])
        );
        trackers = apkAnalysis.trackers.map(({ id, name }): FicheTracker => {
            const info = trackerCatalog.find(tc => tc.id === id);
            const apps = (trackerLinks[String(id)] || [])
                .filter(a => a.slug !== slug && a.name !== entreprise.name && catalogNames.has(a.slug))
                .map(a => ({ slug: a.slug, name: catalogNames.get(a.slug) as string }));
            const company = trackerCompanies?.companies[trackerCompanies.trackers[String(id)]];
            // A country is published only with the official page that states it.
            const place = company?.source && company.country ? countryCoordinates[company.country] : undefined;
            return {
                id,
                name: info?.name || name || `#${id}`,
                country: place ? (isFr ? place.name : place.nameEn) : undefined,
                countryEu: place?.isEU,
                apps,
                unconfirmed: foundTrackers ? !foundTrackers.has(id) : undefined,
            };
        });
        // most shared first
        trackers.sort((a: FicheTracker, b: FicheTracker) => b.apps.length - a.apps.length);
    }

    /* ---- Static analysis (private APK repository, dropped on the deploy server) ----
       Absent from most fiches, and from every CI build: `findApkLabApp` returns null and
       the section is simply not rendered. Deltas are reversed here -- the fiche reads
       downwards from what changed last -- where the private dataset stores them
       oldest-first, in the order the collection saw them. */
    const apkLab: FicheApkLab = labDoc ? {
        measures: labDoc.static ? {
            versionName: labDoc.static.version_name,
            observedAt: labDoc.static.observed_at,
            totalBytes: labDoc.static.total_bytes,
            dexBytes: labDoc.static.dex_bytes,
            nativeBytes: labDoc.static.native_bytes,
            resBytes: labDoc.static.res_bytes,
            assetsBytes: labDoc.static.assets_bytes,
            methodCount: labDoc.static.dex_method_count,
            minSdk: labDoc.static.min_sdk,
            abis: labDoc.static.native_abis,
            sizeScope: labDoc.static.size_scope,
        } : null,
        // La série des poids arrive déjà ordonnée par version et dédoublonnée ; le seul
        // travail ici est le renommage. Absente des documents publiés avant le
        // 2026-09-15, d'où le repli sur une liste vide plutôt qu'un `undefined` que
        // chaque lecteur devrait tester.
        sizeHistory: (labDoc.size_history ?? []).map((p) => ({
            version: p.version_name,
            observedAt: p.observed_at,
            total: p.total_bytes,
            dex: p.dex_bytes,
            native: p.native_bytes,
            res: p.res_bytes,
            assets: p.assets_bytes,
            abiCount: p.abi_count,
            variantChange: p.variant_change,
        })),
        // `publish` refuse déjà un delta vide, un écart nul et une série qui recule. Le
        // filtre ici est une seconde barrière, pas la première : une carte sans ligne
        // afficherait « de la X à la X » et rien dessous, et c'est le genre de trou qui
        // se voit en production avant de se voir en test.
        changes: [...labDoc.deltas].reverse().map((d) => ({
            fromVersion: d.from_version,
            toVersion: d.to_version,
            // Deduplicated after labelling: permissionLabels.ts gives several ids the same
            // label on purpose, and two identical lines tell the reader nothing.
            permsAdded: [...new Set((d.permissions?.added ?? []).map(label))],
            permsRemoved: [...new Set((d.permissions?.removed ?? []).map(label))],
            // A tracker with no name in the catalogue falls back to its id: dropping the
            // line would hide a real change, and printing "null" would be worse.
            trackersAdded: [...new Set((d.trackers?.added ?? []).map((x) => x.name || `#${x.id}`))],
            trackersRemoved: [...new Set((d.trackers?.removed ?? []).map((x) => x.name || `#${x.id}`))],
            sizeDelta: typeof d.size?.total_bytes_delta === 'number' ? d.size.total_bytes_delta : undefined,
            from: d.window?.from,
            to: d.window?.to,
        })).filter((c) => c.permsAdded.length || c.permsRemoved.length
            || c.trackersAdded.length || c.trackersRemoved.length || c.sizeDelta !== undefined),
        hosts: labDoc.endpoints.hosts.map((h) => ({ host: h.host, appCount: h.app_count })),
        hostsExcluded: labDoc.endpoints.excluded_count,
    } : null;

    /* ---- Breaches: Have I Been Pwned, Bonjour la Fuite, contributor reports ---- */
    const { byProvider: affected, byGroup } = await loadLinkedServices();
    const group = entreprise.group ?? '';
    const groupPage = byGroup[group]?.length > 1 && byGroup[group].some((s) => s.slug === slug) ? byGroup[group] : undefined;
    const breaches = mergeBreaches(entreprise.name, lang, await getBreachData(slug),
        entreprise.data_breaches, entreprise.leaks, stripHtml,
        (key) => breachProvider(key, slug, providers, affected));

    const vulnerabilities: FicheVulnerability[] = (entreprise.vulnerabilities || []).map((v: any) => ({
        date: v.date,
        title: pickLang(v, "title", lang) || '',
        description: pickLang(v, "description", lang) || '',
        mitigation: pickLang(v, "mitigation", lang),
        risk: pickLang(v, "risk", lang),
        link: v.media_link || undefined,
        reporter: v.reporter || undefined,
    })).sort((a: FicheVulnerability, b: FicheVulnerability) => (a.date < b.date ? 1 : -1));

    /* ---- Terms changes (Open Terms Archive) ---- */
    const memosRaw = await getTermsArchiveData(slug);
    const memos: FicheMemo[] = memosRaw.map((m: any): FicheMemo => ({
        date: parseStringList(m.dates)[0] || '',
        type: parseStringList(m.terms_types)[0] || '',
        title: pick(m.title_fr, m.title) || m.title,
        desc: pick(m.description_fr, m.description) || '',
        url: m.url,
    })).sort((a, b) => (a.date < b.date ? 1 : -1));

    /* ---- European GDPR fines (enforcementtracker.com, CMS) ---- */
    const enforcementFines = await getEnforcementFines(slug);

    /* ---- Editorial record ---- */

    const destinationCodes = (entreprise.transfer_destination_countries ?? []).map(toTransferCode);
    // "Other countries not listed" is a caveat on the list, shown as a note rather than a chip.
    const destinationsPartial = destinationCodes.includes('other');
    const destinations = destinationCodes
        .filter(code => code !== 'other')
        .map(code => ({ name: transferCountryName(code, lang), eu: EU_DESTINATIONS.has(code) }));

    const alternatives = (entreprise.alternatives || [])
        .map((altSlug: string) => {
            const svc = (servicesData as any[]).find(s => s.slug === altSlug);
            if (!svc) return { name: altLabel(altSlug), slug: altSlug, inCatalog: false };
            return {
                name: svc.name,
                slug: altSlug,
                inCatalog: true,
                logo: svc.logo,
                countryCode: svc.country_code,
                why: svc.better_alternative_explanation_fr || undefined,
                whyEn: svc.better_alternative_explanation_en || undefined,
            };
        });

    const comparisonSlugs = findSimilarServices(slug, 2);
    const compareServicesParam = [slug, ...comparisonSlugs].join(',');

    /* ---- Privacy-policy IA analysis (policy-analysis/<slug>.json) ---- */
    const analysis = await loadJson<FicheAnalysis>(() => import(`../../public/data/policy-analysis/${slug}.json`));

    /* ---- Human review sidecar (policy-analysis/reviews/<slug>.json) ---- */
    const review = await loadJsonFile<ReviewSidecar>(`public/data/policy-analysis/reviews/${slug}.json`);

    const keyQuotes = (publishedQuotes as Record<string, KeyQuoteEntry>)[slug] ?? null;
    const policyHistory = (publishedHistory as Record<string, PolicyChange[]>)[slug] ?? [];

    const hasDeleteOption = contactsFor(entreprise, 'delete').length > 0;
    const documents: FicheDocument[] = ([
        ['export', entreprise.example_data_export],
        ['form', entreprise.example_form_export],
        ['exchange', entreprise.message_exchange],
    ] as const).flatMap(([kind, items]) => (items || []).map((d: any): FicheDocument => ({
        kind,
        url: d.url,
        description: pickLang(d, "description", lang) || d.url,
        type: d.type,
        date: d.date || undefined,
    })));
    // "Aucun" says nothing, and "Carte d'identité" repeats the ID card row right above.
    const requiredDocuments = ['', 'Aucun', "Carte d'identité"].includes(entreprise.details_required_documents_fr ?? '')
        ? undefined
        : pickLang(entreprise, "details_required_documents", lang);

    return {
        lang,
        slug,
        name: entreprise.name,
        logo: entreprise.logo,
        countryCode: entreprise.country_code,
        countryName: localizedCountry(lang, entreprise.country_code),
        groupName: groupNameOf(entreprise.group),
        groupPage: groupPage && { href: groupHref(lang, group), count: groupPage.length },
        createdAt: entreprise.created_at,
        createdBy: entreprise.created_by,
        updatedAt: entreprise.updated_at,
        lastChangeAt: await ficheLastChangeAt(slug),
        updatedBy: entreprise.updated_by,
        contributors: await ficheContributors(slug, review),
        easy: toEasyAccess(entreprise.easy_access_data),
        needIdCard: entreprise.need_id_card,
        viaForm: entreprise.data_access_via_form,
        viaEmail: entreprise.data_access_via_email,
        viaPostal: entreprise.data_access_via_postal,
        urlExport: pickLang(entreprise, "url_export", lang),
        addressExport: entreprise.address_export,
        contacts: entreprise.contacts,
        responseDelay: pickLang(entreprise, "response_delay", lang),
        responseFormat: pickLang(entreprise, "response_format", lang),
        requiredDocuments,
        accessProcedure: pickLang(entreprise, "data_access_type", lang),
        documents,
        outsideEU: isTruthyFlag(entreprise.outside_eu_storage),
        destinations,
        destinationsPartial,
        quote: pickLang(entreprise, "privacy_policy_quote", lang),
        notes: NOTES_SLUGS.has(slug) ? pickLang(entreprise, "comments", lang) : undefined,
        sanctioned: entreprise.sanctioned_by_cnil,
        sanctionDetails: pickLang(entreprise, "sanction_details", lang),
        enforcementFines,
        hasDeleteOption,
        trackers,
        perms,
        breaches,
        servicesHitThrough: servicesHitThrough(slug, providers, affected),
        vulnerabilities,
        memos,
        apk,
        apkLab,
        alternatives,
        betterAlternative: isTruthyFlag(entreprise.better_alternative),
        betterAlternativeWhy: pickLang(entreprise, "better_alternative_explanation", lang),
        compareServicesParam,
        analysis,
        keyQuotes,
        policyHistory,
    };
}
