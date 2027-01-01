"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import {
    CATEGORY_META, CATEGORY_ORDER, HEALTH_THEMES, healthTheme, healthThemesOf,
    permissionCategory, shortName,
    type PermissionCategoryId, type PermissionCategoryMeta,
} from "@/data/permissionLabels";
import { domainOwner, ownerReserve, rootDomain } from "@/data/domainOwners";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Image from "next/image";
import {
    AlertTriangle, ArrowLeft, ArrowRight, Building2, Calendar, Camera, Check,
    ChevronDown, Clock, Compass, Copy, Database,
    Download, ExternalLink, Eye, FileText, Fingerprint, Flag, FolderOpen, Globe, HeartPulse, History, IdCard,
    Landmark, Layers, Lock, Mail, MapPin, Mic, Monitor, Network, PenLine, Radar,
    Send, Shield, ShieldAlert, ShieldCheck, Smartphone, Trash2,
    Users, X,
} from "lucide-react";
import type { BreachProvider, ServiceLink } from "./providerLinks";
import { FICHE_TAB_LABELS, analysisExtractionFailed, ficheHref, ficheTabIds, hasPolicyAnalysis, type FicheTabId } from "./ficheTabs";
import { ApkCompositionBar, ApkWeightChart, comparableSeries, type ApkSizePoint } from "./ApkCharts";
import { translateDataClass } from "./manual-components/helpers";
import ReactMarkdown from "react-markdown";
import { isFineInText } from "./manual-components/fineInText";
import { ENFORCEMENT_COUNTRY_CODE, type EnforcementFine } from "./manual-components/data";
import { localizedCountry } from "@/lib/geo/serviceGeo";
import { getEmailTemplate, webmailLinks } from "../../constants/emailTemplates";
import type { Service } from "@/constants/protectData";
import ProtectActionDrawer, { DrawerMode } from "../protect-my-data/ProtectActionDrawer";
import { firstEmail, type ServiceContact } from "@/lib/contacts";
import PolicySourcePane from "@/components/review/PolicySourcePane";
import { useActiveTabInView } from "@/hooks/useActiveTabInView";
import { loadPolicyText, type PolicyText } from "@/components/review/policyText";
import { resolveSpan } from "@/components/review/policyReviewModel";
import PolicyHistory, { type PolicyChange } from "./PolicyHistory";
import UsefulCounter from "./UsefulCounter";
import { KeyQuoteCard, keyQuotesCredit, quoteIn, type KeyQuote, type KeyQuoteEntry } from "./KeyQuotes";

/* ---------- Types (props prepared server-side in manual.tsx) ---------- */

export type FicheTracker = {
    id: number;
    name: string;
    /** Only set when tracker-companies.json cites a source for the vendor country. */
    country?: string;
    countryEu?: boolean;
    apps: { name: string; slug: string }[];
    /** Seen in an earlier report, not found in the analysed version. */
    unconfirmed?: boolean;
};

export type FichePerm = {
    /** Readable label: Exodus catalogue, then our own addition, then the technical name. */
    perm: string;
    full: string;       // android.permission.CAMERA
    desc?: string;
    dangerous: boolean;
};

export type FicheBreach = {
    source: "hibp" | "blf" | "contributor";
    name: string;
    date: string;       // ISO
    /** Have I Been Pwned only: an exact account count. */
    count?: number;
    /** Bonjour la Fuite: the figure as the source words it ("196 000 utilisateurs"). */
    volume?: string;
    kind?: "intrusion" | "scrape";
    sensitive?: boolean;
    classes: string[];
    desc: string;       // plain text
    links: string[];
    contributor?: string;
    provider?: BreachProvider;
};

export type FicheVulnerability = {
    date: string;
    title: string;
    description: string;
    mitigation?: string;
    risk?: string;
    link?: string;
    reporter?: string;
};

/** Files a contributor attached: a data export, the request form, a mail exchange with the company. */
export type FicheDocument = {
    kind: "export" | "form" | "exchange";
    url: string;
    description: string;
    type: string;
    date?: string;
};

export type FicheMemo = {
    date: string;       // ISO
    type: string;
    title: string;
    desc: string;
    url: string;
};

export type FicheApk = {
    handle: string;
    analyzer: "exodus" | "apk-lab";
    source: string;
    versionAnalysed?: string;
    versionName?: string;
    versionCode?: string;
    reportDate?: string; // ISO
    apkHash?: string;
} | null;

/**
 * The private repository's static analysis, projected. Absent from most pages: 62 of 130
 * apps have nothing to publish, and the dataset is absent from CI builds. None of the
 * three slices is guaranteed non-empty.
 */
export type FicheApkLab = {
    /** Readings from the latest static analysis. An absent field is a measurement that does not exist. */
    measures: {
        versionName?: string;
        observedAt?: string;
        totalBytes?: number;
        dexBytes?: number;
        nativeBytes?: number;
        resBytes?: number;
        assetsBytes?: number;
        methodCount?: number;
        minSdk?: number;
        abis?: string[];
        sizeScope?: string;
    } | null;
    /** Weight version by version, oldest first. Empty while a single version is weighed —
        most pages are. */
    sizeHistory: ApkSizePoint[];
    /** One per usable change between two versions, newest to oldest. */
    changes: {
        fromVersion: string | null;
        toVersion: string | null;
        permsAdded: string[];
        permsRemoved: string[];
        trackersAdded: string[];
        trackersRemoved: string[];
        /** Total weight delta, in bytes. Absent when the measurement is not comparable. */
        sizeDelta?: number;
        /** Bounds of the observation window. Never a single date: collection is manual and
            irregular, asserting a precise day would be an invention. */
        from?: string;
        to?: string;
    }[];
    /** Third-party hosts found in the binary — found, not contacted. */
    /* `owner_packages` deliberately dropped: "play.google.com, package
       com.google.accompanist" reads as ownership, when it is only where the string was
       found. The evidence stays in the JSON. */
    hosts: { host: string; appCount: number }[];
    hostsExcluded: number;
} | null;

export type FicheAlternative = {
    name: string;
    slug: string;
    /** false when the alternative has no fiche yet — render the name, not a link. */
    inCatalog?: boolean;
    logo?: string;
    countryCode?: string;
    why?: string;
    whyEn?: string;
};

export type FicheDataCategory = {
    status: "oui" | "non" | "non_indique";
    quote?: string;
    purpose?: string;
    quote_verified?: boolean | null;
};

export type FicheLegalBasis = {
    basis: string;
    data?: string;
    quote?: string;
    quote_verified?: boolean | null;
};

export type FicheSignal = { criterion: string; quote: string; quote_verified?: boolean | null };

export type FicheDataInventory = {
    ia_status?: string;
    inventory_analyzed_at?: string;
    categories: Record<string, FicheDataCategory>;
    legal_bases: FicheLegalBasis[];
    transfers: { outside_eu: string; countries: string[]; quote?: string; quote_verified?: boolean | null };
    data_score?: { weighted: number; raw_count: number; sensitive_count: number };
    signals?: FicheSignal[];
};

export type FicheAnalysis = {
    ia_status: string;   // ia_processed | needs_review | human_reviewed | published
    analyzed_at?: string;
    slug: string;
    source: { policy_url?: string; url_source?: string; markdown_chars: number; content_sha256?: string };
    data_inventory?: FicheDataInventory | null;
    review: { flags?: string[]; notes?: string | null };
};

export type FicheProps = {
    lang: string;
    slug: string;
    name: string;
    logo?: string;
    category?: string;
    countryCode?: string;
    countryName?: string;
    groupName?: string;
    /** Other published services controlled by the same group. */
    groupServices: ServiceLink[];
    updatedAt?: string;
    updatedBy?: string;
    lastChangeAt?: string;
    contributors: FicheContributor[];
    createdAt?: string;
    createdBy?: string;
    easy: number | null;
    needIdCard?: boolean;
    viaForm?: boolean;
    viaEmail?: boolean;
    viaPostal?: boolean;
    urlExport?: string;
    addressExport?: string;
    contacts?: ServiceContact[];
    responseDelay?: string;
    responseFormat?: string;
    /** Free text: what the company asks for, beyond the ID card flag. */
    requiredDocuments?: string;
    /** Free text: how access works in practice ("button in the account settings"). */
    accessProcedure?: string;
    documents: FicheDocument[];
    outsideEU?: boolean;
    destinations: { name: string; eu: boolean }[];
    /** The policy says the list of destinations is not exhaustive. */
    destinationsPartial?: boolean;
    quote?: string;
    /** Published key quotes (public/data/policy-analysis/_quotes.json). */
    keyQuotes?: KeyQuoteEntry | null;
    /** Published policy changes, newest first (public/data/policy-analysis/_history.json). */
    policyHistory?: PolicyChange[];
    /** Editorial reading of the fiche, shown at the end of the page. */
    notes?: string;
    sanctioned?: boolean;
    sanctionDetails?: string;
    enforcementFines: EnforcementFine[];
    hasDeleteOption: boolean;
    trackers: FicheTracker[];
    perms: FichePerm[];
    breaches: FicheBreach[];
    /** Services whose breach happened at this one, acting as their provider. */
    servicesHitThrough: ServiceLink[];
    vulnerabilities: FicheVulnerability[];
    memos: FicheMemo[];
    apk: FicheApk;
    apkLab?: FicheApkLab;
    alternatives: FicheAlternative[];
    /** This service is itself flagged as a recommendable alternative. */
    betterAlternative?: boolean;
    betterAlternativeWhy?: string;
    compareServicesParam: string;
    analysis?: FicheAnalysis | null;
};

/* ---------- i18n ---------- */

