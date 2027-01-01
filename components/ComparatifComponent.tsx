"use client";

import allServices from '../public/data/services.json';
import { useState, useEffect, useMemo, useCallback } from "react";
import Image from "next/image";
import Link from "next/link";
import {
    BarChart3, Check, X, Info, Building2, Radar, Globe2,
    ShieldAlert, Compass, ArrowRight, Scale, Trash2
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import Select, { StylesConfig } from "react-select";
import { useLanguage } from "@/context/LanguageContext";
import Translator from "@/components/tools/t";
import dict from "@/i18n/Comparatif.json";
import { SERVICE_CATEGORIES } from '../constants/protectData';
import { ComparatifComponentProps, Service } from "./comparatif/types";
import { toVerdictInput, trackersGood, BreachKind, VerdictInput } from "./comparatif/verdict";
import enforcementIndex from "../public/data/enforcement/index-by-slug.json";
import ProtectActionDrawer from "./protect-my-data/ProtectActionDrawer";
import { localizedCountry } from "@/lib/geo/serviceGeo";
import { groupNameOf } from "@/lib/groups";
import { ficheHref } from "@/components/company/ficheTabs";
import { altLabel } from "@/components/company/manual-components/altLabels";
import { toTransferCode, transferCountryName } from "@/lib/map/country-coordinates";
import { EU_COUNTRIES } from "@/constants/euCountries";
import AlternativeFeedback from "./comparatif/AlternativeFeedback";
import type { Service as PdService } from "@/constants/protectData";

// Slug -> canonical category
const SLUG_TO_CATEGORY: Record<string, string> = {};
for (const [category, slugs] of Object.entries(SERVICE_CATEGORIES)) {
    slugs.forEach(slug => { SLUG_TO_CATEGORY[slug] = category; });
}

type PickerOption = { value: string; label: string };
type PickerGroup = { label: string; options: PickerOption[] };

const PICKER_STYLES: StylesConfig<PickerOption, false, PickerGroup> = {
    control: base => ({ ...base, minHeight: 44, borderColor: "var(--slate-300)", borderRadius: "var(--umd-radius-md)", boxShadow: "none" }),
    menu: base => ({ ...base, zIndex: 20 }),
    groupHeading: base => ({ ...base, color: "var(--fg2)" }),
};

// Display labels per category (picker optgroups + criteria row)
const CATEGORY_LABELS: Record<string, { fr: string; en: string }> = {
    messaging: { fr: "Messagerie", en: "Messaging" },
    social: { fr: "Réseaux sociaux", en: "Social networks" },
    streaming: { fr: "Streaming", en: "Streaming" },
    cloud: { fr: "Cloud", en: "Cloud" },
    email: { fr: "Email", en: "Email" },
    gps: { fr: "GPS / Cartes", en: "GPS / Maps" },
    search: { fr: "Recherche", en: "Search" },
    browser: { fr: "Navigateur", en: "Browser" },
    shopping: { fr: "E-commerce", en: "Shopping" },
    meeting: { fr: "Visioconférence", en: "Meetings" },
    ai: { fr: "IA", en: "AI" },
    travel: { fr: "Voyage", en: "Travel" },
    health: { fr: "Santé", en: "Health" },
    education: { fr: "Éducation", en: "Education" },
    gaming: { fr: "Jeux vidéo", en: "Gaming" },
    food: { fr: "Alimentation", en: "Food" },
    dating: { fr: "Rencontre", en: "Dating" },
    media: { fr: "Médias & TV", en: "Media & TV" },
    work: { fr: "Travail & outils", en: "Work & tools" },
    transport: { fr: "Transport & livraison", en: "Transport & delivery" },
    sport: { fr: "Sport & bien-être", en: "Sport & fitness" },
    finance: { fr: "Banque, paiement & assurance", en: "Banking, payments & insurance" },
    telecom: { fr: "Opérateurs télécom", en: "Telecom operators" },
    public: { fr: "Services publics", en: "Public services" },
    victims: { fr: "Aide aux victimes & sécurité", en: "Victim support & safety" },
    kids: { fr: "Jouets & enfants", en: "Toys & kids" },
    other: { fr: "Autres", en: "Other" },
};

// Curated "best by domain": A = mainstream service, B = sovereign alternative.
// Every slug verified present in services.json.
const DOMAIN_COMPARISONS: { key: string; icon: string; a: string; b: string }[] = [
    { key: "messaging", icon: "💬", a: "whatsapp", b: "signal" },
    { key: "social", icon: "📱", a: "instagram", b: "mastodon" },
    { key: "gps", icon: "🗺️", a: "google-maps", b: "osmand" },
    { key: "cloud", icon: "☁️", a: "google-drive", b: "proton-drive" },
    { key: "ai", icon: "🤖", a: "chatgpt", b: "mistral" },
    { key: "shopping", icon: "🛒", a: "amazon", b: "leboncoin" },
];

// Manual record shape (only the fields we read)
interface ManualData {
    group?: string;
    outside_eu_storage?: boolean;
    sanctioned_by_cnil?: boolean;
    migrations?: { name: string; link_fr?: string; link_en?: string }[];
    transfer_destination_countries?: string[];
}
// Compare record shape (exodus permissions/trackers)
interface CompareData {
    trackers?: number[];
}

// Derived model per service, used by every criterion row.
interface ServiceModel extends VerdictInput {
    svc: Service;
    slug: string;
    category: string;
    groupName: string | null;
    migration: { name: string } | null;
    destinations: string[] | null;
}

const EU_DESTINATIONS = new Set([...EU_COUNTRIES, "eu", "eea"]);

function trackerLevel(n: number | null, locale: string) {
    if (n == null) return { t: locale === 'fr' ? "Non mesuré" : "Not measured", g: null as boolean | null };
    if (n === 0) return { t: locale === 'fr' ? "Aucun traceur" : "No tracker", g: true };
    return { t: `${n} ${locale === 'fr' ? "traceur" : "tracker"}${n > 1 ? "s" : ""}`, g: trackersGood(n) };
}

// --- Presentational pieces (ported from design Compare.jsx) ---

function CmpHead({ m, locale, onDelete }: { m: ServiceModel; locale: string; onDelete: () => void }) {
    const { svc } = m;
    const fr = locale === "fr";
    return (
        <div className="umd-card" style={{ padding: "20px 14px", textAlign: "center", border: "1px solid var(--slate-200)", minWidth: 0 }}>
            <span style={{ width: 56, height: 56, borderRadius: 12, background: "#fff", border: "1px solid var(--slate-200)", display: "inline-flex", alignItems: "center", justifyContent: "center", marginBottom: 10, overflow: "hidden" }}>
                <Image src={svc.logo} alt={svc.name} width={40} height={40} className="object-contain" />
            </span>
            <h3 className="umd-heading-3" style={{ fontSize: 19, overflowWrap: "anywhere" }}>{svc.name}</h3>
            <p style={{ fontSize: 13, margin: "2px 0 0", color: "var(--fg2)" }}>
                {/* nowrap per part: a narrow card broke "États-Unis" at its hyphen. */}
                <span className="whitespace-nowrap">{CATEGORY_LABELS[m.category]?.[fr ? "fr" : "en"] ?? m.category}</span> · <span className="whitespace-nowrap">{localizedCountry(locale, svc.country_code, "—")}</span>
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 6, marginTop: 10 }}>
                <Link href={ficheHref(locale, m.slug)} prefetch={false} className="umd-btn umd-btn-ghost umd-btn-sm">
                    {fr ? "Voir la fiche" : "See the fiche"}<ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                {/* Phone: the card is too narrow for the full label, which wrapped onto 3 lines. */}
                <button type="button" className="umd-btn umd-btn-ghost umd-btn-sm whitespace-nowrap" onClick={onDelete}
                    aria-label={fr ? "Supprimer mes données" : "Delete my data"}>
                    <Trash2 className="h-4 w-4" aria-hidden="true" /><span>{fr ? "Supprimer" : "Delete"}<span className="hidden sm:inline">{fr ? " mes données" : " my data"}</span></span>
                </button>
            </div>
        </div>
    );
}

