"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";

const T = {
    fr: {
        title: "Cette appli n'est pas encore analysée",
        lead: "Aucune fiche ne correspond au paquet",
        next: "Vous pouvez la proposer, ou chercher le service dans le catalogue.",
        newFiche: "Nouvelle fiche", newFicheHref: "/contribuer/nouvelle-fiche",
        catalog: "Catalogue des applications", catalogHref: "/liste-applications",
    },
    en: {
        title: "This app has not been analysed yet",
        lead: "No fiche matches the package",
        next: "You can suggest it, or look for the service in the catalogue.",
        newFiche: "New fiche", newFicheHref: "/contribute/new-form",
        catalog: "App directory", catalogHref: "/list-app",
    },
};

// 404.html is one static file: only the browser knows which /app/<package id> was asked for.
// A known package with an unknown tab never lands here: every tab URL is exported.
export default function NotAnalysedApp({ children }: { children: ReactNode }) {
    const [match, setMatch] = useState<RegExpMatchArray | null>(null);

    useEffect(() => {
        setMatch(window.location.pathname.match(/^(\/en)?\/app\/([^/]+)/));
    }, []);

    if (!match) return children;
    const lang = match[1] ? "en" : "fr";
    const t = T[lang];

    return (
        <section lang={lang} className="max-w-xl">
            <h1 className="umd-heading-1 mb-3">{t.title}</h1>
            <p className="umd-lead mb-6">{t.lead} <code>{match[2]}</code>. {t.next}</p>
            <div className="flex flex-wrap justify-center gap-3">
                <Link href={t.newFicheHref} className="umd-btn umd-btn-primary">{t.newFiche}</Link>
                <Link href={t.catalogHref} className="umd-btn umd-btn-outline">{t.catalog}</Link>
            </div>
        </section>
    );
}