const TR: Record<string, Record<string, string>> = {
    fr: {
        back: "Retour au catalogue",
        group: "Groupe",
    sameGroup: "Autres services du même groupe",
        getData: "Récupérer mes données",
        exposure: "Mon exposition",
        alternative: "Une alternative ?",
        yesOnline: "Oui, en ligne",
        yesEmail: "Oui, par e-mail",
        yesPostal: "Oui, par courrier",
        hard: "Difficile",
        watch: "À surveiller",
        limited: "Limitée",
        viaFormFact: "Via un formulaire, en étant connecté à son compte",
        viaEmailFact: "Par e-mail, auprès du service",
        viaPostalFact: "Par courrier postal",
        noChannelFact: "Aucun canal de demande documenté",
        noIdCard: "Sans pièce d'identité",
        idCardNeeded: "Pièce d'identité demandée",
        trackersFact: "traceurs intégrés à l'application Android",
        noTrackersFact: "Aucun traceur détecté dans l'application Android",
        outsideEUFact: "Données stockées en partie hors de l'UE",
        insideEUFact: "Pas de stockage hors UE documenté",
        breachesFact: "fuites ou extractions massives recensées",
        breachesFactOne: "fuite ou extraction massive recensée",
        noBreachFact: "Aucune fuite recensée par Have I Been Pwned",
        seeRights: "Voir la démarche détaillée",
        seeTech: "Voir le détail technique",
        compareService: "Comparer ce service",
        migrateGuide: "Guide de migration",
        altYes: "Oui",
        altSelf: "Ce service est une alternative",
        altSelfFact: "Recommandé par la communauté comme alternative plus respectueuse",
        altNoFiche: "pas encore de fiche",
        deleteCta: "Supprimer mes données",
        exportCta: "Faire ma demande d'export",
        permsAsked: "permissions Android demandées",
        permsSensitive: "permissions sensibles",
        trackersCount: "traceurs intégrés",
        analysedOn: "analysée le",
        trackersTitle: "Traceurs intégrés",
        trackersSub: "Bibliothèques tierces détectées dans l'application Android (analyse statique, signatures d'Exodus Privacy). Sélectionnez un traceur pour voir où il se trouve aussi.",
        sharedIn: "Présent dans {n} applications du catalogue",
        trkUnconfirmed: "Repéré dans une analyse précédente, pas dans la version {v}. Retrait à confirmer.",
        sharedAlone: "Seule application du catalogue à l'embarquer",
        sharedTitle: "{t} est aussi intégré à {n} autres applications du catalogue",
        sharedDesc: "Un même traceur embarqué dans plusieurs applications observe à chaque fois son contexte d'usage — de quoi, potentiellement, recouper les habitudes d'une même personne d'une application à l'autre.",
        sharedAloneTitle: "{t} n'a été détecté dans aucune autre application du catalogue",
        sharedAloneDesc: "À ce jour, {s} est la seule application analysée qui l'embarque.",
        permsTitle: "Permissions demandées",
        permsSub: "Groupées par domaine — santé, position et capteurs d'abord.",
        permsSensBadge: "{n} sensibles",
        permsSensOne: "1 sensible",
        permsSensTag: "Permission sensible",
        labTitle: "Notre analyse du binaire",
        labSub: "Unlock My Data télécharge l'APK distribué et le mesure. Aucune autre source publique, Exodus Privacy compris, ne publie ces chiffres.",
        labSince: "{n} depuis la version {v}",
        labWeight: "Poids du binaire",
        labNative: "dont bibliothèques natives",
        labMethods: "méthodes déclarées",
        labMinSdk: "Android minimum",
        labAbis: "Architectures",
        labMeasuredOn: "Mesuré sur la version {v}, le {d}.",
        labNativeShare: "{p} % de ce poids est du code natif compilé.",
        labMethodsSpec: "Méthodes déclarées",
        labAbisSpec: "Architectures",
        labMinSdkSpec: "Android minimum",
        labScopeMerged: "Poids de l'archive complète, parts de configuration incluses.",
        chartWeightTitle: "Le poids, version après version",
        chartWeightSub: "Chaque point est une version que nous avons téléchargée et mesurée. L'axe suit les versions, pas le calendrier : nos collectes sont manuelles et irrégulières.",
        chartWeightCaption: "{n} versions mesurées, {p} % entre la première et la dernière.",
        chartWeightAria: "Poids du binaire de la version {a} à la version {b}, de {x} à {y}.",
        chartVariantNote: "Un segment en pointillé sépare deux paquets de nature différente — l'écart qu'il enjambe vient de l'empaquetage, pas de l'application.",
        chartVariantCell: "autre variante",
        chartScopeNote: "{n} relevé(s) écarté(s) : paquet d'un autre format, dont le poids ne se compare pas à celui-ci.",
        chartAbis: "{n} architecture(s)",
        chartTable: "Voir les chiffres",
        chartColVersion: "Version",
        chartColWeight: "Poids",
        chartColAbis: "Architectures",
        chartCompoTitle: "Ce qui pèse dans ce binaire",
        chartCompoSub: "Les quatre parts mesurées de la dernière version analysée.",
        chartPart_dex: "Code de l'application",
        chartPart_native: "Bibliothèques natives",
        chartPart_res: "Ressources",
        chartPart_assets: "Assets",
        labChangesTitle: "Ce qui a changé d'une version à l'autre",
        labChangesMore: "Voir les {n} autres changements",
        labChangesAll: "Voir les {n} changements de taille",
        contributors: "{n} bénévole mobilisé sur cette fiche",
        contributorsP: "{n} bénévoles mobilisés sur cette fiche",
        role_create: "Rédaction",
        role_update: "Mise à jour",
        role_review: "Relecture",
        labChangesSub: "Seuls les écarts que la méthode permet d'attribuer à l'application.",
        labFromTo: "version {a} → {b}",
        labBetween: "entre le {a} et le {b}",
        labOnDay: "le {a}",
        labPermAdded: "Permission ajoutée",
        labPermRemoved: "Permission retirée",
        labTrkAdded: "Pisteur ajouté",
        labTrkRemoved: "Pisteur retiré",
        labSizeUp: "Poids du binaire en hausse de {n}",
        labSizeDown: "Poids du binaire en baisse de {n}",
        labHostsTitle: "Sociétés tierces inscrites dans l'application",
        labHostsSub: "{d} domaines, {n} adresses au total.",
        labHostsCaveat: "Les adresses sont présentes dans l'application ; cela ne veut pas dire qu'elle les contacte à chaque usage.",
        labHostsCountryNote: "Le pays est celui du siège de la société, pas celui où vos données sont traitées. Les domaines sans nom sont ceux qu'Unlock My Data n'a pas pu attribuer avec certitude.",
        labHostAddresses: "{n} adresse",
        labHostAddressesP: "{n} adresses",
        labHostsMore: "Voir les {n} autres domaines",
        labHostsLess: "Réduire la liste",
        labPermsAddedTitle: "Permissions ajoutées",
        labPermsRemovedTitle: "Permissions retirées",
        labTrkAddedTitle: "Pisteurs ajoutés",
        labTrkRemovedTitle: "Pisteurs retirés",
        statGo: "Voir le détail",
        permsMore: "Voir les {n} autres permissions",
        permsLess: "Réduire la liste",
        trkFamily: "{f} — {n} pisteurs",
        trkFamilyOthers: "Éditeurs présents une seule fois",
        footprintTitle: "Empreinte de l'analyse",
        footprintSub: "De quoi vérifier la source et reproduire l'analyse.",
        pkg: "Paquet",
        source: "Source",
        versionAnalysed: "Version analysée",
        versionArchived: "Version archivée",
        apkHash: "Empreinte APK (SHA-256)",
        reportOf: "rapport du",
        playLink: "Fiche Google Play",
        exodusLink: "Comparer avec Exodus Privacy",
        labAnalyzer: "{s}, binaire analysé par Unlock My Data",
        noTechData: "Pas d'analyse technique disponible pour ce service.",
        rightsTitle: "Demander une copie de vos données",
        rightsSub: "Article 15 du RGPD — voici les canaux que {s} propose.",
        chanForm: "Formulaire en ligne",
        chanEmail: "Par e-mail",
        chanPostal: "Par courrier postal",
        offered: "Proposé",
        notOffered: "Non proposé",
        chanFormNote: "Depuis les paramètres du compte, en étant connecté.",
        chanFormOffNote: "Aucun formulaire d'export documenté.",
        chanEmailNote: "Demande par e-mail auprès du service.",
        chanEmailOffNote: "Aucune adresse de contact dédiée à l'export des données.",
        chanPostalNote: "Demande par courrier à l'adresse documentée.",
        chanPostalOffNote: "Aucune adresse postale documentée pour cette démarche.",
        conditions: "Conditions",
        idCardLabel: "Pièce d'identité",
        notRequired: "Non requise",
        required: "Requise",
        accountLabel: "Compte",
        loginRequired: "Connexion obligatoire",
        formatLabel: "Format de la réponse",
        notDocumented: "Non documenté",
        requiredDocsLabel: "Documents demandés",
        procedureLabel: "Démarche",
        docsTitle: "Exemples et preuves",
        docsSub: "Fichiers partagés par les contributeurs qui ont fait la démarche.",
        docExport: "Export reçu",
        docForm: "Formulaire de demande",
        docExchange: "Échange avec le service",
        stepsTitle: "Déroulé de la démarche",
        step1: "Demande",
        step1Desc: "Faites votre demande via le canal proposé par le service.",
        step2: "Préparation",
        step2Desc: "Le service constitue l'archive de vos données.",
        step3: "Réponse",
        step4: "Téléchargement",
        step4Desc: "Récupérez l'archive rapidement — certains liens expirent.",
        easeTitle: "Facilité d'accès",
        easeOf: "sur",
        notRated: "Non notée",
        missingTitle: "Exemples manquants",
        missingDesc: "Le format de réponse et des captures de la démarche ne sont pas encore documentés. Vous l'avez faite ? Partagez vos exemples.",
        contribute: "Contribuer à la fiche",
        breachesTitle: "Fuites de données",
        noBreaches: "Aucune fuite recensée pour ce service, ni par Have I Been Pwned, ni par Bonjour la Fuite, ni par nos contributeurs.",
        srcHibp: "Source : Have I Been Pwned",
        srcBlf: "Source : Bonjour la Fuite",
        srcContributor: "Signalée par {name}",
        srcContributorAnon: "Signalée par un contributeur",
        atProvider: "Fuite chez un prestataire :",
        sameProvider: "Autres services touchés chez ce prestataire :",
        hitThroughTitle: "Services touchés par une fuite chez {name}",
        sensitive: "Données sensibles",
        linkN: "Lien {n}",
        vulnsTitle: "Failles signalées",
        vulnsSub: "Failles déjà publiques, signalées par nos contributeurs.",
        vulnRisk: "Risque :",
        vulnMitigation: "Se protéger :",
        reportedBy: "Signalée par {name}",
        intrusion: "Intrusion",
        scrape: "Extraction massive",
        accounts: "de comptes touchés",
        checkPwned: "Vérifier si mon adresse est concernée",
        termsTitle: "Évolution des conditions d'utilisation",
        termsSub: "Résumés rédigés par Open Terms Archive, qui suit les modifications des contrats en ligne. Chaque titre ouvre le détail sur leur site.",
        whoTitle: "Qui détient vos données",
        company: "Société",
        countryLabel: "Pays",
        whereTitle: "Où circulent vos données",
        whereSub: "Destinations de transfert déclarées dans la politique de confidentialité.",
        destPartial: "La politique précise que cette liste n'est pas exhaustive.",
        outsideEUNote: "Une partie des données est stockée en dehors de l'Union européenne.",
        insideEUNote: "Aucun transfert hors UE documenté.",
        privacyPolicy: "Politique de confidentialité",
        notesTitle: "Ce que nous avons relevé",
        notesSub: "Lecture de l'équipe à la date de la fiche, à partir des documents publiés par le service.",
        cnilTitle: "Sanctions CNIL",
        euFinesTitle: "Amendes en Europe",
        euFinesSub: "Amendes prononcées par les autorités européennes de protection des données — les équivalents de la CNIL dans les autres pays de l'Union — pour non-respect du RGPD, la loi européenne sur les données personnelles. Les sanctions de la CNIL française figurent dans la section précédente.",
        euFinesTotal: "Total des amendes",
        euFinesCount: "Amendes recensées",
        euFinesTopCountry: "Autorité la plus active",
        euFinesCountries: "Autorités ayant sanctionné :",
        euFinesCountryCount: "{c} ({n})",
        euFinesNoAmountNote: "{n} amende sans montant publié.",
        euFinesNoAmountNotePlural: "{n} amendes sans montant publié.",
        euFinesGroupNote: "Dont {n} visant la maison mère et non ce service en particulier.",
        newWindow: "nouvelle fenêtre",
        sanctionRead: "Lire la source",
        euFinesGroup: "Sanction visant le groupe",
        euFinesUndisclosed: "Montant non communiqué",
        euFinesNone: "Aucune amende retenue",
        euFinesDecision: "Voir la décision",
        euFinesOriginal: "Source du régulateur",
        euFinesCredit: "Données :",
        noSanction: "Aucune sanction directe à ce jour",
        sanctioned: "Sanctionné par la CNIL",
        context: "Contexte.",
        createdOn: "Fiche créée le {d} par {b}",
        updatedOn: "Fiche modifiée le {d} par {b}",
        lastUpdateOn: "Dernière mise à jour le {d}",
        appVersion: "application analysée en version {v}",
        techSource: "Analyse technique : Exodus Privacy, rapport du {d}",
        labSource: "Application analysée par Unlock My Data le {d}, version {v}",
        finesSource: "Amendes européennes : enforcementtracker.com, données récupérées le {d}",
        seeFiche: "Voir la fiche",
        mailCopyBtn: "Préparer l'e-mail de demande",
        mailDeleteBtn: "Préparer l'e-mail de suppression",
        mailCopyTitle: "Modèle de mail · accès aux données ·",
        mailDeleteTitle: "Modèle de mail · suppression ·",
        mailTo: "À :",
        mailNoRecipient: "adresse à trouver sur le service",
        mailSubjectLabel: "Objet :",
        mailCopy: "Copier le mail",
        mailCopied: "Copié !",
        mailSend: "Ouvrir Appli Mail",
        mailOpenVia: "Ou ouvrir avec :",
        anaAnalysedOn: "analysée le",
        anaReduce: "Réduire",
        anaVerified: "Vérifié",
        anaToReverify: "À re-vérifier",
        anaPixelsUnreliable: "Extraction incomplète : ce résultat n'est pas fiable.",
        anaStatusNeedsReview: "Relecture en cours",
        anaStatusProcessed: "Traité par l'IA",
        anaStatusReviewed: "Relu par un humain",
        anaStatusPublished: "Publié",
        policyAnalysedOn: "Politique de confidentialité analysée le {d}",
        keyQuotesTitle: "Ce que dit sa politique",
        keyQuotesSub: "Phrases copiées mot pour mot dans la politique de {n}.",
        keyQuotesShow: "Voir dans la politique",
        keyQuotesNext: "Phrase suivante",
        keyQuotesSeeAll: "Voir les {n} phrases relevées",
        keyQuoteSource: "politique de confidentialité de {n}",
        keyQuotesPrev: "Phrase précédente",
        keyQuotesPage: "Phrase {i} sur {n}",
        keyQuotesArchive: "Copie archivée le {d}",
        keyQuotesImpact: "Faire relever ces phrases par une IA a consommé {wh} Wh et émis {co2} g de CO₂ (estimation EcoLogits).",
    },
    en: {
        back: "Back to the catalog",
        group: "Group",
    sameGroup: "Other services from this group",
        getData: "Get my data",
        exposure: "My exposure",
        alternative: "An alternative?",
        yesOnline: "Yes, online",
        yesEmail: "Yes, by email",
        yesPostal: "Yes, by post",
        hard: "Difficult",
        watch: "Watch out",
        limited: "Limited",
        viaFormFact: "Via a form, while logged into your account",
        viaEmailFact: "By email, to the service",
        viaPostalFact: "By postal mail",
        noChannelFact: "No documented request channel",
        noIdCard: "No ID document required",
        idCardNeeded: "ID document requested",
        trackersFact: "trackers embedded in the Android app",
        noTrackersFact: "No tracker detected in the Android app",
        outsideEUFact: "Data partly stored outside the EU",
        insideEUFact: "No storage outside the EU documented",
        breachesFact: "breaches or mass extractions on record",
        breachesFactOne: "breach or mass extraction on record",
        noBreachFact: "No breach recorded by Have I Been Pwned",
        seeRights: "See the detailed procedure",
        seeTech: "See technical details",
        compareService: "Compare this service",
        migrateGuide: "Migration guide",
        altYes: "Yes",
        altSelf: "This service is an alternative",
        altSelfFact: "Recommended by the community as a more respectful alternative",
        altNoFiche: "no fiche yet",
        deleteCta: "Delete my data",
        exportCta: "Request my data export",
        permsAsked: "Android permissions requested",
        permsSensitive: "sensitive permissions",
        trackersCount: "embedded trackers",
        analysedOn: "analysed on",
        trackersTitle: "Embedded trackers",
        trackersSub: "Third-party libraries detected in the Android app (static analysis, Exodus Privacy signatures). Select a tracker to see where else it is found.",
        sharedIn: "Found in {n} apps of the catalog",
        trkUnconfirmed: "Seen in an earlier analysis, not in version {v}. Removal to be confirmed.",
        sharedAlone: "Only app of the catalog embedding it",
        sharedTitle: "{t} is also embedded in {n} other apps of the catalog",
        sharedDesc: "The same tracker embedded in several apps observes its usage context each time — potentially enough to cross-reference one person's habits from one app to another.",
        sharedAloneTitle: "{t} was not detected in any other app of the catalog",
        sharedAloneDesc: "To date, {s} is the only analysed app embedding it.",
        permsTitle: "Requested permissions",
        permsSub: "Grouped by domain — health, location and sensors first.",
        permsSensBadge: "{n} sensitive",
        permsSensOne: "1 sensitive",
        permsSensTag: "Sensitive permission",
        labTitle: "Our own binary analysis",
        labSub: "Unlock My Data downloads the distributed APK and measures it. No other public source, Exodus Privacy included, publishes these figures.",
        labSince: "{n} since version {v}",
        labWeight: "Binary size",
        labNative: "of which native libraries",
        labMethods: "declared methods",
        labMinSdk: "Minimum Android",
        labAbis: "Architectures",
        labMeasuredOn: "Measured on version {v}, on {d}.",
        labNativeShare: "{p} % of that size is compiled native code.",
        labMethodsSpec: "Declared methods",
        labAbisSpec: "Architectures",
        labMinSdkSpec: "Minimum Android",
        labScopeMerged: "Size of the complete archive, configuration splits included.",
        chartWeightTitle: "Size, version after version",
        chartWeightSub: "Each point is a version we downloaded and measured. The axis follows versions, not the calendar: our collections are manual and irregular.",
        chartWeightCaption: "{n} versions measured, {p} % between the first and the last.",
        chartWeightAria: "Binary size from version {a} to version {b}, from {x} to {y}.",
        chartVariantNote: "A dotted segment separates two packages of different kinds — the gap it spans comes from packaging, not from the app.",
        chartVariantCell: "other variant",
        chartScopeNote: "{n} reading(s) set aside: package of another format, whose weight does not compare to this one.",
        chartAbis: "{n} architecture(s)",
        chartTable: "See the numbers",
        chartColVersion: "Version",
        chartColWeight: "Size",
        chartColAbis: "Architectures",
        chartCompoTitle: "What weighs in this binary",
        chartCompoSub: "The four measured parts of the latest analysed version.",
        chartPart_dex: "Application code",
        chartPart_native: "Native libraries",
        chartPart_res: "Resources",
        chartPart_assets: "Assets",
        labChangesTitle: "What changed between versions",
        labChangesMore: "See the {n} other changes",
        labChangesAll: "See the {n} size changes",
        contributors: "{n} volunteer worked on this page",
        contributorsP: "{n} volunteers worked on this page",
        role_create: "Writing",
        role_update: "Update",
        role_review: "Review",
        labChangesSub: "Only the differences the method can attribute to the application.",
        labFromTo: "version {a} → {b}",
        labBetween: "between {a} and {b}",
        labOnDay: "on {a}",
        labPermAdded: "Permission added",
        labPermRemoved: "Permission removed",
        labTrkAdded: "Tracker added",
        labTrkRemoved: "Tracker removed",
        labSizeUp: "Binary size up by {n}",
        labSizeDown: "Binary size down by {n}",
        labHostsTitle: "Third-party companies written into the app",
        labHostsSub: "{d} domains, {n} addresses in total.",
        labHostsCaveat: "The addresses are present in the app; that does not mean it contacts them on every use.",
        labHostsCountryNote: "The country is the company's registered headquarters, not where your data is processed. Domains shown without a name are the ones Unlock My Data could not attribute with confidence.",
        labHostAddresses: "{n} address",
        labHostAddressesP: "{n} addresses",
        labHostsMore: "Show the {n} other domains",
        labHostsLess: "Collapse the list",
        labPermsAddedTitle: "Permissions added",
        labPermsRemovedTitle: "Permissions removed",
        labTrkAddedTitle: "Trackers added",
        labTrkRemovedTitle: "Trackers removed",
        statGo: "See the detail",
        permsMore: "Show the {n} other permissions",
        permsLess: "Collapse the list",
        trkFamily: "{f} — {n} trackers",
        trkFamilyOthers: "Vendors present only once",
        footprintTitle: "Analysis footprint",
        footprintSub: "Everything needed to verify the source and reproduce the analysis.",
        pkg: "Package",
        source: "Source",
        versionAnalysed: "Analysed version",
        versionArchived: "Archived version",
        apkHash: "APK fingerprint (SHA-256)",
        reportOf: "report of",
        playLink: "Google Play page",
        exodusLink: "Compare with Exodus Privacy",
        labAnalyzer: "{s}, binary analysed by Unlock My Data",
        noTechData: "No technical analysis available for this service.",
        rightsTitle: "Request a copy of your data",
        rightsSub: "GDPR Article 15 — here are the channels {s} offers.",
        chanForm: "Online form",
        chanEmail: "By email",
        chanPostal: "By postal mail",
        offered: "Offered",
        notOffered: "Not offered",
        chanFormNote: "From the account settings, while logged in.",
        chanFormOffNote: "No documented export form.",
        chanEmailNote: "Request by email to the service.",
        chanEmailOffNote: "No contact address dedicated to data export.",
        chanPostalNote: "Request by mail to the documented address.",
        chanPostalOffNote: "No postal address documented for this procedure.",
        conditions: "Conditions",
        idCardLabel: "ID document",
        notRequired: "Not required",
        required: "Required",
        accountLabel: "Account",
        loginRequired: "Login required",
        formatLabel: "Response format",
        notDocumented: "Not documented",
        requiredDocsLabel: "Documents requested",
        procedureLabel: "Procedure",
        docsTitle: "Examples and evidence",
        docsSub: "Files shared by contributors who went through the procedure.",
        docExport: "Export received",
        docForm: "Request form",
        docExchange: "Exchange with the service",
        stepsTitle: "How the procedure unfolds",
        step1: "Request",
        step1Desc: "Make your request through the channel the service offers.",
        step2: "Preparation",
        step2Desc: "The service builds your data archive.",
        step3: "Response",
        step4: "Download",
        step4Desc: "Retrieve the archive quickly — some links expire.",
        easeTitle: "Ease of access",
        easeOf: "out of",
        notRated: "Not rated",
        missingTitle: "Missing examples",
        missingDesc: "The response format and screenshots of the procedure are not documented yet. Did you go through it? Share your examples.",
        contribute: "Contribute to this record",
        breachesTitle: "Data breaches",
        noBreaches: "No breach recorded for this service by Have I Been Pwned, Bonjour la Fuite or our contributors.",
        srcHibp: "Source: Have I Been Pwned",
        srcBlf: "Source: Bonjour la Fuite",
        srcContributor: "Reported by {name}",
        srcContributorAnon: "Reported by a contributor",
        atProvider: "Breach at a provider:",
        sameProvider: "Other services hit at this provider:",
        hitThroughTitle: "Services hit by a breach at {name}",
        sensitive: "Sensitive data",
        linkN: "Link {n}",
        vulnsTitle: "Reported flaws",
        vulnsSub: "Already-public flaws, reported by our contributors.",
        vulnRisk: "Risk:",
        vulnMitigation: "How to protect yourself:",
        reportedBy: "Reported by {name}",
        intrusion: "Intrusion",
        scrape: "Mass extraction",
        accounts: "accounts affected",
        checkPwned: "Check if my address is affected",
        termsTitle: "Terms of service changes",
        termsSub: "Summaries written by Open Terms Archive, which tracks changes to online contracts. Each title opens the details on their site.",
        whoTitle: "Who holds your data",
        company: "Company",
        countryLabel: "Country",
        whereTitle: "Where your data travels",
        whereSub: "Transfer destinations declared in the privacy policy.",
        destPartial: "The policy states that this list is not exhaustive.",
        outsideEUNote: "Part of the data is stored outside the European Union.",
        insideEUNote: "No transfer outside the EU documented.",
        privacyPolicy: "Privacy policy",
        notesTitle: "What we found",
        notesSub: "The team's reading on the date of this fiche, based on the documents published by the service.",
        cnilTitle: "CNIL sanctions",
        euFinesTitle: "Fines in Europe",
        euFinesSub: "Fines issued by European data protection authorities — the CNIL's counterparts in the other EU countries — for breaching the GDPR, the European law on personal data. French CNIL sanctions are listed in the section above.",
        euFinesTotal: "Total fines",
        euFinesCount: "Fines on record",
        euFinesTopCountry: "Most active authority",
        euFinesCountries: "Authorities that fined this service:",
        euFinesCountryCount: "{c} ({n})",
        euFinesNoAmountNote: "{n} fine with no published amount.",
        euFinesNoAmountNotePlural: "{n} fines with no published amount.",
        euFinesGroupNote: "Including {n} targeting the parent company rather than this service specifically.",
        newWindow: "new window",
        sanctionRead: "Read the source",
        euFinesGroup: "Sanction against the parent group",
        euFinesUndisclosed: "Amount not disclosed",
        euFinesNone: "No fine upheld",
        euFinesDecision: "View the decision",
        euFinesOriginal: "Regulator's source",
        euFinesCredit: "Data:",
        noSanction: "No direct sanction to date",
        sanctioned: "Sanctioned by the CNIL",
        context: "Context.",
        createdOn: "Record created on {d} by {b}",
        updatedOn: "Record edited on {d} by {b}",
        lastUpdateOn: "Last updated on {d}",
        appVersion: "app analysed in version {v}",
        techSource: "Technical analysis: Exodus Privacy, report of {d}",
        labSource: "App analysed by Unlock My Data on {d}, version {v}",
        finesSource: "GDPR fines: enforcementtracker.com, data retrieved on {d}",
        seeFiche: "See the record",
        mailCopyBtn: "Prepare the request email",
        mailDeleteBtn: "Prepare the deletion email",
        mailCopyTitle: "Email template · data access ·",
        mailDeleteTitle: "Email template · deletion ·",
        mailTo: "To:",
        mailNoRecipient: "find the address on the service",
        mailSubjectLabel: "Subject:",
        mailCopy: "Copy the email",
        mailCopied: "Copied!",
        mailSend: "Open Mail App",
        mailOpenVia: "Or open with:",
        anaAnalysedOn: "analysed on",
        anaReduce: "Collapse",
        anaVerified: "Verified",
        anaToReverify: "To re-verify",
        anaPixelsUnreliable: "Incomplete extraction: this result is not reliable.",
        anaStatusNeedsReview: "Review in progress",
        anaStatusProcessed: "Processed by AI",
        anaStatusReviewed: "Reviewed by a human",
        anaStatusPublished: "Published",
        policyAnalysedOn: "Privacy policy analysed on {d}",
        keyQuotesTitle: "What its policy says",
        keyQuotesSub: "Sentences copied word for word from {n}'s policy.",
        keyQuotesShow: "Show in the policy",
        keyQuotesNext: "Next sentence",
        keyQuotesSeeAll: "See all {n} sentences",
        keyQuoteSource: "{n} privacy policy",
        keyQuotesPrev: "Previous sentence",
        keyQuotesPage: "Sentence {i} of {n}",
        keyQuotesArchive: "Archived copy from {d}",
        keyQuotesImpact: "Having an AI pick these sentences used {wh} Wh and emitted {co2} g of CO₂ (EcoLogits estimate).",
    },
};