// g: true=favorable, false=unfavorable, null=neutral
function CmpRow({ label, a, b, detailed, note, detail }: {
    label: string;
    a: { v: string; g?: boolean | null };
    b: { v: string; g?: boolean | null };
    detailed?: boolean;
    note?: string | null;
    detail?: { a: React.ReactNode; b: React.ReactNode };
}) {
    const winA = a.g === true && b.g !== true;
    const winB = b.g === true && a.g !== true;
    const cell = (val: string, g: boolean | null | undefined, isWin: boolean) => (
        <div style={{ flex: 1, textAlign: "center", display: "flex", alignItems: "center", justifyContent: "center", gap: 6, padding: detailed ? "2px 8px" : 0 }}>
            {g != null && (g
                ? <Check style={{ width: 16, height: 16, color: "var(--green-600)" }} aria-hidden="true" />
                : <X style={{ width: 16, height: 16, color: "var(--red-500)" }} aria-hidden="true" />)}
            <span style={{ fontWeight: isWin ? 700 : 600, fontSize: 14.5, color: g == null ? "var(--fg1)" : g ? "var(--green-700)" : "var(--red-600)" }}>{val}</span>
        </div>
    );
    return (
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", padding: "13px 0", borderBottom: "1px solid var(--slate-100)" }}>
            <div style={{ flex: 1, display: "flex", justifyContent: "center" }}>
                <div style={{ background: detailed && winA ? "var(--green-50)" : "transparent", borderRadius: "var(--umd-radius-pill)", display: "inline-flex" }}>{cell(a.v, a.g, winA)}</div>
            </div>
            {/* Below sm the label takes its own line: a fixed 184px column left ~50px per value on a phone. */}
            <div className="w-full sm:w-[184px] shrink-0 order-first sm:order-none mb-1.5 sm:mb-0" style={{ textAlign: "center", fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: ".05em", color: "var(--fg3)" }}>{label}</div>
            <div style={{ flex: 1, display: "flex", justifyContent: "center" }}>
                <div style={{ background: detailed && winB ? "var(--green-50)" : "transparent", borderRadius: "var(--umd-radius-pill)", display: "inline-flex" }}>{cell(b.v, b.g, winB)}</div>
            </div>
            {detail && (
                <div className="w-full flex gap-4 sm:gap-0" style={{ marginTop: 8 }}>
                    <div style={{ flex: 1, minWidth: 0 }}>{detail.a}</div>
                    <div className="hidden sm:block sm:w-[184px] shrink-0" />
                    <div style={{ flex: 1, minWidth: 0 }}>{detail.b}</div>
                </div>
            )}
            {note && <p className="w-full" style={{ margin: "8px 0 0", textAlign: "center", fontSize: 12.5, lineHeight: 1.45, color: "var(--fg2)" }}>{note}</p>}
        </div>
    );
}

