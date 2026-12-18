"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";

// 404.html is one static file: only the browser knows which /app/<package id> was asked for.
export default function NotAnalysedApp({ children }: { children: ReactNode }) {
    const [id, setId] = useState<string | null>(null);

    useEffect(() => {
        setId(window.location.pathname.match(/^\/app\/([^/]+)/)?.[1] ?? null);
    }, []);

    if (!id) return children;

    return (
        <section lang="fr" className="max-w-xl">
            <h1 className="umd-heading-1 mb-3">Cette appli n&apos;est pas encore analysée</h1>
            <p className="umd-lead mb-6">
                Aucune fiche ne correspond au paquet <code>{id}</code>.
                Vous pouvez la proposer, ou chercher le service dans le catalogue.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
                <Link href="/contribuer/nouvelle-fiche" className="umd-btn umd-btn-primary">Nouvelle fiche</Link>
                <Link href="/liste-applications" className="umd-btn umd-btn-outline">Catalogue des applications</Link>
            </div>
        </section>
    );
}
