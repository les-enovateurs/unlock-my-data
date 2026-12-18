import fs from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import services from "@/public/data/services.json";
import Manual, { ficheTabMetadata, ficheTabStaticParams } from "@/components/company/manual";
import type { FicheTabId } from "@/components/company/ficheTabs";
import { ficheMetadata } from "@/lib/metadata";

// Stable entry point for Android tools (PCAPdroid): /app/<package id>[/<tab>] shows the
// app's fiche in place, so the partner's URL stays in the address bar. Canonical points
// at the fiche. Unknown packages fall through to 404.html (components/NotAnalysedApp).

type Lang = "fr" | "en";
export type AppTab = Exclude<FicheTabId, "ess">;
type Tab = AppTab;
export const APP_TABS: Tab[] = ["tech", "droits", "fuites", "donnees"];

const SLUG_BY_PACKAGE = new Map(services.flatMap(({ slug }) => {
    const fiche = path.join(process.cwd(), "public/data/manual", `${slug}.json`);
    const id = fs.existsSync(fiche) && JSON.parse(fs.readFileSync(fiche, "utf8")).playstore?.id;
    return id ? [[id as string, slug]] : [];
}));

const slugOf = (id: string) => SLUG_BY_PACKAGE.get(id)!;

export const appStaticParams = () => [...SLUG_BY_PACKAGE.keys()].map((id) => ({ id }));

// Every tab URL exists for every package, so the partner can link blindly: a tab the
// fiche does not have shows the fiche root instead of a 404.
export const appTabStaticParams = () =>
    appStaticParams().flatMap(({ id }) => APP_TABS.map((tab) => ({ id, tab })));

async function hasTab(slug: string, tab: Tab) {
    return (await ficheTabStaticParams(slug)).some((p) => p.tab === tab);
}

export async function appMetadata(lang: Lang, id: string, tab?: Tab): Promise<Metadata> {
    const slug = slugOf(id);
    return tab && await hasTab(slug, tab) ? ficheTabMetadata(slug, tab, lang) : ficheMetadata(lang, slug);
}

export async function AppFiche({ lang, id, tab }: { lang: Lang; id: string; tab?: Tab }) {
    const slug = slugOf(id);
    return <Manual slug={slug} lang={lang} tab={tab && await hasTab(slug, tab) ? tab : undefined} />;
}
