import fs from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import Link from "next/link";
import services from "@/public/data/services.json";

type Props = { params: Promise<{ id: string }> };

// Stable entry point for Android tools (PCAPdroid): /app/<package id> → the app's fiche.
// The site is a static export: no server redirect, and redirect() only acts once the JS
// has loaded. Each known package gets a page with a meta refresh instead; any other
// package falls through to 404.html (app/not-found.tsx).
export const dynamicParams = false;

const SLUG_BY_PACKAGE = new Map(services.flatMap(({ slug }) => {
    const fiche = path.join(process.cwd(), "public/data/manual", `${slug}.json`);
    const id = fs.existsSync(fiche) && JSON.parse(fs.readFileSync(fiche, "utf8")).playstore?.id;
    return id ? [[id as string, slug]] : [];
}));

export function generateStaticParams() {
    return [...SLUG_BY_PACKAGE.keys()].map((id) => ({ id }));
}

const ficheHref = (id: string) => `/liste-applications/${SLUG_BY_PACKAGE.get(id)}/`;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    return { alternates: { canonical: ficheHref((await params).id) }, robots: { index: false } };
}

export default async function AppByPackagePage({ params }: Props) {
    const href = ficheHref((await params).id);
    return (
        <div className="container mx-auto px-4 py-24 text-center">
            <meta httpEquiv="refresh" content={`0;url=${href}`} />
            <Link href={href} className="umd-btn umd-btn-primary">Voir la fiche</Link>
        </div>
    );
}
