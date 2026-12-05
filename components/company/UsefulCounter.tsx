"use client";

import { useEffect, useState } from "react";
import { ThumbsUp } from "lucide-react";

const T = {
    fr: {
        ask: "Fiche utile ?",
        thanked: "Merci !",
        label: "Fiche utile ? Remerciez les bénévoles qui l'ont rédigée",
    },
    en: {
        ask: "Useful page?",
        thanked: "Thanks!",
        label: "Useful page? Thank the volunteers who wrote it",
    },
};

/** Thanks are counted server-side but not shown: low numbers would discourage more than encourage. */
export default function UsefulCounter({ slug, lang }: { slug: string; lang: string }) {
    const t = T[lang === "en" ? "en" : "fr"];
    const storageKey = `useful:${slug}`;
    const [voted, setVoted] = useState(false);

    useEffect(() => {
        try {
            setVoted(localStorage.getItem(storageKey) === "1");
        } catch {}
    }, [storageKey]);

    async function vote() {
        setVoted(true);
        try {
            const r = await fetch(`/api/useful/${slug}`, { method: "POST" });
            if (!r.ok) throw new Error(String(r.status));
            try {
                localStorage.setItem(storageKey, "1");
            } catch {}
        } catch {
            setVoted(false);
        }
    }

    return (
        <button
            type="button"
            onClick={vote}
            disabled={voted}
            title={t.label}
            className="umd-btn umd-btn-ghost umd-btn-sm disabled:cursor-default"
        >
            <ThumbsUp aria-hidden="true" fill={voted ? "currentColor" : "none"} />
            {voted ? t.thanked : t.ask}
        </button>
    );
}