function useT(lang: string) {
    return (key: string, vars?: Record<string, string | number>) => {
        let s = TR[lang]?.[key] ?? TR.fr[key] ?? key;
        if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v));
        return s;
    };
}

function fmtDate(iso: string | undefined, lang: string) {
    if (!iso) return "";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleDateString(lang === "fr" ? "fr-FR" : "en-US", { year: "numeric", month: "short", day: "numeric" });
}

/* Readings range from a few MB to 175 MB. One decimal under 100, none above — beyond
   that the digit is noise on a measurement that varies build to build. */
function fmtBytes(n: number | undefined, lang: string) {
    if (n === undefined) return "";
    const locale = lang === "fr" ? "fr-FR" : "en-US";
    const mo = n / 1e6;
    if (mo < 1) return `${Math.round(n / 1e3).toLocaleString(locale)} ko`;
    return `${mo.toLocaleString(locale, { maximumFractionDigits: mo < 100 ? 1 : 0 })} Mo`;
}

function fmtCount(n: number, lang: string) {
    const locale = lang === "fr" ? "fr-FR" : "en-US";
    return n >= 1e6 ? (n / 1e6).toLocaleString(locale, { maximumFractionDigits: 1 }) + " M" : n.toLocaleString(locale);
}

/* Enforcement-tracker dates come in three precisions: "2019", "2019-07" and
   "2019-07-22". Passing the first two to fmtDate would invent a day and a month
   that the regulator never published, so each precision is formatted as-is. */
function fmtFineDate(raw: string | undefined, lang: string) {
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

function fmtEuro(n: number, lang: string) {
    return new Intl.NumberFormat(lang === "en" ? "en-GB" : "fr-FR", {
        style: "currency", currency: "EUR", maximumFractionDigits: 0,
    })
        .format(n)
        // fr-FR groups with U+202F (narrow no-break space), which the display
        // font renders so tight that "2 619 051 000" reads as one digit run.
        .replace(/\u202f/g, "\u00a0");
}

/* Authorities ranked by number of fines against this service, most active
   first. Ties keep the order they came in, which is amount-descending. */
function finesByCountry(fines: EnforcementFine[], lang: string) {
    const counts = new Map<string, number>();
    for (const f of fines) {
        if (!f.country) continue;
        counts.set(f.country, (counts.get(f.country) || 0) + 1);
    }
    return [...counts.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([country, n]) => ({ country: localizedCountry(lang, ENFORCEMENT_COUNTRY_CODE[country], country), n }));
}

/* External link rendered as a button: icon + explicit "new window" mention, so
   the change of context is announced instead of being left to the icon alone. */
function ExtLinkBtn({ href, label, newWindow }: { href: string; label: string; newWindow: string }) {
    return (
        <a className="umd-btn umd-btn-outline umd-btn-sm" href={href} target="_blank" rel="noopener noreferrer"
            title={`${label} (${newWindow})`}>
            {label}
            <ExternalLink aria-hidden="true" />
            <span className="sr-only">({newWindow})</span>
        </a>
    );
}

/* `sanction_details_fr` is free-text typed by contributors over several years: some
   entries use markdown, others `<br>`, a literal `/n`, bullets glued to their
   text, or a bare `(lien : https://…)`. Normalise all of it to markdown before
   handing it to ReactMarkdown, otherwise it renders as one unreadable blob. */
const MD_LINK_RE = /\[[^\]]*\]\([^)]*\)/g;

/* Markdown has no autolinker without remark-gfm, so bare URLs are wrapped by
   hand — skipping anything already inside a `[label](url)` pair. */
function linkifyBareUrls(text: string) {
    const linkifyPlain = (chunk: string) =>
        chunk.replace(/https?:\/\/[^\s)\]]+/g, (url) => {
            const trimmed = url.replace(/[.,;:]+$/, "");
            return `[${trimmed}](${trimmed})${url.slice(trimmed.length)}`;
        });
    let out = "";
    let last = 0;
    let m: RegExpExecArray | null;
    MD_LINK_RE.lastIndex = 0;
    while ((m = MD_LINK_RE.exec(text)) !== null) {
        out += linkifyPlain(text.slice(last, m.index)) + m[0];
        last = m.index + m[0].length;
    }
    return out + linkifyPlain(text.slice(last));
}

/* `sanction_details_fr` is free text typed by contributors over several years:
   some entries use markdown, others `<br>`, a literal `/n`, bullets glued to
   their text, or a bare `(lien : https://…)`. Normalise all of it to markdown
   before handing it to ReactMarkdown, otherwise it renders as one long blob. */
