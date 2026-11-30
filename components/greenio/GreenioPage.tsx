"use client";

import Link from "next/link";
import { useState } from "react";
import { Download } from "lucide-react";

const SUBSCRIBE_URL = "https://fif.les-enovateurs.com/newsletter/subscribe";
const SLIDES_URL = "/greenio/greenio-2026-ia-sobre.pdf";

const T = {
    fr: {
        pill: "Green IO Paris 2026",
        title: "Une IA sobre qui doit tout prouver",
        lead: "Merci d'être venu·e. Voici les slides, et de quoi garder le contact.",
        slides: "Télécharger les slides (PDF)",
        newsTitle: "La newsletter du numérique sobre, éthique et inclusif",
        newsText: "Chaque mois, un condensé des infos et ressources à ne pas manquer, soigneusement sélectionnées par notre rédaction : les dernières actus du média et d'Unlock My Data, et l'action du mois. Rejoignez la communauté !",
        email: "Votre adresse e-mail",
        submit: "M'inscrire",
        sending: "Envoi…",
        ok: "C'est presque fini : confirmez votre inscription dans l'e-mail que vous allez recevoir.",
        consent: "Votre adresse sert uniquement à envoyer la newsletter des e-novateurs. Une confirmation vous est demandée par e-mail, et chaque envoi contient un lien de désinscription.",
        privacy: "Notre politique de confidentialité",
        privacyHref: "/politique-confidentialite",
        unknownError: "L'inscription n'a pas abouti. Réessayez dans un instant.",
        contribute: "Envie de lire des politiques avec nous ?",
        contributeCta: "Contribuer",
        contributeHref: "/contribuer",
    },
};

type Status = { kind: "idle" | "sending" | "ok" } | { kind: "error"; message: string };

export default function GreenioPage() {
    const t = T.fr;
    const [email, setEmail] = useState("");
    const [status, setStatus] = useState<Status>({ kind: "idle" });

    async function subscribe(e: React.FormEvent) {
        e.preventDefault();
        setStatus({ kind: "sending" });
        try {
            const res = await fetch(SUBSCRIBE_URL, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email, reason: "greenio" }),
            });
            const body = await res.json().catch(() => ({}));
            if (res.ok) {
                setStatus({ kind: "ok" });
                return;
            }
            setStatus({ kind: "error", message: body.error || t.unknownError });
        } catch {
            setStatus({ kind: "error", message: t.unknownError });
        }
    }

    return (
        <main className="max-w-2xl mx-auto px-4 py-12">
            <p className="font-mono text-sm text-umd-indigo-600 mb-3">{t.pill}</p>
            <h1 className="text-4xl font-bold mb-4">{t.title}</h1>
            <p className="umd-lead-text mb-8">{t.lead}</p>

            <a href={SLIDES_URL} className="umd-btn umd-btn-primary mb-12" download>
                <Download aria-hidden="true" /> {t.slides}
            </a>

            <section aria-labelledby="newsletter-title" className="border-t border-slate-200 pt-8 mb-12">
                <h2 id="newsletter-title" className="text-2xl font-bold mb-2">{t.newsTitle}</h2>
                <p className="mb-5">{t.newsText}</p>
                {status.kind === "ok" ? (
                    <p role="status" className="font-semibold text-green-700">{t.ok}</p>
                ) : (
                    <form onSubmit={subscribe} className="flex flex-col sm:flex-row gap-3">
                        <label htmlFor="greenio-email" className="sr-only">{t.email}</label>
                        <input
                            id="greenio-email"
                            type="email"
                            required
                            autoComplete="email"
                            placeholder={t.email}
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className="flex-1 rounded-lg border border-slate-300 px-4 py-3"
                        />
                        <button type="submit" className="umd-btn umd-btn-primary" disabled={status.kind === "sending"}>
                            {status.kind === "sending" ? t.sending : t.submit}
                        </button>
                    </form>
                )}
                {status.kind === "error" && <p role="alert" className="mt-3 text-red-700">{status.message}</p>}
                <p className="mt-4 text-sm text-slate-600">
                    {t.consent} <Link href={t.privacyHref} className="underline">{t.privacy}</Link>
                </p>
            </section>

            <p>
                {t.contribute} <Link href={t.contributeHref} className="underline font-semibold">{t.contributeCta}</Link>
            </p>
        </main>
    );
}