type DetailItem = { label: string; href?: string; tone?: string };

function DetailList({ items }: { items: DetailItem[] }) {
    return (
        <ul style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 6, listStyle: "none", margin: 0, padding: 0 }}>
            {items.map(it => (
                <li key={it.label} className={`umd-chip ${it.tone ?? ""}`} style={{ fontSize: 12.5, maxWidth: "100%", overflowWrap: "anywhere" }}>
                    {it.href ? <Link href={it.href} prefetch={false}>{it.label}</Link> : it.label}
                </li>
            ))}
        </ul>
    );
}

function DetailText({ children }: { children: React.ReactNode }) {
    return <div style={{ margin: 0, textAlign: "center", fontSize: 12.5, lineHeight: 1.45, color: "var(--fg2)", overflowWrap: "anywhere" }}>{children}</div>;
}

function CmpSection({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
    return (
        <div className="umd-card" style={{ padding: "8px 22px 4px", marginBottom: 14 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 9, padding: "14px 0 8px", borderBottom: "2px solid var(--slate-100)" }}>
                <span style={{ width: 28, height: 28, borderRadius: "var(--umd-radius-sm)", background: "var(--indigo-50)", color: "var(--indigo-700)", display: "flex", alignItems: "center", justifyContent: "center" }}>{icon}</span>
                <h3 style={{ fontSize: 14.5, fontWeight: 700 }}>{title}</h3>
            </div>
            {children}
        </div>
    );
}

export default function ComparatifComponent({ locale }: ComparatifComponentProps) {
    const t = new Translator(dict as any, locale);
    const isFr = locale === 'fr';
    const services = allServices as unknown as Service[];
    const byId = useMemo(() => {
        const map: Record<string, Service> = {};
        services.forEach(s => { map[s.slug] = s; });
        return map;
    }, [services]);

    const [aId, setAId] = useState<string>(DOMAIN_COMPARISONS[0].a);
    const [bId, setBId] = useState<string>(DOMAIN_COMPARISONS[0].b);
    const [deleting, setDeleting] = useState<ServiceModel | null>(null);
    const [manualCache, setManualCache] = useState<Record<string, ManualData>>({});
    const [compareCache, setCompareCache] = useState<Record<string, CompareData>>({});
    const [trackerNames, setTrackerNames] = useState<Record<number, string>>({});

    const { setLang } = useLanguage();
    useEffect(() => { setLang(locale as 'fr' | 'en'); }, [locale, setLang]);

    // Deep-link: ?services=a,b — read from the URL directly rather than via
    // useSearchParams(), which would force this whole page behind a Suspense
    // boundary and stop it from being prerendered by the static export.
    useEffect(() => {
        const param = new URLSearchParams(window.location.search).get('services');
        if (!param) return;
        const slugs = param.split(',').map(s => s.trim()).filter(Boolean).filter(s => byId[s]);
        if (slugs[0]) setAId(slugs[0]);
        if (slugs[1]) setBId(slugs[1]);
    }, [byId]);

    // Load manual + compare data for the two selected services
    useEffect(() => {
        const slugs = Array.from(new Set([aId, bId])).filter(Boolean);
        let alive = true;
        (async () => {
            const manualNext: Record<string, ManualData> = {};
            const compareNext: Record<string, CompareData> = {};
            await Promise.all(slugs.map(async slug => {
                const [manualMod, compareMod] = await Promise.all([
                    import(`../public/data/manual/${slug}.json`).catch(() => null),
                    import(`../public/data/compare/${slug}.json`).catch(() => null),
                ]);
                if (manualMod) manualNext[slug] = (manualMod.default || manualMod) as ManualData;
                if (compareMod) compareNext[slug] = (compareMod.default || compareMod) as CompareData;
            }));
            if (alive) { setManualCache(manualNext); setCompareCache(compareNext); }
        })();
        return () => { alive = false; };
    }, [aId, bId]);

    useEffect(() => {
        import("../public/data/compare/trackers.json").then(mod => {
            const map: Record<number, string> = {};
            (mod.default as { id: number; name: string }[]).forEach(t => { map[t.id] = t.name; });
            setTrackerNames(map);
        }).catch(() => {});
    }, []);

    const buildModel = useCallback((slug: string): ServiceModel | null => {
        const svc = byId[slug];
        if (!svc) return null;
        const manual = manualCache[slug];
        const category = SLUG_TO_CATEGORY[slug] || 'other';
        const groupName = groupNameOf(manual?.group);
        const verdict = toVerdictInput({
            name: svc.name,
            countryCode: svc.country_code,
            lastBreach: svc.last_update_breach,
            groupName,
            outsideEuStorage: manual?.outside_eu_storage,
            sanctionedByCnil: manual?.sanctioned_by_cnil,
            trackers: compareCache[slug]?.trackers,
            fines: (enforcementIndex as Record<string, { matched_on: string; country: string | null }[]>)[slug],
        });
        const migration = manual?.migrations?.[0] || null;
        const destinations = manual?.transfer_destination_countries?.map(toTransferCode) ?? null;
        return { svc, slug, category, ...verdict, groupName: groupName ?? null, migration, destinations };
    }, [byId, manualCache, compareCache]);

    const a = buildModel(aId);
    const b = buildModel(bId);

    const pickerGroups = useMemo(() => {
        const lang = isFr ? "fr" : "en";
        const map: Record<string, PickerOption[]> = {};
        services.forEach(s => {
            const cat = SLUG_TO_CATEGORY[s.slug] || 'other';
            (map[cat] = map[cat] || []).push({ value: s.slug, label: s.name });
        });
        const catName = (cat: string) => CATEGORY_LABELS[cat]?.[lang] ?? cat;
        return Object.keys(map)
            .sort((x, y) => Number(x === "other") - Number(y === "other") || catName(x).localeCompare(catName(y)))
            .map(cat => ({ label: catName(cat), options: map[cat].sort((x, y) => x.label.localeCompare(y.label)) }));
    }, [services, isFr]);

    const loadDomain = useCallback((d: { a: string; b: string }) => {
        setAId(d.a);
        setBId(d.b);
    }, []);

    if (!a || !b) {
        return <div className="mx-auto max-w-3xl px-4 py-10 text-center text-umd-slate-500">…</div>;
    }

    const detailed = true;
    const sameType = a.category === b.category;
    const tlA = trackerLevel(a.trackers, locale);
    const tlB = trackerLevel(b.trackers, locale);
    const catLabel = (m: ServiceModel) => isFr ? (CATEGORY_LABELS[m.category]?.fr ?? m.category) : (CATEGORY_LABELS[m.category]?.en ?? m.category);

    const yesNo = (v: boolean) => v ? (isFr ? "Oui" : "Yes") : (isFr ? "Non" : "No");
    const names = (ms: ServiceModel[]) => ms.map(m => m.svc.name).join(isFr ? " et " : " and ");
    const giantLabel = (m: ServiceModel) => m.bigTech ? (m.groupName || m.svc.name) : (isFr ? "Indépendant" : "Independent");
    const BREACH_LABELS: Record<BreachKind, { fr: string; en: string }> = {
        breach: { fr: "Fuite", en: "Breach" },
        cnil: { fr: "Sanction CNIL", en: "CNIL fine" },
        eu: { fr: "Amende UE", en: "EU fine" },
    };
    const breachLabel = (kinds: BreachKind[]) => kinds.length
        ? kinds.map(k => BREACH_LABELS[k][isFr ? "fr" : "en"]).join(" · ")
        : (isFr ? "Aucune connue" : "None known");

    const guessedEu = [a, b].filter(m => m.euFromCountry);
    const fromFicheNo = [a, b].filter(m => !m.euFromCountry && !m.euStorage);
    const euNote = [
        fromFicheNo.length ? (isFr ? `${names(fromFicheNo)} : la fiche indique un stockage ou des transferts de données hors de l'UE.` : `${names(fromFicheNo)}: the fiche reports data stored in or transferred outside the EU.`) : "",
        guessedEu.length ? (isFr ? `${names(guessedEu)} : la fiche ne dit pas où sont stockées les données, la réponse est déduite du pays du siège.` : `${names(guessedEu)}: the fiche does not say where data is stored, the answer is inferred from the head-office country.`) : "",
    ].filter(Boolean).join(" ") || null;
        const trackersDetail = (m: ServiceModel) => {
        const ids = compareCache[m.slug]?.trackers;
        if (!ids) return <DetailText>{isFr ? "Aucune application Android analysée." : "No Android app analysed."}</DetailText>;
        return ids.length ? <DetailList items={ids.map(id => ({ label: trackerNames[id] ?? `#${id}` }))} /> : null;
    };

    const toItem = (slug: string) => byId[slug]
        ? { label: byId[slug].name, href: ficheHref(locale, slug) }
        : { label: altLabel(slug) };

    const proposeOptions = pickerGroups.flatMap(g => g.options);
    const alternativesOf = (m: ServiceModel): { v: string; g?: boolean; detail: React.ReactNode } => {
        const items = m.svc.alternatives?.length
            ? m.svc.alternatives.map(slug => ({ key: slug, ...toItem(slug) }))
            : m.migration ? [{ key: m.migration.name, label: m.migration.name }] : [];
        const explanation = isFr ? m.svc.better_alternative_explanation_fr : (m.svc.better_alternative_explanation_en || m.svc.better_alternative_explanation_fr);
        const [v, g, why] = items.length
            ? [`${items.length} ${isFr ? "proposée" : "suggested"}${isFr && items.length > 1 ? "s" : ""}`, undefined, null]
            : m.svc.better_alternative
                // Fiche explanations are Markdown with escaped newlines and source links.
                ? [isFr ? "C'est une alternative" : "It is an alternative", true, explanation ? <ReactMarkdown>{explanation.replace(/\\n/g, "\n")}</ReactMarkdown> : null]
                : m.euStorage && !m.bigTech
                    ? [isFr ? "Déjà recommandable" : "Already fine", true, isFr ? "Hébergé dans l'UE et indépendant des géants du numérique." : "Hosted in the EU and independent from tech giants."]
                    : [isFr ? "Aucune proposée pour l'instant" : "None suggested yet", undefined, null];
        return {
            v, g,
            detail: <>
                {why && <DetailText>{why}</DetailText>}
                <AlternativeFeedback slug={m.slug} items={items} options={proposeOptions} lang={locale} />
            </>,
        };
    };
    const altA = alternativesOf(a);
    const altB = alternativesOf(b);

    const destinationsDetail = (m: ServiceModel) => {
        if (!m.destinations?.length) return <DetailText>{isFr ? "La politique ne dit pas où partent les données." : "The policy does not say where data goes."}</DetailText>;
        const listed = m.destinations.filter(c => c !== "other");
        return <>
            <DetailList items={listed.map(c => ({ label: transferCountryName(c, locale), tone: EU_DESTINATIONS.has(c) ? "umd-chip-safe" : "umd-chip-warn" }))} />
            {listed.length < m.destinations.length && <DetailText>{isFr ? "et d'autres pays non listés" : "and other countries not listed"}</DetailText>}
        </>;
    };
    const outsideEu = (m: ServiceModel) => m.destinations?.filter(c => c !== "other" && !EU_DESTINATIONS.has(c)).length ?? null;
    const destinationsValue = (m: ServiceModel) => {
        const n = outsideEu(m);
        if (n == null) return { v: isFr ? "Non précisé" : "Not stated" };
        return n === 0
            ? { v: isFr ? "UE uniquement" : "EU only", g: true }
            : { v: isFr ? `${n} pays hors UE` : `${n} outside the EU`, g: false };
    };

    const rows = {
        type: <CmpRow label={isFr ? "Type de service" : "Service type"} a={{ v: catLabel(a) }} b={{ v: catLabel(b) }} detailed={detailed} />,
        country: <CmpRow label={isFr ? "Localisation" : "Location"} a={{ v: localizedCountry(locale, a.svc.country_code, "—") }} b={{ v: localizedCountry(locale, b.svc.country_code, "—") }} detailed={detailed} />,
        eu: <CmpRow label={isFr ? "Hébergement UE / EEE" : "EU / EEA hosting"} a={{ v: yesNo(a.euStorage), g: a.euStorage }} b={{ v: yesNo(b.euStorage), g: b.euStorage }} detailed={detailed} note={euNote} />,
        gafam: <CmpRow label={isFr ? "Indépendant d'un géant tech" : "Independent from a tech giant"} a={{ v: giantLabel(a), g: !a.bigTech }} b={{ v: giantLabel(b), g: !b.bigTech }} detailed={detailed}
            note={a.bigTech || b.bigTech ? (isFr ? "Appartient à un géant du numérique américain ou chinois (Alphabet, Meta, Amazon, Microsoft, Apple, ByteDance, Alibaba, Tencent…)." : "Owned by a US or Chinese tech giant (Alphabet, Meta, Amazon, Microsoft, Apple, ByteDance, Alibaba, Tencent…).") : null} />,
        destinations: <CmpRow label={isFr ? "Pays où partent les données" : "Where data goes"} a={destinationsValue(a)} b={destinationsValue(b)} detailed={detailed}
            detail={{ a: destinationsDetail(a), b: destinationsDetail(b) }}
            note={isFr ? "D'après la politique de confidentialité. Vert : pays de l'UE ou jugé équivalent · orange : hors UE." : "From the privacy policy. Green: EU or equivalent country · orange: outside the EU."} />,
        trackers: <CmpRow label={isFr ? "Traceurs détectés" : "Trackers detected"} a={{ v: tlA.t, g: tlA.g }} b={{ v: tlB.t, g: tlB.g }} detailed={detailed} detail={{ a: trackersDetail(a), b: trackersDetail(b) }} />,
        breach: <CmpRow label={isFr ? "Sanction / fuite connue" : "Known sanction / breach"} a={{ v: breachLabel(a.breachKinds), g: !a.breach }} b={{ v: breachLabel(b.breachKinds), g: !b.breach }} detailed={detailed}
            note={a.breach || b.breach ? (isFr ? "Sanctions de la CNIL ou d'une autre autorité européenne visant le service lui-même (pas sa maison mère), et fuites de données signalées." : "Fines from the CNIL or another European authority against the service itself (not its parent), and reported data breaches.") : null} />,
        alt: <CmpRow label={isFr ? "Alternatives" : "Alternatives"} a={{ v: altA.v, g: altA.g }} b={{ v: altB.v, g: altB.g }} detailed={detailed} detail={{ a: altA.detail, b: altB.detail }}
            note={isFr ? "Votre avis compte : dites si une alternative est pertinente, ou proposez-en une. Un bénévole relit avant tout ajout." : "Your opinion counts: say whether an alternative fits, or suggest one. A volunteer reviews before anything is added."} />,
    };

    return (
        <div className="mx-auto max-w-[920px] px-6 pb-20 pt-10">
            <div className="text-center">
                <span className="umd-pill umd-pill-indigo mb-4">
                    <BarChart3 aria-hidden="true" />{isFr ? "Comparer" : "Compare"}
                </span>
                <h1 className="umd-heading-1 mb-2">{isFr ? "Comparer les services" : "Compare services"}</h1>
                <p className="umd-lead-text mx-auto mb-6 max-w-2xl">
                    {isFr
                        ? "Ne choisissez plus au hasard. Confrontez deux services équivalents, critère par critère."
                        : "Stop choosing at random. Compare two equivalent services, criterion by criterion."}
                </p>
            </div>

            {/* Best by domain — simple tag shortcuts */}
            <div className="mb-6 sm:mb-10">
                <span style={{ display: "block", fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: ".08em", color: "var(--indigo-600)", marginBottom: 8 }}>
                    {isFr ? "Raccourcis · quitter un géant" : "Shortcuts · leave a giant"}
                </span>
                {/* Phone: one sideways row, so the shortcuts don't fill the first screen before the pickers. */}
                <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible">
                    {DOMAIN_COMPARISONS.map(d => {
                        const sa = byId[d.a], sb = byId[d.b];
                        if (!sa || !sb) return null;
                        const active = aId === d.a && bId === d.b;
                        return (
                            <button
                                key={d.key}
                                onClick={() => loadDomain(d)}
                                aria-pressed={active}
                                className="umd-chip shrink-0 whitespace-nowrap"
                                style={{
                                    cursor: "pointer",
                                    border: active ? "1px solid var(--indigo-500)" : "1px solid var(--slate-200)",
                                    background: active ? "var(--indigo-50)" : "#fff",
                                    color: active ? "var(--indigo-700)" : "var(--fg2)",
                                    fontWeight: 600,
                                }}
                            >
                                <span aria-hidden="true">{d.icon}</span>
                                <span>{sa.name}</span>
                                <ArrowRight style={{ width: 13, height: 13, color: active ? "var(--indigo-600)" : "var(--fg3)" }} aria-hidden="true" />
                                <span style={{ fontWeight: 700, color: active ? "var(--indigo-700)" : "var(--green-700)" }}>{sb.name}</span>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Pickers */}
            <div style={{ display: "flex", gap: 16, marginBottom: 14, flexWrap: "wrap" }}>
                {[{ label: isFr ? "Service A" : "Service A", value: aId, set: setAId, exclude: bId },
                { label: isFr ? "Service B" : "Service B", value: bId, set: setBId, exclude: aId }].map((p, i) => (
                    <div key={i} style={{ flex: 1, minWidth: 200 }}>
                        <label style={{ display: "block", fontSize: 12.5, fontWeight: 600, color: "var(--fg2)", marginBottom: 6 }}>{p.label}</label>
                        <Select<PickerOption, false, PickerGroup>
                            instanceId={`compare-picker-${i}`}
                            aria-label={p.label}
                            options={pickerGroups}
                            value={byId[p.value] ? { value: p.value, label: byId[p.value].name } : null}
                            onChange={o => o && p.set(o.value)}
                            isOptionDisabled={o => o.value === p.exclude}
                            placeholder={isFr ? "Rechercher un service…" : "Search a service…"}
                            noOptionsMessage={() => isFr ? "Aucun service trouvé" : "No service found"}
                            styles={PICKER_STYLES}
                        />
                    </div>
                ))}
            </div>

            {!sameType && (
                <p className="umd-chip umd-chip-warn" style={{ marginBottom: 16 }}>
                    <Info aria-hidden="true" />
                    {isFr
                        ? `Types différents (${catLabel(a)} vs ${catLabel(b)}) — la comparaison est plus parlante entre services équivalents.`
                        : `Different types (${catLabel(a)} vs ${catLabel(b)}) — comparison is clearer between equivalent services.`}
                </p>
            )}

            {/* Head cards */}
            <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 12, marginBottom: 16, marginTop: 18 }}>
                <CmpHead m={a} locale={locale} onDelete={() => setDeleting(a)} />
                <CmpHead m={b} locale={locale} onDelete={() => setDeleting(b)} />
            </div>

            {/* No winner on purpose: a single verdict hid trade-offs (EU hosting vs trackers, giant vs breach) the reader can weigh better. */}
            <div style={{ marginBottom: 18, background: "var(--slate-50)", border: "1px solid var(--slate-200)", borderRadius: "var(--umd-radius-lg)", padding: "14px 18px", display: "flex", alignItems: "flex-start", gap: 12 }}>
                <Scale style={{ width: 20, height: 20, flexShrink: 0, marginTop: 2, color: "var(--fg2)" }} aria-hidden="true" />
                <div>
                    <p style={{ margin: 0, fontWeight: 700, fontSize: 15 }}>{isFr ? "Pas évident à départager" : "Not easy to call"}</p>
                    <p style={{ margin: "3px 0 0", fontSize: 13.5, lineHeight: 1.5, color: "var(--fg2)" }}>
                        {isFr
                            ? "Un service peut héberger vos données en Europe et embarquer beaucoup de traceurs, un autre l'inverse. Nous ne désignons pas de gagnant : voici les données, à vous de vous faire un avis."
                            : "A service may keep your data in Europe yet embed many trackers, another the reverse. We do not pick a winner: here is the data, make up your own mind."}
                    </p>
                </div>
            </div>

                        {/* Criteria, grouped by theme */}
            <CmpSection icon={<Building2 style={{ width: 15, height: 15 }} aria-hidden="true" />} title={isFr ? "Identité & hébergement" : "Identity & hosting"}>
                {rows.type}
                {rows.country}
                {rows.eu}
                {rows.destinations}
                {rows.gafam}
            </CmpSection>
            <CmpSection icon={<Radar style={{ width: 15, height: 15 }} aria-hidden="true" />} title={isFr ? "Collecte & traçage" : "Collection & tracking"}>
                {rows.trackers}
            </CmpSection>
            <CmpSection icon={<ShieldAlert style={{ width: 15, height: 15 }} aria-hidden="true" />} title={isFr ? "Sécurité & incidents" : "Security & incidents"}>
                {rows.breach}
            </CmpSection>
            <CmpSection icon={<Compass style={{ width: 15, height: 15 }} aria-hidden="true" />} title={isFr ? "Souveraineté & alternatives" : "Sovereignty & alternatives"}>
                {rows.alt}
            </CmpSection>

            {deleting && (
                <ProtectActionDrawer
                    lang={locale}
                    mode="delete"
                    service={deleting.svc as unknown as PdService}
                    alt={null}
                    onClose={() => setDeleting(null)}
                    onMode={() => { }}
                />
            )}

            <p style={{ fontSize: 12.5, marginTop: 16, lineHeight: 1.55, display: "flex", alignItems: "flex-start", gap: 8, color: "var(--fg3)" }}>
                <Info style={{ width: 14, height: 14, flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                {isFr
                    ? "Comparaison fondée sur des critères factuels et vérifiables. Une case verte indique l'option la plus protectrice pour ce critère. Les traceurs sont mesurés dans l'application Android ; un ou deux d'écart ne départagent pas."
                    : "Comparison based on factual, verifiable criteria. A green cell marks the more protective option for that criterion. Trackers are measured in the Android app; a gap of one or two does not decide."}
            </p>

            {/* Deletion CTA */}
            <div className="mt-12 rounded-3xl bg-umd-indigo-900 p-8 text-center text-white">
                <h2 className="umd-heading-2 mb-4 text-2xl text-white">{t.t('takeControl')}</h2>
                <p className="mx-auto mb-8 max-w-2xl text-white/80">{t.t('takeControlDesc')}</p>
                <Link href={t.t('links.deleteMyData')} className="umd-btn bg-white text-umd-indigo-800 hover:bg-umd-indigo-50">
                    {t.t('accessDeletionTool')}
                    <ArrowRight className="h-5 w-5" aria-hidden="true" />
                </Link>
            </div>
        </div>
    );
}