function normalizeSanctionText(raw: string, linkLabel: string) {
    const lines = raw
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<\/?u>/gi, "")
        .replace(/\/n(?=\s|\*)/g, "\n")
        .replace(/\(\s*lien\s*:?\s*(https?:\/\/[^\s)]+)\s*\)/gi, `[${linkLabel}]($1)`)
        .split("\n")
        .map((line) => line.trim().replace(/^\*(?=\S)/, "* ").replace(/^#{1,6}\s*/, ""))
        .filter(Boolean);
    const bullets = lines.filter((l) => l.startsWith("* ")).length;
    const body = (bullets > 1 ? lines : lines.map((l) => l.replace(/^\* /, "")))
        // Consecutive bullets stay in one tight list; anything else is its own
        // paragraph, since contributors separate entries by line, not by blank line.
        .reduce((acc: string[], line, i, all) => {
            const tight = i > 0 && line.startsWith("* ") && all[i - 1].startsWith("* ");
            acc.push((i === 0 ? "" : tight ? "\n" : "\n\n") + line);
            return acc;
        }, [])
        .join("");
    return linkifyBareUrls(body);
}

function SanctionText({ text, linkLabel, newWindow }: { text: string; linkLabel: string; newWindow: string }) {
    return (
        <div className="umd-sanction-md">
            <ReactMarkdown
                components={{
                    a: ({ href, children }) => (
                        <a href={href} target="_blank" rel="noopener noreferrer" title={`${newWindow}`}>
                            {children}
                            <ExternalLink aria-hidden="true" className="inline-block w-[13px] h-[13px] ml-1 -mb-0.5" />
                            <span className="sr-only">({newWindow})</span>
                        </a>
                    ),
                }}
            >
                {normalizeSanctionText(text, linkLabel)}
            </ReactMarkdown>
        </div>
    );
}

/* ---------- Map fiche props → Service shape for the action drawer ---------- */

function ficheToService(p: FicheProps): Service {
    return {
        slug: p.slug,
        name: p.name,
        logo: p.logo || "",
        country_code: p.countryCode,
        contacts: p.contacts,
    } as Service;
}

function altToService(a: FicheAlternative): Service {
    return {
        slug: a.slug,
        name: a.name,
        logo: a.logo || "",
        country_code: a.countryCode,
        better_alternative_explanation_fr: a.why,
        better_alternative_explanation_en: a.whyEn,
    } as Service;
}

/* ---------- Small pieces ---------- */

const EASE_MAX = 5;

function Dots({ n, max, label }: { n: number; max: number; label: string }) {
    return (
        <span className="umd-dots" role="img" aria-label={label}>
            {Array.from({ length: max }, (_, i) => (
                <span key={i} className={"umd-dot" + (i < n ? " on" : "")} />
            ))}
        </span>
    );
}

/**
 * The private repository's readings, on the page. Three optional blocks and one caveat
 * that is not decorative: the analysis is static, it finds domain names in the binary and
 * observes no request. "This app contacts N domains" is the sentence a reader writes
 * unless given what it takes not to. Hence the caveat above the list, not in a footnote.
 */
/**
 * The latest measured weight delta. Two pages of 68 carry one: the series starts at the
 * first download, and neither Exodus nor the site history carries the weight. No delta is
 * the normal case.
 */
/**
 * Grouped on the root domain (`rootDomain`, in `data/domainOwners.ts`), not on
 * `owner_packages`: the latter is empty for 63 of Grindr's 130 hosts, and grouping on a
 * field absent two thirds of the time files the essentials under "—".
 */
function groupHosts(hosts: { host: string }[]): { domain: string; count: number }[] {
    const by = new Map<string, number>();
    for (const h of hosts) {
        const d = rootDomain(h.host);
        by.set(d, (by.get(d) || 0) + 1);
    }
    return [...by.entries()]
        .map(([domain, count]) => ({ domain, count }))
        .sort((a, b) => b.count - a.count || a.domain.localeCompare(b.domain));
}

function lastSizeChange(lab: NonNullable<FicheApkLab>): { delta: number; from: string | null } | null {
    const latest = [...lab.changes].reverse().find((c) => c.sizeDelta !== undefined);
    return latest?.sizeDelta !== undefined ? { delta: latest.sizeDelta, from: latest.fromVersion } : null;
}

function ApkLabSection({ lab, t, lang }: { lab: NonNullable<FicheApkLab>; t: ReturnType<typeof useT>; lang: string }) {
    const m = lab.measures;
    const [allHosts, setAllHosts] = useState(false);
    // Up to 250 per app, 9,000 px of list. Hosts arrive sorted by decreasing prevalence, so
    // the first ones are those found elsewhere in the catalogue — the only ones a reader can
    // draw a connection from.
    const HOST_CAP = 8;
    const rootDomains = groupHosts(lab.hosts);
    const nativeShare = m?.totalBytes && m?.nativeBytes
        ? Math.round((100 * m.nativeBytes) / m.totalBytes)
        : null;
    // The series already carries the latest weighed version; `static` is the fallback for a
    // document published before the series existed.
    const composition: ApkSizePoint | null = lab.sizeHistory.length > 0
        ? lab.sizeHistory[lab.sizeHistory.length - 1]
        : m?.totalBytes
            ? { version: m.versionName || "", total: m.totalBytes, dex: m.dexBytes,
                native: m.nativeBytes, res: m.resBytes, assets: m.assetsBytes,
                abiCount: m.abis?.length }
            : null;
    const visible = allHosts ? rootDomains : rootDomains.slice(0, HOST_CAP);
    // Only meaningful if a hosting provider is on screen, so it follows the unfolding.
    const hostingCaveat = ownerReserve(visible.map((d) => d.domain), lang);
    // See `lastSizeChange`: two pages of 68 carry a delta today.

    // Trackers and permissions are what a reader acts on; a size-only change is detail.
    const IMPORTANT_SHOWN = 3;
    const isImportant = (c: LabChange) =>
        c.trackersAdded.length + c.trackersRemoved.length + c.permsAdded.length + c.permsRemoved.length > 0;
    const importantChanges = lab.changes.filter(isImportant).slice(0, IMPORTANT_SHOWN);
    const otherChanges = lab.changes.filter((c) => !importantChanges.includes(c));
    const renderChange = (c: LabChange, i: number) => (
            <li className="umd-tl-item" key={i}>
                <div className="umd-tl-head">
                    <b>{t("labFromTo", { a: c.fromVersion || "?", b: c.toVersion || "?" })}</b>
                    {/* Both observations can fall on the same day, collapsing
                        the window to a single date. */}
                    {c.from && c.to && (
                        <span>{fmtDate(c.from, lang) === fmtDate(c.to, lang)
                            ? t("labOnDay", { a: fmtDate(c.to, lang) })
                            : t("labBetween", { a: fmtDate(c.from, lang), b: fmtDate(c.to, lang) })}</span>
                    )}
                </div>
                {c.sizeDelta !== undefined && (
                    <p className="umd-tl-size">
                        {t(c.sizeDelta > 0 ? "labSizeUp" : "labSizeDown", { n: fmtBytes(Math.abs(c.sizeDelta), lang) })}
                    </p>
                )}
                {([
                    ["labPermsAddedTitle", c.permsAdded],
                    ["labPermsRemovedTitle", c.permsRemoved],
                    ["labTrkAddedTitle", c.trackersAdded],
                    ["labTrkRemovedTitle", c.trackersRemoved],
                ] as [string, string[]][]).filter(([, items]) => items.length > 0).map(([titleKey, items]) => (
                    <div className="umd-tl-group" key={titleKey}>
                        <h5>{t(titleKey)}</h5>
                        <ul>{items.map((x) => <li key={x}>{x}</li>)}</ul>
                    </div>
                ))}
            </li>
    );

    return (
        <>
            {m && (
                <div id="apk-lab" className="scroll-mt-24">
                    <SecHead title={t("labTitle")} sub={t("labSub")} />
                    {/* One sentence, not four tiles. Method count and architectures are
                        developer readings and live in "Analysis fingerprint". What remains is
                        read at one go: which version, when, how much is native code. */}
                    <p className="text-umd-slate-600 text-[13.5px] mt-0 mb-0">
                        {m.versionName && t("labMeasuredOn", { v: m.versionName, d: fmtDate(m.observedAt, lang) })}
                        {nativeShare !== null && <> {t("labNativeShare", { p: nativeShare })}</>}
                    </p>

                    {/* Is this app growing, and what is its size made of. The gate counts
                        comparable readings, not raw ones — six pages keep several versions but
                        one comparable, and `sizeHistory.length` would print a heading above a
                        chart that declines to draw. */}
                    {comparableSeries(lab.sizeHistory).length > 1 && (
                        <div className="mt-4">
                            <h4 className="text-[15px] font-semibold mb-0">{t("chartWeightTitle")}</h4>
                            <p className="text-umd-slate-600 text-[13px] mt-1 mb-2">{t("chartWeightSub")}</p>
                            <ApkWeightChart points={lab.sizeHistory} lang={lang} t={t} />
                        </div>
                    )}

                    {composition && (
                        <div className="mt-5">
                            <h4 className="text-[15px] font-semibold mb-0">{t("chartCompoTitle")}</h4>
                            <p className="text-umd-slate-600 text-[13px] mt-1 mb-2">{t("chartCompoSub")}</p>
                            <ApkCompositionBar point={composition} lang={lang} t={t} />
                        </div>
                    )}
                </div>
            )}

            {lab.changes.length > 0 && (
                <>
                    <SecHead title={t("labChangesTitle")} sub={t("labChangesSub")} />
                    {/* A timeline, not stacked cards: the rail gives the order at a glance, and
                        the headings replace "Permission added:" on every row. */}
                    {importantChanges.length > 0 && (
                        <ol className="umd-tl">{importantChanges.map(renderChange)}</ol>
                    )}
                    {otherChanges.length > 0 && (
                        <Fold summary={t(importantChanges.length > 0 ? "labChangesMore" : "labChangesAll", { n: otherChanges.length })}>
                            <ol className="umd-tl">{otherChanges.map(renderChange)}</ol>
                        </Fold>
                    )}
                </>
            )}

            {lab.hosts.length > 0 && (
                <>
                    <SecHead title={t("labHostsTitle")}
                        sub={t("labHostsSub", { d: rootDomains.length, n: lab.hosts.length })} />
                    <p className="text-umd-slate-600 text-[13px] mt-0 mb-4">{t("labHostsCaveat")}</p>
                    {/* Root domains, not 130 host names: `pagead2.googlesyndication.com` and
                        its neighbours tell one thing, and writing it five times adds nothing.
                        Names come from the hand-kept `data/domainOwners.ts`; a domain absent
                        from it displays bare, which beats a guessed name. */}
                    <ul className="grid grid-cols-2 sm:grid-cols-4 gap-2 m-0 p-0 list-none">
                        {visible.map((d) => {
                            const o = domainOwner(d.domain, lang);
                            return (
                                <li className="umd-card px-4 py-3 flex flex-col gap-0.5" key={d.domain}>
                                    <b className="text-[13.5px] break-all">{d.domain}</b>
                                    {o && (
                                        <span className="text-[12.5px]">
                                            {o.name} · {o.country}
                                        </span>
                                    )}
                                    <span className="text-umd-slate-600 text-[12px]">
                                        {t(d.count > 1 ? "labHostAddressesP" : "labHostAddresses", { n: d.count })}
                                        {o?.usage && <> · {o.usage}</>}
                                    </span>
                                    {/* Le fait qui change la lecture du pays : un rachat, une
                                        région européenne, un double siège. Huit domaines sur
                                        deux cents en portent un ; les cacher derrière un
                                        `title` les rendrait invisibles au clavier. */}
                                    {o?.note && (
                                        <span className="text-umd-slate-600 text-[11.5px] mt-0.5">{o.note}</span>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                    <p className="text-umd-slate-600 text-[12.5px] mt-3 mb-0">{t("labHostsCountryNote")}</p>
                    {hostingCaveat && (
                        <p className="text-umd-slate-600 text-[12.5px] mt-1 mb-0">{hostingCaveat}</p>
                    )}
                    {rootDomains.length > HOST_CAP && (
                        <button className="umd-btn umd-btn-outline umd-btn-sm mt-3" onClick={() => setAllHosts(!allHosts)}>
                            {allHosts ? t("labHostsLess") : t("labHostsMore", { n: rootDomains.length - HOST_CAP })}
                        </button>
                    )}
                </>
            )}
        </>
    );
}

/** A tracker's vendor, as its name gives it: "Google AdMob" -> "Google". */
function vendorOf(name: string): string {
    return name.split(/[ (\u00b7/-]/)[0] || name;
}

/**
 * Trackers by vendor, most present first. A vendor placing a single tracker gets no
 * heading of its own — twelve headings for twelve trackers groups nothing. Those end up
 * together, at the end.
 */
function groupTrackers(trackers: FicheTracker[]): { vendor: string | null; items: FicheTracker[] }[] {
    const by = new Map<string, FicheTracker[]>();
    for (const tr of trackers) {
        const v = vendorOf(tr.name);
        by.set(v, [...(by.get(v) || []), tr]);
    }
    const families = [...by.entries()]
        .filter(([, items]) => items.length > 1)
        .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
        .map(([vendor, items]) => ({ vendor, items }));
    const singletons = [...by.values()].filter((items) => items.length === 1).flat();
    return singletons.length > 0 ? [...families, { vendor: null, items: singletons }] : families;
}

function Stat({ value, label, to, goLabel, note, accent = false, small = false }: {
    value: React.ReactNode; label: string; to?: string; goLabel?: string; note?: string;
    accent?: boolean; small?: boolean;
}) {
    const cls = "umd-stat" + (accent ? " accent" : "");
    const inner = (
        <>
            <b className={small ? "!text-[21px] pt-1 pb-0.5" : undefined}>{value}</b>
            <span>{label}</span>
            {note && <span className="umd-stat-note">{note}</span>}
            {to && <span className="umd-stat-go">{goLabel} ↓</span>}
        </>
    );
    if (!to) return <div className={cls}>{inner}</div>;
    return (
        <button className={cls} type="button"
            onClick={() => document.getElementById(to)?.scrollIntoView({ behavior: "smooth", block: "start" })}>
            {inner}
        </button>
    );
}

function SecHead({ title, sub, first = false }: { title: string; sub?: string; first?: boolean }) {
    return (
        <div className={first ? "mb-4" : "mt-9 mb-4"}>
            <h3 className="umd-heading-3 !text-[19px]">{title}</h3>
            {sub && <p className="text-umd-slate-600 text-[13.5px] mt-1 m-0">{sub}</p>}
        </div>
    );
}

const PERM_ICONS: Array<[RegExp, typeof MapPin]> = [
    [/\.health\.|BODY_SENSORS|ACTIVITY_RECOGNITION/, HeartPulse],
    [/LOCATION/, MapPin],
    [/CAMERA/, Camera],
    [/RECORD_AUDIO|MICROPHONE/, Mic],
    [/CONTACTS/, Users],
    [/CALENDAR/, Calendar],
    [/PHONE|CALL/, Smartphone],
    [/STORAGE|MEDIA|DOCUMENTS/, FolderOpen],
    [/AD_ID|ADVERTISING/, Fingerprint],
    [/ACCOUNTS/, IdCard],
];

type PermGroupe = {
    id: PermissionCategoryId;
    meta: PermissionCategoryMeta;
    perms: FichePerm[];
};

/** La pastille du groupe : rouge pour ce qui touche au corps et aux proches, grise pour la plomberie. */
const GROUP_DOT: Record<PermissionCategoryMeta["tone"], string> = {
    high: "var(--red-500)",
    medium: "var(--amber-400)",
    low: "var(--slate-300)",
};

/**
 * Permissions by domain, in order of intrusion, empty groups omitted. Internal order is
 * the one received — sensitive first — so folding never hides a sensitive permission
 * behind a mundane one.
 */
function groupPermissions(perms: FichePerm[]): PermGroupe[] {
    const buckets = new Map<PermissionCategoryId, FichePerm[]>();
    for (const perm of perms) {
        const cat = permissionCategory(perm.full);
        const bucket = buckets.get(cat);
        if (bucket) bucket.push(perm);
        else buckets.set(cat, [perm]);
    }
    return CATEGORY_ORDER
        .filter((id) => buckets.has(id))
        .map((id) => ({ id, meta: CATEGORY_META[id], perms: buckets.get(id) as FichePerm[] }));
}

/** The detailed cards of an at-risk domain: label, catalogue description, technical name. */
function PermCards({ perms }: { perms: FichePerm[] }) {
    return (
        <div className="umd-perm-grid">
            {perms.map((perm) => {
                const PIcon = permIcon(perm.full);
                return (
                    <div className="umd-perm-card" key={perm.full}>
                        <span className="umd-perm-ic"><PIcon aria-hidden="true" /></span>
                        <span className="min-w-0">
                            <b>{perm.perm}</b>
                            {perm.desc && <span className="umd-pdesc block">{perm.desc}</span>}
                            {/* No readable label means the card already shows the technical
                                name in bold; printing it twice reads as a duplicate. */}
                            {perm.perm !== shortName(perm.full) && (
                                <span className="umd-permono block">{perm.full.trim()}</span>
                            )}
                        </span>
                    </div>
                );
            })}
        </div>
    );
}

/**
 * A permission group: detailed cards for at-risk domains, compact rows for the rest. Long
 * groups are folded, but their counter always announces the full total.
 */
function PermGroup({ group, lang, t, anchor }: {
    group: PermGroupe;
    lang: string;
    t: ReturnType<typeof useT>;
    anchor?: string;
}) {
    const [showAll, setShowAll] = useState(false);
    const detailed = group.meta.tone === "high";
    // Never folded: Claude's 41 health permissions are the reason to open this tab.
    const cap = detailed ? Infinity : 8;
    const visible = showAll ? group.perms : group.perms.slice(0, cap);
    const hiddenCount = group.perms.length - visible.length;
    const sensitives = group.perms.filter((x) => x.dangerous).length;
    const meta = lang === "fr" ? group.meta.fr : group.meta.en;
    // Alphabetical order put hydration before menstruation, so the health group is
    // subdivided by Health Connect's own themes and the alphabet applies inside a theme.
    const themes = group.id === "health" && group.perms.length > 6
        ? healthThemesOf(group.perms.map((x) => x.full))
        : null;

    return (
        <div className="umd-pgroup scroll-mt-24" id={anchor}>
            <div className="umd-pgroup-head">
                <span className="umd-pdot" style={{ background: GROUP_DOT[group.meta.tone] }} />
                <h4 className="font-display font-bold">{meta.label}</h4>
                <span className="umd-pcount">{group.perms.length}</span>
                {sensitives > 0 && (
                    <span className="umd-pcount" style={{ color: "var(--red-500)" }}>
                        {sensitives === 1 ? t("permsSensOne") : t("permsSensBadge", { n: sensitives })}
                    </span>
                )}
            </div>
            <p className="umd-pgroup-sub">{meta.sub}</p>
            {detailed ? (
                themes
                    ? themes.map((theme) => {
                        const inTheme = visible.filter((perm) => healthTheme(perm.full) === theme);
                        const title = HEALTH_THEMES[theme];
                        return (
                            <div key={theme} className="umd-ptheme">
                                <h5 className="umd-ptheme-head">
                                    {lang === "fr" ? title.fr : title.en}
                                    <span className="umd-pcount">{inTheme.length}</span>
                                </h5>
                                <PermCards perms={inTheme} />
                            </div>
                        );
                    })
                    : <PermCards perms={visible} />
            ) : (
                <div className="umd-perm-rows">
                    {visible.map((perm) => (
                        <div className="umd-perm-row" key={perm.full}>
                            <span className="flex items-center gap-2 min-w-0">
                                {perm.dangerous && (
                                    <>
                                        <span aria-hidden="true" style={{
                                            width: 7, height: 7, borderRadius: "50%", flexShrink: 0,
                                            display: "inline-block", background: "var(--red-500)",
                                        }} />
                                        <span className="sr-only">{t("permsSensTag")} — </span>
                                    </>
                                )}
                                {perm.perm}
                            </span>
                            <span className="umd-permono">{shortName(perm.full)}</span>
                        </div>
                    ))}
                </div>
            )}
            {group.perms.length > cap && (
                <button className="umd-btn umd-btn-outline umd-btn-sm mt-3"
                    onClick={() => setShowAll(!showAll)}>
                    {showAll ? t("permsLess") : t("permsMore", { n: hiddenCount })}
                </button>
            )}
        </div>
    );
}

function permIcon(full: string) {
    const found = PERM_ICONS.find(([re]) => re.test(full));
    return found ? found[1] : ShieldAlert;
}

/* ---------- GDPR email template modal (Art. 15 copy / Art. 17 deletion) ---------- */

function MailTemplateModal({ title, recipient, subject, body, t, onClose }: {
    title: string; recipient?: string; subject: string; body: string;
    t: ReturnType<typeof useT>; onClose: () => void;
}) {
    const [copied, setCopied] = useState(false);
    const mailto = recipient
        ? `mailto:${recipient}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
        : undefined;
    const copy = () => {
        navigator.clipboard?.writeText(`${subject}\n\n${body}`).then(() => setCopied(true)).catch(() => { });
    };
    return (
        <div role="dialog" aria-modal="true" onClick={onClose}
            style={{ position: "fixed", inset: 0, zIndex: 50, background: "rgba(15,23,42,.55)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
            <div onClick={e => e.stopPropagation()} className="umd-card"
                style={{ maxWidth: 640, width: "100%", maxHeight: "85vh", overflowY: "auto", padding: "24px 28px" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
                    <h3 className="umd-heading-3" style={{ fontSize: 18 }}>{title}</h3>
                    <button onClick={onClose} aria-label={t("back")} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--fg2)" }}>
                        <X style={{ width: 20, height: 20 }} aria-hidden="true" />
                    </button>
                </div>

                <p style={{ fontSize: 13, margin: "0 0 4px", color: "var(--fg3)" }}>
                    <strong style={{ color: "var(--fg2)" }}>{t("mailTo")} </strong>
                    {recipient || <em>{t("mailNoRecipient")}</em>}
                </p>
                <p style={{ fontSize: 13, margin: "0 0 12px", color: "var(--fg3)" }}>
                    <strong style={{ color: "var(--fg2)" }}>{t("mailSubjectLabel")} </strong>{subject}
                </p>

                <textarea
                    readOnly
                    value={body}
                    rows={12}
                    onFocus={e => e.target.select()}
                    style={{ width: "100%", fontSize: 13.5, lineHeight: 1.55, padding: "12px 14px", border: "1px solid var(--slate-200)", borderRadius: "var(--umd-radius-sm)", background: "var(--slate-50)", color: "var(--fg1)", resize: "vertical", fontFamily: "inherit" }}
                />

                <div style={{ marginTop: 16, display: "flex", flexDirection: "column", gap: 10 }}>
                    <button className="umd-btn umd-btn-primary umd-btn-sm" onClick={copy}>
                        {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
                        {copied ? t("mailCopied") : t("mailCopy")}
                    </button>
                    {mailto && (
                        <>
                            <p style={{ fontSize: 12.5, margin: "2px 0 0", color: "var(--fg3)" }}>{t("mailOpenVia")}</p>
                            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                                <a className="umd-btn umd-btn-outline umd-btn-sm" href={mailto} target="_blank" rel="noopener noreferrer">
                                    <Mail className="h-4 w-4" aria-hidden="true" />{t("mailSend")}
                                </a>
                                {recipient && webmailLinks(recipient, subject, body).map((w) => (
                                    <a key={w.name} className="umd-btn umd-btn-outline umd-btn-sm" href={w.href} target="_blank" rel="noopener noreferrer">
                                        {w.name}
                                    </a>
                                ))}
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}

/* ---------- Tabs ---------- */

function TabEssentiel({ p, t, tabHref }: { p: FicheProps; t: ReturnType<typeof useT>; tabHref: (id: FicheTabId) => string | null }) {
    const lang = p.lang;
    const quotes = p.keyQuotes?.quotes ?? [];
    const quote = quotes[0];
    const accessAnswer = p.viaForm ? t("yesOnline") : p.viaEmail ? t("yesEmail") : p.viaPostal ? t("yesPostal") : t("hard");
    const exposed = p.trackers.length > 5 || p.breaches.length > 0 || p.outsideEU;
    const compareHref = (lang === "fr" ? "/comparer" : "/compare") + `?services=${p.compareServicesParam}`;

    // Reuse the protect-my-data action drawer (compare / guide / delete).
    const selfSvc = ficheToService(p);
    // The drawer compares fiche to fiche: an alternative without a fiche cannot feed it.
    const firstKnownAlt = p.alternatives.find((a) => a.inCatalog !== false) || null;
    const firstAlt = firstKnownAlt ? altToService(firstKnownAlt) : null;
    // better_alternative_explanation_fr is markdown bullets in the data files.
    const selfWhy = (p.betterAlternativeWhy || "")
        .split(/\r?\n/)
        .map((l) => l.replace(/^\s*[*•-]\s*/, "").replace(/\\(.)/g, "$1").trim())
        .filter(Boolean)
        .slice(0, 3);
    const [drawer, setDrawer] = useState<{ mode: DrawerMode; alt: Service | null } | null>(null);

    return (
        <div>
            <div className="umd-ess-grid">
                <div className="umd-card umd-ess-card">
                    <div className="umd-ess-head"><Download aria-hidden="true" /><h2 className="umd-heading-3 !text-base m-0">{t("getData")}</h2></div>
                    <div className="flex items-center gap-3 flex-wrap">
                        <span className="umd-ess-answer">{accessAnswer}</span>
                        {p.easy !== null && <Dots n={p.easy} max={EASE_MAX} label={`${t("easeTitle")} : ${p.easy}/${EASE_MAX}`} />}
                    </div>
                    <div>
                        <div className="umd-fact"><Globe aria-hidden="true" /><span>{p.viaForm ? t("viaFormFact") : p.viaEmail ? t("viaEmailFact") : p.viaPostal ? t("viaPostalFact") : t("noChannelFact")}</span></div>
                        <div className="umd-fact"><IdCard aria-hidden="true" /><span>{p.needIdCard ? t("idCardNeeded") : t("noIdCard")}</span></div>
                        {p.responseDelay && <div className="umd-fact"><Clock aria-hidden="true" /><span>{p.responseDelay}</span></div>}
                    </div>
                    <Link className="umd-ess-link" href={tabHref("droits")!} scroll={false}>{t("seeRights")}<ArrowRight aria-hidden="true" /></Link>
                </div>

                <div className="umd-card umd-ess-card">
                    <div className="umd-ess-head"><Radar aria-hidden="true" /><h2 className="umd-heading-3 !text-base m-0">{t("exposure")}</h2></div>
                    <span className="umd-ess-answer">{exposed ? t("watch") : t("limited")}</span>
                    <div>
                        <div className="umd-fact"><Radar aria-hidden="true" /><span>{p.trackers.length > 0 ? `${p.trackers.length} ${t("trackersFact")}` : t("noTrackersFact")}</span></div>
                        <div className="umd-fact"><Globe aria-hidden="true" /><span>{p.outsideEU ? t("outsideEUFact") : t("insideEUFact")}</span></div>
                        <div className="umd-fact"><ShieldAlert aria-hidden="true" /><span>{p.breaches.length > 0 ? `${p.breaches.length} ${t(p.breaches.length === 1 ? "breachesFactOne" : "breachesFact")}` : t("noBreachFact")}</span></div>
                    </div>
                    {tabHref("tech") && <Link className="umd-ess-link" href={tabHref("tech")!} scroll={false}>{t("seeTech")}<ArrowRight aria-hidden="true" /></Link>}
                </div>

                {(p.betterAlternative || p.alternatives.length > 0) && <div className="umd-card umd-ess-card">
                    <div className="umd-ess-head"><Compass aria-hidden="true" /><h2 className="umd-heading-3 !text-base m-0">{t("alternative")}</h2></div>
                    <span className="umd-ess-answer">{p.betterAlternative ? t("altSelf") : t("altYes")}</span>
                    <div>
                        {p.betterAlternative && (
                            selfWhy.length > 0
                                ? selfWhy.map((w) => (
                                    <div className="umd-fact" key={w}><ShieldCheck aria-hidden="true" /><span>{w}</span></div>
                                ))
                                : <div className="umd-fact"><ShieldCheck aria-hidden="true" /><span>{t("altSelfFact")}</span></div>
                        )}
                        {p.alternatives.slice(0, 3).map((a) => (
                                <div className="umd-fact" key={a.slug}>
                                    <ShieldCheck aria-hidden="true" />
                                    <span>
                                        {a.inCatalog === false ? (
                                            <>
                                                <span className="font-semibold">{a.name}</span>{" "}
                                                <span className="text-umd-slate-600">· {t("altNoFiche")}</span>
                                            </>
                                        ) : (
                                            <Link href={`${lang === "fr" ? "/liste-applications" : "/list-app"}/${a.slug}`} className="font-semibold hover:text-umd-indigo-700 underline underline-offset-2">{a.name}</Link>
                                        )}
                                    </span>
                                </div>
                            ))}
                    </div>
                    {firstAlt ? (
                        <div className="flex flex-wrap gap-3 mt-1">
                            <button className="umd-ess-link" onClick={() => setDrawer({ mode: "compare", alt: firstAlt })}>
                                {t("compareService")}<ArrowRight aria-hidden="true" />
                            </button>
                            <button className="umd-ess-link" onClick={() => setDrawer({ mode: "guide", alt: firstAlt })}>
                                {t("migrateGuide")}<ArrowRight aria-hidden="true" />
                            </button>
                        </div>
                    ) : (
                        <Link href={compareHref} className="umd-ess-link">{t("compareService")}<ArrowRight aria-hidden="true" /></Link>
                    )}
                </div>}
            </div>

            {quote && (
                <figure className="umd-card mx-0 mb-0 mt-6 px-6 py-5">
                    <blockquote lang={quoteIn(quote, lang).frenchOnly ? "fr" : undefined} className="m-0 text-[15px] leading-relaxed italic">{lang === "fr" ? `« ${quote.quote} »` : `“${quoteIn(quote, lang).text}”`}</blockquote>
                    <figcaption className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-umd-slate-600">
                        <span>— {t("keyQuoteSource", { n: p.name })}</span>
                        {tabHref("donnees") && (
                            <Link href={`${tabHref("donnees")}#quote/0`} className="umd-ess-link">
                                {quotes.length > 1 ? t("keyQuotesSeeAll", { n: quotes.length }) : t("keyQuotesShow")}<ArrowRight aria-hidden="true" />
                            </Link>
                        )}
                    </figcaption>
                </figure>
            )}

            <div className="flex gap-3 mt-6 flex-wrap">
                {p.hasDeleteOption && (
                    <button className="umd-btn umd-btn-primary" onClick={() => setDrawer({ mode: "delete", alt: null })}>
                        <Send aria-hidden="true" />{t("deleteCta")}
                    </button>
                )}
                <Link href={compareHref} className="umd-btn umd-btn-outline">
                    <Shield aria-hidden="true" />{t("compareService")}
                </Link>
            </div>

            {drawer && (
                <ProtectActionDrawer
                    lang={lang}
                    mode={drawer.mode}
                    service={selfSvc}
                    alt={drawer.alt}
                    onClose={() => setDrawer(null)}
                    onMode={(mode) => setDrawer((d) => (d ? { ...d, mode } : d))}
                />
            )}
        </div>
    );
}

function TabTech({ p, t }: { p: FicheProps; t: ReturnType<typeof useT> }) {
    const [selTrk, setSelTrk] = useState<number | null>(null);
    const sel = p.trackers.find((tr) => tr.id === selTrk);
    const sensitive = p.perms.filter((x) => x.dangerous);
    const lang = p.lang;
    const weight = p.apkLab?.measures?.totalBytes;
    const evolution = p.apkLab ? lastSizeChange(p.apkLab) : null;
    // By domain rather than by protection level: sorted by sensitivity alone, Claude's 41
    // Health Connect permissions formed a block of technical names where blood glucose and
    // sexual activity read like a launcher badge.
    const permGroups = groupPermissions(p.perms);
    // The category order already places the most intrusive group first.
    const sensitiveAnchor = permGroups.find((g) => g.perms.some((x) => x.dangerous))?.id;

    if (!p.apk && !p.apkLab && p.perms.length === 0 && p.trackers.length === 0) {
        return <p className="text-umd-slate-600">{t("noTechData")}</p>;
    }

    return (
        <div>
            <div className="umd-stat-row">
                <Stat value={p.perms.length} label={t("permsAsked")} goLabel={t("statGo")}
                    to={p.perms.length > 0 ? "perms-all" : undefined} />
                <Stat value={sensitive.length} label={t("permsSensitive")} goLabel={t("statGo")}
                    accent={sensitive.length > 0}
                    to={sensitive.length > 0 ? "perms-sensitive" : undefined} />
                <Stat value={p.trackers.length} label={t("trackersCount")} goLabel={t("statGo")}
                    to={p.trackers.length > 0 ? "trackers" : undefined} />
                {/* Fourth place when measured: the only datum here no other source publishes,
                    and thirty rows of permissions made it invisible. Exodus's analysed version
                    takes the slot otherwise. */}
                {weight !== undefined ? (
                    <Stat value={fmtBytes(weight, lang)} label={t("labWeight")} goLabel={t("statGo")}
                        to="apk-lab"
                        note={evolution ? t("labSince", {
                            n: (evolution.delta > 0 ? "+" : "\u2212") + fmtBytes(Math.abs(evolution.delta), lang),
                            v: evolution.from || "?",
                        }) : undefined} />
                ) : p.apk?.versionAnalysed && (
                    <Stat small value={`v${p.apk.versionAnalysed}`}
                        label={`${t("analysedOn")} ${fmtDate(p.apk.reportDate, lang)}`} />
                )}
            </div>

            {p.apkLab && <ApkLabSection lab={p.apkLab} t={t} lang={lang} />}

            {p.trackers.length > 0 && (
                <div id="trackers" className="scroll-mt-24">
                    <SecHead title={t("trackersTitle")} sub={t("trackersSub")} />
                    {groupTrackers(p.trackers).map((grp) => (
                        <div key={grp.vendor || "_seuls"} className="mb-5 last:mb-0">
                            <h4 className="font-display font-bold text-[15px] m-0 mb-2.5">
                                {grp.vendor
                                    ? t("trkFamily", { f: grp.vendor, n: grp.items.length })
                                    : t("trkFamilyOthers")}
                            </h4>
                            <div className="umd-trk-grid">
                                {grp.items.map((tr) => (
                                    <button className="umd-trk" key={tr.id} aria-pressed={selTrk === tr.id}
                                        onClick={() => setSelTrk(selTrk === tr.id ? null : tr.id)}>
                                        <b>{tr.name}</b>
                                        {tr.country && (
                                            <span className={"umd-chip w-fit my-1 " + (tr.countryEu ? "umd-chip-safe" : "umd-chip-warn")}>
                                                <Flag aria-hidden="true" />{tr.country}
                                            </span>
                                        )}
                                        {tr.unconfirmed && (
                                            <span className="umd-trk-shared">{t("trkUnconfirmed", { v: p.apk?.versionAnalysed || "—" })}</span>
                                        )}
                                        <span className="umd-trk-shared">
                                            {tr.apps.length > 0 ? t("sharedIn", { n: tr.apps.length + 1 }) : t("sharedAlone")}
                                        </span>
                                        <span className="umd-trk-foot"><span className="umd-trk-id">#{tr.id}</span></span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    ))}
                    {sel && (
                        <div className="umd-shared-panel">
                            {sel.apps.length > 0 ? (
                                <>
                                    <b className="text-[14.5px]">{t("sharedTitle", { t: sel.name, n: sel.apps.length })}</b>
                                    <p className="text-umd-slate-600 text-[13px] leading-relaxed mt-1.5 m-0">{t("sharedDesc")}</p>
                                    <div className="umd-app-chips">
                                        {sel.apps.map((a) => (
                                            <Link className="umd-app-chip" key={a.slug} href={`${lang === "fr" ? "/liste-applications" : "/list-app"}/${a.slug}`}>{a.name}</Link>
                                        ))}
                                    </div>
                                </>
                            ) : (
                                <>
                                    <b className="text-[14.5px]">{t("sharedAloneTitle", { t: sel.name })}</b>
                                    <p className="text-umd-slate-600 text-[13px] leading-relaxed mt-1.5 m-0">{t("sharedAloneDesc", { s: p.name })}</p>
                                </>
                            )}
                        </div>
                    )}
                </div>
            )}

            {p.perms.length > 0 && (
                <div id="perms-all" className="scroll-mt-24">
                    <SecHead title={t("permsTitle")} sub={t("permsSub")} />
                    {permGroups.map((group) => (
                        <PermGroup key={group.id} group={group} lang={lang} t={t}
                            anchor={group.id === sensitiveAnchor ? "perms-sensitive" : undefined} />
                    ))}
                </div>
            )}

            {p.apk && (
                <>
                    <SecHead title={t("footprintTitle")} sub={t("footprintSub")} />
                    <div className="umd-card px-6 py-5">
                        <dl className="umd-speclist">
                            <dt>{t("pkg")}</dt><dd>{p.apk.handle}</dd>
                            <dt>{t("source")}</dt><dd>{p.apk.analyzer === "exodus" ? "Exodus Privacy" : p.apk.source ? t("labAnalyzer", { s: p.apk.source }) : "Unlock My Data"}</dd>
                            {p.apk.versionAnalysed && <><dt>{t("versionAnalysed")}</dt><dd>{p.apk.versionAnalysed} · {t(p.apk.analyzer === "apk-lab" ? "analysedOn" : "reportOf")} {fmtDate(p.apk.reportDate, lang)}</dd></>}
                            {p.apk.versionName && <><dt>{t("versionArchived")}</dt><dd>{p.apk.versionName}{p.apk.versionCode ? ` (code ${p.apk.versionCode})` : ""}</dd></>}
                            {p.apk.apkHash && <><dt>{t("apkHash")}</dt><dd>{p.apk.apkHash}</dd></>}
                        </dl>
                        <div className="flex gap-2.5 mt-5 flex-wrap">
                            <a className="umd-btn umd-btn-outline umd-btn-sm" href={`https://play.google.com/store/apps/details?id=${p.apk.handle}`} target="_blank" rel="noreferrer">
                                <ExternalLink aria-hidden="true" />{t("playLink")}
                            </a>
                            <a className="umd-btn umd-btn-outline umd-btn-sm" href={`https://reports.exodus-privacy.eu.org/${lang}/reports/search/${p.apk.handle}/`} target="_blank" rel="noreferrer">
                                <ExternalLink aria-hidden="true" />{t("exodusLink")}
                            </a>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}

const DOC_KIND_LABEL: Record<FicheDocument["kind"], string> = { export: "docExport", form: "docForm", exchange: "docExchange" };

function TabDroits({ p, t }: { p: FicheProps; t: ReturnType<typeof useT> }) {
    const lang = p.lang;
    const contributeHref = lang === "fr" ? "/contribuer/modifier-fiche" : "/contribute/update-form";
    const [mailMode, setMailMode] = useState<null | "copy">(null);
    const [deleteDrawer, setDeleteDrawer] = useState(false);
    const selfSvc = ficheToService(p);
    return (
        <div>
            <SecHead first title={t("rightsTitle")} sub={t("rightsSub", { s: p.name })} />
            <div className="umd-chan-grid">
                <div className={"umd-chan" + (p.viaForm ? "" : " off")}>
                    <div className="umd-chan-top"><Globe aria-hidden="true" /><b>{t("chanForm")}</b></div>
                    {p.viaForm
                        ? <span className="umd-chip umd-chip-safe w-fit"><Check aria-hidden="true" />{t("offered")}</span>
                        : <span className="umd-chip umd-chip-neutral w-fit"><X aria-hidden="true" />{t("notOffered")}</span>}
                    <p className="umd-chan-note">{p.viaForm ? t("chanFormNote") : t("chanFormOffNote")}</p>
                    {p.viaForm && p.urlExport && (
                        <a className="umd-ess-link" href={p.urlExport} target="_blank" rel="noreferrer">{t("exportCta")}<ExternalLink aria-hidden="true" /></a>
                    )}
                </div>
                <div className={"umd-chan" + (p.viaEmail ? "" : " off")}>
                    <div className="umd-chan-top"><Mail aria-hidden="true" /><b>{t("chanEmail")}</b></div>
                    {p.viaEmail
                        ? <span className="umd-chip umd-chip-safe w-fit"><Check aria-hidden="true" />{t("offered")}</span>
                        : <span className="umd-chip umd-chip-neutral w-fit"><X aria-hidden="true" />{t("notOffered")}</span>}
                    <p className="umd-chan-note">{p.viaEmail ? (firstEmail(p, "export") || t("chanEmailNote")) : t("chanEmailOffNote")}</p>
                </div>
                <div className={"umd-chan" + (p.viaPostal ? "" : " off")}>
                    <div className="umd-chan-top"><Send aria-hidden="true" /><b>{t("chanPostal")}</b></div>
                    {p.viaPostal
                        ? <span className="umd-chip umd-chip-safe w-fit"><Check aria-hidden="true" />{t("offered")}</span>
                        : <span className="umd-chip umd-chip-neutral w-fit"><X aria-hidden="true" />{t("notOffered")}</span>}
                    <p className="umd-chan-note">{p.viaPostal ? (p.addressExport || t("chanPostalNote")) : t("chanPostalOffNote")}</p>
                </div>
            </div>

            <SecHead title={t("conditions")} />
            <div className="umd-card px-6 py-1.5">
                <div className="umd-cond-row">
                    <IdCard aria-hidden="true" /><span className="umd-cond-label">{t("idCardLabel")}</span>
                    {p.needIdCard
                        ? <span className="umd-chip umd-chip-warn">{t("required")}</span>
                        : <span className="umd-chip umd-chip-safe">{t("notRequired")}</span>}
                </div>
                {p.requiredDocuments && (
                    <div className="umd-cond-row">
                        <FileText aria-hidden="true" /><span className="umd-cond-label">{t("requiredDocsLabel")}</span>
                        <span className="text-umd-slate-600 text-[13px] text-right max-w-[60%]">{p.requiredDocuments}</span>
                    </div>
                )}
                {p.accessProcedure && (
                    <div className="umd-cond-row">
                        <Compass aria-hidden="true" /><span className="umd-cond-label">{t("procedureLabel")}</span>
                        <span className="text-umd-slate-600 text-[13px] text-right max-w-[60%]">{p.accessProcedure}</span>
                    </div>
                )}
                {p.viaForm && (
                    <div className="umd-cond-row">
                        <Lock aria-hidden="true" /><span className="umd-cond-label">{t("accountLabel")}</span>
                        <span className="umd-chip umd-chip-neutral">{t("loginRequired")}</span>
                    </div>
                )}
                <div className="umd-cond-row">
                    <FileText aria-hidden="true" /><span className="umd-cond-label">{t("formatLabel")}</span>
                    <span className={"umd-chip " + (p.responseFormat ? "umd-chip-info" : "umd-chip-neutral")}>{p.responseFormat || t("notDocumented")}</span>
                </div>
            </div>

            <SecHead title={t("stepsTitle")} />
            <div className="umd-steps">
                <div className="umd-step"><span className="umd-step-n">1</span><b>{t("step1")}</b><p>{t("step1Desc")}</p>
                    <button className="umd-ess-link" onClick={() => setMailMode("copy")}>{t("mailCopyBtn")}<Mail aria-hidden="true" /></button>
                </div>
                <div className="umd-step"><span className="umd-step-n">2</span><b>{t("step2")}</b><p>{t("step2Desc")}</p></div>
                <div className="umd-step"><span className="umd-step-n">3</span><b>{t("step3")}</b><p>{p.responseDelay || t("notDocumented")}</p></div>
                <div className="umd-step warn"><span className="umd-step-n">!</span><b>{t("step4")}</b><p>{t("step4Desc")}</p></div>
            </div>

            <SecHead title={t("easeTitle")} />
            <div className="umd-card px-6 py-4 flex items-center gap-4 flex-wrap">
                {p.easy === null ? (
                    <b className="font-display text-base">{t("notRated")}</b>
                ) : (
                    <>
                        <Dots n={p.easy} max={EASE_MAX} label={`${t("easeTitle")} : ${p.easy}/${EASE_MAX}`} />
                        <b className="font-display text-base">{p.easy} {t("easeOf")} {EASE_MAX}</b>
                    </>
                )}
            </div>

            {p.documents.length > 0 && (
                <>
                    <SecHead title={t("docsTitle")} sub={t("docsSub")} />
                    <div className="umd-card px-6 py-1.5">
                        {p.documents.map((d) => (
                            <div className="umd-memo" key={d.url}>
                                <span className="umd-mdate">{d.date ? fmtDate(d.date, lang) : ""}</span>
                                <div>
                                    <div className="mb-1"><span className="umd-chip umd-chip-neutral !text-[11px] !px-2 !py-0.5">{t(DOC_KIND_LABEL[d.kind])}</span></div>
                                    <b><a href={d.url} target="_blank" rel="noreferrer" className="hover:text-umd-indigo-700">{d.description}</a></b>
                                </div>
                            </div>
                        ))}
                    </div>
                </>
            )}

            {p.documents.length === 0 && (
                <div className="umd-card px-5 py-4 mt-7 flex gap-3.5 items-center flex-wrap">
                    <PenLine aria-hidden="true" className="w-[18px] h-[18px] text-umd-indigo-600 shrink-0" />
                    <div className="flex-1 min-w-60">
                        <b className="text-[14.5px]">{t("missingTitle")}</b>
                        <p className="text-umd-slate-600 text-[13px] leading-relaxed m-0 mt-0.5">{t("missingDesc")}</p>
                    </div>
                    <Link href={contributeHref} className="umd-btn umd-btn-outline umd-btn-sm">{t("contribute")}</Link>
                </div>
            )}

            {p.hasDeleteOption && (
                <div className="flex gap-3 mt-6 flex-wrap">
                    <button className="umd-btn umd-btn-primary" onClick={() => setDeleteDrawer(true)}>
                        <Trash2 aria-hidden="true" />{t("mailDeleteBtn")}
                    </button>
                </div>
            )}

            {deleteDrawer && (
                <ProtectActionDrawer
                    lang={lang}
                    mode="delete"
                    service={selfSvc}
                    alt={null}
                    onClose={() => setDeleteDrawer(false)}
                    onMode={() => { }}
                />
            )}

            {mailMode === "copy" && (() => {
                const tpl = getEmailTemplate(lang, p.name, "copy");
                return (
                    <MailTemplateModal
                        title={`${t("mailCopyTitle")} ${p.name}`}
                        recipient={firstEmail(p, "export")}
                        subject={tpl.subject}
                        body={tpl.body}
                        t={t}
                        onClose={() => setMailMode(null)}
                    />
                );
            })()}
        </div>
    );
}

function ServiceLinks({ services, lang }: { services: ServiceLink[]; lang: string }) {
    return services.map((s, i) => (
        <span key={s.slug}>{i > 0 && ", "}<Link href={ficheHref(lang, s.slug)} className="underline hover:text-umd-indigo-700">{s.name}</Link></span>
    ));
}

function ProviderNote({ provider, lang, t }: { provider: BreachProvider; lang: string; t: ReturnType<typeof useT> }) {
    const { name, slug, others } = provider;
    return (
        <p className="text-umd-slate-600 text-[13px] m-0">
            {t("atProvider")} {slug ? <ServiceLinks services={[{ slug, name }]} lang={lang} /> : <b>{name}</b>}.
            {others.length > 0 && <> {t("sameProvider")} <ServiceLinks services={others} lang={lang} />.</>}
        </p>
    );
}

function TabFuites({ p, t }: { p: FicheProps; t: ReturnType<typeof useT> }) {
    const lang = p.lang;
    return (
        <div>
            <SecHead first title={t("breachesTitle")} />
            {p.breaches.length > 0 ? (
                <>
                    <div className="umd-breach-grid">
                        {p.breaches.map((b) => (
                            <div className="umd-breach" key={b.source + b.name + b.date}>
                                <div className="flex items-center gap-2 flex-wrap">
                                    {b.kind && (
                                        <span className={"umd-chip " + (b.kind === "intrusion" ? "umd-chip-danger" : "umd-chip-warn") + " !text-[11.5px] !px-2.5 !py-1"}>
                                            {t(b.kind)}
                                        </span>
                                    )}
                                    {b.sensitive && <span className="umd-chip umd-chip-danger !text-[11.5px] !px-2.5 !py-1">{t("sensitive")}</span>}
                                    <span className="text-umd-slate-500 text-[12.5px]">{fmtDate(b.date, lang)}</span>
                                </div>
                                <div>
                                    {b.count ? <div className="umd-bcount">{fmtCount(b.count, lang)} <small>{t("accounts")}</small></div>
                                        : b.volume ? <div className="umd-bcount !text-lg">{b.volume}</div> : null}
                                    <b className="text-sm">{b.name}</b>
                                </div>
                                {b.desc && <p className="umd-bdesc">{b.desc}</p>}
                                {b.provider && <ProviderNote provider={b.provider} lang={lang} t={t} />}
                                <div className="umd-bclasses">
                                    {b.classes.map((c) => <span className="umd-bclass" key={c}>{b.source === "hibp" ? translateDataClass(c, lang) : c}</span>)}
                                </div>
                                <p className="text-umd-slate-500 text-[12px] m-0">
                                    {b.source === "hibp" ? t("srcHibp")
                                        : b.source === "blf" ? t("srcBlf")
                                            : b.contributor ? t("srcContributor", { name: b.contributor }) : t("srcContributorAnon")}
                                    {b.source === "hibp" && b.contributor && <> · {t("srcContributor", { name: b.contributor })}</>}
                                    {b.links.map((url, i) => (
                                        <span key={url}> · <a href={url} target="_blank" rel="noreferrer" className="underline hover:text-umd-indigo-700">{t("linkN", { n: i + 1 })}</a></span>
                                    ))}
                                </p>
                            </div>
                        ))}
                    </div>
                    {p.breaches.some((b) => b.source === "hibp") && (
                        <div className="flex gap-2.5 mt-3.5 flex-wrap">
                            <a className="umd-btn umd-btn-outline umd-btn-sm" href="https://haveibeenpwned.com" target="_blank" rel="noreferrer">
                                <ExternalLink aria-hidden="true" />{t("checkPwned")}
                            </a>
                        </div>
                    )}
                </>
            ) : (
                <p className="text-umd-slate-600 text-sm">{t("noBreaches")}</p>
            )}

            {p.servicesHitThrough.length > 0 && (
                <>
                    <SecHead title={t("hitThroughTitle", { name: p.name })} />
                    <p className="text-sm m-0"><ServiceLinks services={p.servicesHitThrough} lang={lang} /></p>
                </>
            )}

            {p.vulnerabilities.length > 0 && (
                <>
                    <SecHead title={t("vulnsTitle")} sub={t("vulnsSub")} />
                    <div className="umd-card px-6 py-1.5">
                        {p.vulnerabilities.map((v) => (
                            <div className="umd-memo" key={v.date + v.title}>
                                <span className="umd-mdate">{fmtDate(v.date, lang)}</span>
                                <div>
                                    <b>{v.link ? <a href={v.link} target="_blank" rel="noreferrer" className="hover:text-umd-indigo-700">{v.title}</a> : v.title}</b>
                                    <p className="whitespace-pre-line">{v.description}</p>
                                    {v.risk && <p className="whitespace-pre-line"><b className="!text-[13px]">{t("vulnRisk")} </b>{v.risk}</p>}
                                    {v.mitigation && <p className="whitespace-pre-line"><b className="!text-[13px]">{t("vulnMitigation")} </b>{v.mitigation}</p>}
                                    {v.reporter && <p className="text-umd-slate-500 !text-[12px]">{t("reportedBy", { name: v.reporter })}</p>}
                                </div>
                            </div>
                        ))}
                    </div>
                </>
            )}

        </div>
    );
}

function TermsHistory({ p, t, first }: { p: FicheProps; t: ReturnType<typeof useT>; first: boolean }) {
    const lang = p.lang;
    return (
        <div>
            <SecHead first={first} title={t("termsTitle")} sub={t("termsSub")} />
            <div className="umd-card px-6 py-1.5">
                {p.memos.map((m) => (
                    <div className="umd-memo" key={m.url}>
                        <span className="umd-mdate">{fmtDate(m.date, lang)}</span>
                        <div>
                            {m.type && <div className="mb-1"><span className="umd-chip umd-chip-neutral !text-[11px] !px-2 !py-0.5">{m.type}</span></div>}
                            <b><a href={m.url} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-umd-indigo-700">
                                {m.title}<ExternalLink aria-hidden="true" className="inline w-3.5 h-3.5 ml-1 align-[-2px]" /><span className="sr-only"> ({t("newWindow")})</span>
                            </a></b>
                            {m.desc && <p>{m.desc}</p>}
                        </div>
                    </div>
                ))}
            </div>
            <p className="text-umd-slate-600 text-xs mt-2.5">
                <a href="https://opentermsarchive.org" target="_blank" rel="noreferrer" className="underline hover:text-umd-indigo-700">
                    Open Terms Archive<ExternalLink aria-hidden="true" className="inline w-3 h-3 ml-1 align-[-1px]" /><span className="sr-only"> ({t("newWindow")})</span>
                </a>
            </p>
        </div>
    );
}

function FineCard({ f, lang, t }: { f: EnforcementFine; lang: string; t: ReturnType<typeof useT> }) {
    return (
        <div className="bg-umd-slate-50 border border-umd-slate-200 rounded-(--umd-radius-md) px-4 py-3.5 flex flex-col gap-2">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <b className="text-[15px] text-umd-slate-800">
                    {f.fine_eur === null ? t("euFinesUndisclosed") : f.fine_eur === 0 ? t("euFinesNone") : fmtEuro(f.fine_eur, lang)}
                </b>
                <span className="text-[13px] text-umd-slate-600">{f.authority}</span>
                {f.date && <span className="text-[13px] text-umd-slate-600">{fmtFineDate(f.date, lang)}</span>}
                {f.matched_on === "group" && (
                    <span className="umd-chip umd-chip-warn">{t("euFinesGroup")}</span>
                )}
            </div>
            {/* Only the short violation label: the tracker's `summary` and
                article list are untranslated English legalese, kept out of the
                fiche until a reviewed French version exists. */}
            {f.violation_type && (
                <p className="m-0 text-[13.5px] leading-relaxed text-umd-slate-600">{f.violation_type}</p>
            )}
            <div className="flex flex-wrap gap-2.5 mt-1">
                <ExtLinkBtn href={f.url} label={t("euFinesDecision")} newWindow={t("newWindow")} />
                {/* A regulator link the CLI proved dead is dropped: a 404
                    behind "Source du régulateur" is worse than no button. */}
                {f.original_source_url && !f.original_source_dead && (
                    <ExtLinkBtn href={f.original_source_url} label={t("euFinesOriginal")} newWindow={t("newWindow")} />
                )}
            </div>
        </div>
    );
}

/* Required by CC BY-NC-SA 4.0. Do not remove or collapse. */
function FinesCredit({ t }: { t: ReturnType<typeof useT> }) {
    return (
        <p className="m-0 text-[12px] text-umd-slate-600">
            {t("euFinesCredit")}{" "}
            <a href="https://www.enforcementtracker.com" target="_blank" rel="noopener noreferrer">enforcementtracker.com</a>
            {", provided by CMS — "}
            <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-NC-SA 4.0</a>
        </p>
    );
}

function TabGouv({ p, t }: { p: FicheProps; t: ReturnType<typeof useT> }) {
    const cnilFines = p.enforcementFines.filter((f) => f.country === "France");
    const cnilCards = cnilFines.filter((f) => !isFineInText(f, p.sanctionDetails));
    const euFines = p.enforcementFines.filter((f) => f.country !== "France");
    const sanctioned = p.sanctioned || cnilFines.some((f) => f.matched_on === "alias");
    const undisclosed = euFines.filter((f) => f.fine_eur === null).length;
    const groupFines = euFines.filter((f) => f.matched_on === "group").length;
    const byCountry = finesByCountry(euFines, p.lang);
    return (
        <div>
            <SecHead title={t("whoTitle")} />
            <div className="umd-card px-6 py-1.5">
                <div className="umd-cond-row"><Building2 aria-hidden="true" /><span className="umd-cond-label">{t("company")}</span><span className="umd-chip umd-chip-neutral">{p.name}</span></div>
                {p.groupName && (
                    <div className="umd-cond-row"><Network aria-hidden="true" /><span className="umd-cond-label">{t("group")}</span><span className="umd-chip umd-chip-neutral">{p.groupName}</span></div>
                )}
                {p.groupServices.length > 0 && (
                    <div className="umd-cond-row"><Layers aria-hidden="true" /><span className="umd-cond-label">{t("sameGroup")}</span><span className="text-sm text-right"><ServiceLinks services={p.groupServices} lang={p.lang} /></span></div>
                )}
                {p.countryName && (
                    <div className="umd-cond-row"><Flag aria-hidden="true" /><span className="umd-cond-label">{t("countryLabel")}</span><span className="umd-chip umd-chip-neutral">{p.countryName}</span></div>
                )}
            </div>

            <SecHead title={t("whereTitle")} sub={t("whereSub")} />
            <div className="umd-card px-6 py-5">
                {p.destinations.length > 0 && (
                    <div className="umd-dest-row">
                        {p.destinations.map((d) => (
                            <span key={d.name} className={"umd-chip " + (d.eu ? "umd-chip-safe" : "umd-chip-warn")}>{d.name}</span>
                        ))}
                    </div>
                )}
                <p className="text-umd-slate-600 text-[13px] mt-3.5 m-0">
                    {p.outsideEU ? t("outsideEUNote") : t("insideEUNote")}
                    {p.destinationsPartial ? " " + t("destPartial") : ""}
                </p>
                {p.quote && (
                    <blockquote className="umd-quotebox">
                        « {quoteLines(p.quote).map((line, i) => <Fragment key={i}>{i > 0 && <br />}{line}</Fragment>)} »
                        <cite>— {t("privacyPolicy")} {p.name}</cite>
                    </blockquote>
                )}
            </div>

            <SecHead title={t("cnilTitle")} />
            <div className="umd-card px-6 py-5 flex flex-col gap-3.5">
                {sanctioned
                    ? <span className="umd-chip umd-chip-danger w-fit"><AlertTriangle aria-hidden="true" />{t("sanctioned")}</span>
                    : <span className="umd-chip umd-chip-safe w-fit"><Check aria-hidden="true" />{t("noSanction")}</span>}
                {p.sanctionDetails && (
                    <div className="flex gap-3 items-start bg-umd-slate-50 border border-umd-slate-200 rounded-(--umd-radius-md) px-4 py-3.5">
                        <Landmark aria-hidden="true" className="w-[17px] h-[17px] text-umd-slate-500 shrink-0 mt-0.5" />
                        <div>
                            <p className="m-0 mb-1.5 text-[13.5px] font-bold text-umd-slate-800">{t("context")}</p>
                            <SanctionText text={p.sanctionDetails} linkLabel={t("sanctionRead")} newWindow={t("newWindow")} />
                        </div>
                    </div>
                )}
                {cnilCards.map((f) => <FineCard key={f.etid} f={f} lang={p.lang} t={t} />)}
                {cnilCards.length > 0 && <FinesCredit t={t} />}
            </div>

            {euFines.length > 0 && (
                <>
                    <SecHead title={t("euFinesTitle")} sub={t("euFinesSub")} />
                    <div className="umd-card px-6 py-5 flex flex-col gap-3.5">
                        <div className="umd-stat-row !grid-cols-2 sm:!grid-cols-3">
                            <div className="umd-stat accent">
                                <b>{fmtEuro(euFines.reduce((sum, f) => sum + (f.fine_eur ?? 0), 0), p.lang)}</b>
                                <span>{t("euFinesTotal")}</span>
                            </div>
                            <div className="umd-stat">
                                <b>{euFines.length}</b>
                                <span>{t("euFinesCount")}</span>
                            </div>
                            {byCountry.length > 0 && (
                                <div className="umd-stat">
                                    <b className="!text-[22px]">{byCountry[0].country}</b>
                                    <span>{t("euFinesTopCountry")}</span>
                                </div>
                            )}
                        </div>
                        {byCountry.length > 1 && (
                            <p className="m-0 text-[13px] text-umd-slate-600">
                                <b>{t("euFinesCountries")}</b>{" "}
                                {byCountry.map((c) => t("euFinesCountryCount", { c: c.country, n: c.n })).join(" · ")}
                            </p>
                        )}
                        {(groupFines > 0 || undisclosed > 0) && (
                            <p className="m-0 text-[13px] text-umd-slate-600">
                                {[
                                    groupFines > 0 ? t("euFinesGroupNote", { n: groupFines }) : null,
                                    undisclosed > 0 ? t(undisclosed > 1 ? "euFinesNoAmountNotePlural" : "euFinesNoAmountNote", { n: undisclosed }) : null,
                                ].filter(Boolean).join(" ")}
                            </p>
                        )}

                        {euFines.map((f) => <FineCard key={f.etid} f={f} lang={p.lang} t={t} />)}
                        <FinesCredit t={t} />
                    </div>
                </>
            )}
        </div>
    );
}

// Strip residual markdown emphasis (**bold**, _italic_) from stored verbatim quotes.
function cleanQuote(q: string): string {
    return q.replace(/[*_`]/g, "").replace(/\s+/g, " ").trim();
}

function TabDonnees({ a, lang, focus, keyQuotes, history = [], name, t }: {
    a: FicheAnalysis; lang: string; focus: string;
    keyQuotes?: KeyQuoteEntry | null; history?: PolicyChange[]; name: string; t: ReturnType<typeof useT>;
}) {
    const [policy, setPolicy] = useState<PolicyText | null>(null);
    const [policyEn, setPolicyEn] = useState<PolicyText | null>(null);
    const [shown, setShown] = useState<{ quote: string; span: [number, number] | null; en: boolean } | null>(null);
    const enSha = lang === "fr" ? null : keyQuotes?.en?.text_sha256;
    useEffect(() => {
        loadPolicyText(a.slug, a.source?.content_sha256 || "").then(setPolicy);
    }, [a.slug, a.source?.content_sha256]);
    useEffect(() => {
        if (enSha) loadPolicyText(`${a.slug}.en`, enSha).then(setPolicyEn);
    }, [a.slug, enSha]);
    // Analysis quotes (data inventory) only exist in the French text.
    const show = (quote: string) => setShown({ quote, span: null, en: false });
    const showKey = (q: KeyQuote) => (policyEn && q.quote_en
        ? setShown({ quote: q.quote_en, span: null, en: true }) : show(q.quote));
    const isShown = (q: KeyQuote) => shown?.quote === q.quote || (!!q.quote_en && shown?.quote === q.quote_en);
    const paneText = (shown ? shown.en : Boolean(enSha)) && policyEn ? policyEn : policy;
    const activeSpan = paneText && shown ? resolveSpan(shown, paneText.text) : null;
    const quoteFocus = /^quote\/(\d+)$/.exec(focus);
    useEffect(() => {
        const q = quoteFocus && keyQuotes?.quotes[Number(quoteFocus[1])];
        if (q) showKey(q);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [focus, policyEn]);

    const quoteCount = keyQuotes?.quotes.length ?? 0;
    const shownIdx = Math.max(0, keyQuotes?.quotes.findIndex(isShown) ?? 0);
    const step = (d: number) => {
        const i = shown ? (shownIdx + d + quoteCount) % quoteCount : 0;
        showKey(keyQuotes!.quotes[i]);
    };

    // On a phone the pane sits under the quotes, so the button has to bring it into view.
    const revealPaneOnPhone = () => {
        const pane = document.getElementById("policy-pane");
        if (!pane || window.matchMedia("(min-width: 1024px)").matches) return;
        window.scrollTo({ top: pane.getBoundingClientRect().top + window.scrollY - 88 });
    };

    const quotesBlock = (keyQuotes || history.length > 0) && (<>
        {keyQuotes && <KeyQuotesSection entry={keyQuotes} name={name} lang={lang} t={t}
            action={(q, i) => policy && (
                <button type="button" className={"umd-btn umd-btn-sm w-fit " + (isShown(q) ? "umd-btn-primary" : "umd-btn-outline")}
                    aria-pressed={isShown(q)} onClick={() => { showKey(q); revealPaneOnPhone(); }} id={`quote-${i}`}>
                    <FileText aria-hidden="true" />{t("keyQuotesShow")}
                </button>
            )} />}
        <PolicyHistory changes={history} lang={lang} />
    </>);
    // Mobile: the quotes come first and the text pane follows in the flow. Docked at the
    // bottom it kept 42% of a phone screen over the quotes. Desktop: the pane sticks under
    // the site header (76px).
    const withPolicy = (content: React.ReactNode) => !paneText ? content : (
        <div className="grid gap-6 lg:grid-cols-2 items-start [--pane-top:auto] [--pane-bottom:auto] [--pane-h:70svh] lg:[--pane-top:84px] lg:[--pane-bottom:auto] lg:[--pane-h:calc(100vh-110px)]">
            <PolicySourcePane id="policy-pane" text={paneText.text} activeSpan={activeSpan} matchesAnalysis={paneText.matchesAnalysis} lang={lang === "fr" ? "fr" : "en"}
                toolbar={quoteCount > 1 && (
                    <span className="ml-auto flex items-center gap-1 text-[12px] text-umd-slate-600">
                        <button type="button" className="umd-btn umd-btn-sm umd-btn-outline" aria-label={t("keyQuotesPrev")} onClick={() => step(-1)}>
                            <ArrowLeft aria-hidden="true" />
                        </button>
                        <span aria-live="polite">{t("keyQuotesPage", { i: String(shownIdx + 1), n: String(quoteCount) })}</span>
                        <button type="button" className="umd-btn umd-btn-sm umd-btn-outline" aria-label={t("keyQuotesNext")} onClick={() => step(1)}>
                            <ArrowRight aria-hidden="true" />
                        </button>
                    </span>
                )} />
            <div className="min-w-0 order-first lg:order-none">{content}</div>
        </div>
    );
    return withPolicy(quotesBlock);
}

/** The key quotes, with the provenance a reader can check: date verified, archive. */
function KeyQuotesSection({ entry, name, lang, action, t }: {
    entry: KeyQuoteEntry; name: string; lang: string;
    action: (q: KeyQuoteEntry["quotes"][number], i: number) => React.ReactNode;
    t: ReturnType<typeof useT>;
}) {
    const checked = entry.live_check?.at;
    const impact = entry.usage?.impact;
    const range = ([min, max]: number[]) => `${Math.round(min * 1000)}–${Math.round(max * 1000)}`;
    return (
        <section className="mb-7">
            <SecHead first title={t("keyQuotesTitle")} sub={t("keyQuotesSub", { n: name })} />
            <div className="flex flex-col gap-3">
                {entry.quotes.map((q, i) => <KeyQuoteCard key={i} q={q} name={name} lang={lang} action={action(q, i)} />)}
            </div>
            <p className="text-[12px] text-umd-slate-600 mt-2.5 m-0">{keyQuotesCredit(entry, lang)}</p>
            {entry.archive_url && checked && (
                <p className="text-[12px] text-umd-slate-600 mt-1 m-0">
                    <a href={entry.archive_url} rel="noopener noreferrer" target="_blank">{t("keyQuotesArchive", { d: fmtDate(checked, lang) })}</a>
                </p>
            )}
            {impact && (
                <p className="text-[12px] text-umd-slate-600 mt-1 m-0">
                    {t("keyQuotesImpact", { wh: range(impact.energy_kwh), co2: range(impact.gwp_kgco2eq) })}
                </p>
            )}
        </section>
    );
}

/* Fiche quotes were pasted with HTML breaks (`<br>`), real newlines or a mistyped `/n`;
   React prints all three as text. */
function quoteLines(quote: string) {
    return quote.split(/\s*(?:<br\s*\/?>|\n|\/n(?=[A-ZÀ-Ý]))\s*/).filter(Boolean);
}

/* ---------- Shell ---------- */

type LabChange = NonNullable<FicheApkLab>["changes"][number];

export type FicheContributor = { name: string; roles: ("create" | "update" | "review")[] };

/** Second-level content: closed by default, native so it works without JS and with a keyboard. */
function Fold({ summary, children }: { summary: string; children: React.ReactNode }) {
    return (
        <details className="group mt-4">
            <summary className="cursor-pointer list-none inline-flex items-center gap-1.5 text-[14px] font-semibold text-umd-indigo-700 [&::-webkit-details-marker]:hidden">
                <ChevronDown aria-hidden="true" className="w-4 h-4 transition-transform group-open:rotate-180" />
                {summary}
            </summary>
            <div className="mt-4">{children}</div>
        </details>
    );
}

export default function FicheAvancee({ tab = "ess", ...p }: FicheProps & { tab?: FicheTabId }) {
    const t = useT(p.lang);
    const router = useRouter();
    const [focus, setFocus] = useState("");
    const lang = p.lang;
    /* No usable extraction means no verdict to show: hide the analysis rather
       than dedicating a tab to explaining that nothing could be read. */
    const analysis = p.analysis && !analysisExtractionFailed(p.analysis) ? p.analysis : null;
    const policyAnalysedAt = [p.keyQuotes?.created_at, p.keyQuotes?.updated_at, p.policyHistory?.[0]?.created_at]
        .filter((d): d is string => Boolean(d)).sort().at(-1);
    const finesRetrievedAt = p.enforcementFines.map((f) => f.retrieved_at).filter(Boolean).sort().pop();

    const tabIds = ficheTabIds(p);
    const tabHref = (id: FicheTabId) => (tabIds.includes(id) ? ficheHref(lang, p.slug, id) : null);
    const counts: Partial<Record<FicheTabId, number>> = { tech: p.perms.length, fuites: p.breaches.length };

    /* The hash names one quote inside a tab (`#signal/1`). Links published before
       tabs had their own URL carry the tab in the hash too (`#donnees/signal/1`):
       moved to the tab page. Read after mount: no hash exists at export time. */
    useEffect(() => {
        const hash = decodeURIComponent(window.location.hash.slice(1));
        const [head, ...item] = hash.split("/");
        const legacy = tab === "ess" && head !== "ess" ? tabHref(head as FicheTabId) : null;
        if (legacy) router.replace(legacy + (item.length ? `#${item.join("/")}` : ""), { scroll: false });
        else setFocus(hash);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const tabsRef = useRef<HTMLElement>(null);
    useActiveTabInView(tabsRef, ".umd-ftab.active", tab);

    /* `w-full` is load-bearing: this is a flex item of the layout's column
       container, and without an explicit width the tab strip's max-content
       width sizes the whole page, which then scrolls sideways. */
    return (
        <div className={"w-full mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-16 " + (tab === "donnees" ? "max-w-7xl" : "max-w-5xl")}>
            <Link href={lang === "fr" ? "/liste-applications" : "/list-app"} className="umd-btn umd-btn-ghost umd-btn-sm !pl-1.5 mb-5">
                <ArrowLeft aria-hidden="true" />{t("back")}
            </Link>

            {/* Hero */}
            <div className="flex items-center gap-4.5 flex-wrap">
                {p.logo && (
                    <span className="w-[62px] h-[62px] rounded-[14px] border border-umd-slate-200 bg-white flex items-center justify-center shrink-0 overflow-hidden">
                        <Image src={p.logo} alt="" width={62} height={62} className="object-contain p-1.5" unoptimized />
                    </span>
                )}
                <div className="flex-1 min-w-55">
                    <h1 className="umd-heading-1 !text-[33px]">{p.name}</h1>
                    <p className="text-umd-slate-600 text-[14.5px] m-0 mt-1">
                        {[p.countryName, p.groupName ? `${t("group")} ${p.groupName}` : null].filter(Boolean).join(" · ")}
                    </p>
                </div>
            </div>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-y border-umd-slate-200 py-1.5 text-[13px] text-umd-slate-600">
                <span>
                    {p.lastChangeAt && t("lastUpdateOn", { d: fmtDate(p.lastChangeAt, lang) })}
                    {p.apk?.versionAnalysed && ` · ${t("appVersion", { v: p.apk.versionAnalysed })}`}
                </span>
                <UsefulCounter slug={p.slug} lang={lang} />
            </div>

            {/* Onglets */}
            <nav ref={tabsRef} className="umd-ftabs mt-7" aria-label={p.name}>
                {tabIds.map((id) => (
                    <Link key={id} href={ficheHref(lang, p.slug, id)} scroll={false}
                        aria-current={tab === id ? "page" : undefined}
                        className={"umd-ftab" + (tab === id ? " active" : "")}>
                        {FICHE_TAB_LABELS[id][lang === "fr" ? "fr" : "en"]}
                        {counts[id] ? <span className="umd-tcount">{counts[id]}</span> : null}
                    </Link>
                ))}
            </nav>

            <div className="pt-7">
                {tab === "ess" && <TabEssentiel p={p} t={t} tabHref={tabHref} />}
                {tab === "tech" && <TabTech p={p} t={t} />}
                {tab === "droits" && <TabDroits p={p} t={t} />}
                {tab === "fuites" && <TabFuites p={p} t={t} />}
                {tab === "fuites" && <TabGouv p={p} t={t} />}
                {tab === "donnees" && analysis && hasPolicyAnalysis(p) && <TabDonnees a={analysis} lang={lang} focus={focus} keyQuotes={p.keyQuotes} history={p.policyHistory} name={p.name} t={t} />}
                {tab === "donnees" && p.memos.length > 0 && <TermsHistory p={p} t={t} first={!hasPolicyAnalysis(p)} />}
            </div>

            {p.notes && (
                <section className="mt-7">
                    <SecHead title={t("notesTitle")} sub={t("notesSub")} />
                    <div className="umd-card px-6 py-5 flex flex-col gap-3.5">
                        {p.notes.split(/\n{2,}/).map((para, i) => (
                            <p key={i} className="m-0 text-[14px] leading-relaxed text-umd-slate-700">{para}</p>
                        ))}
                    </div>
                </section>
            )}

            {p.contributors.length > 0 && (
                <Fold summary={t(p.contributors.length > 1 ? "contributorsP" : "contributors", { n: p.contributors.length })}>
                    <ul className="grid grid-cols-2 sm:grid-cols-3 gap-2 m-0 p-0 list-none">
                        {p.contributors.map((c) => (
                            <li key={c.name} className="umd-card px-4 py-3 flex flex-col gap-0.5">
                                <b className="text-[13.5px] break-words">{c.name}</b>
                                <span className="text-umd-slate-600 text-[12.5px]">{c.roles.map((r) => t(`role_${r}`)).join(" · ")}</span>
                            </li>
                        ))}
                    </ul>
                </Fold>
            )}

            {/* Metadata */}
            <div className="umd-meta-strip">
                {p.createdAt && <span><History aria-hidden="true" />{t("createdOn", { d: fmtDate(p.createdAt, lang), b: p.createdBy || "—" })}</span>}
                {p.updatedAt && <span><History aria-hidden="true" />{t("updatedOn", { d: fmtDate(p.updatedAt, lang), b: p.updatedBy || "—" })}</span>}
                {p.apk?.reportDate && (
                    <span><Database aria-hidden="true" />{t(p.apk.analyzer === "exodus" ? "techSource" : "labSource", {
                        d: fmtDate(p.apk.reportDate, lang),
                        v: p.apk.versionAnalysed || "—",
                    })}</span>
                )}
                {/* Third-party data is a snapshot, not a live feed: the date it was
                    pulled belongs next to the editorial dates. */}
                {finesRetrievedAt && (
                    <span><Landmark aria-hidden="true" />{t("finesSource", { d: fmtDate(finesRetrievedAt, lang) })}</span>
                )}
                {policyAnalysedAt && (
                    <span><FileText aria-hidden="true" />{t("policyAnalysedOn", { d: fmtDate(policyAnalysedAt, lang) })}</span>
                )}
            </div>
        </div>
    );
}
