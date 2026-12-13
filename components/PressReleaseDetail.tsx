"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download, ExternalLink, Megaphone, Check, Link as LinkIcon, Mail, Printer } from "lucide-react";
import { PUBLISHED_RELEASES, getRelease, type PressBlock, type PressReleaseContent } from "@/data/pressReleases";

type Lang = "fr" | "en";

const PRESS_EMAIL = "presse@les-enovateurs.com";

const BOILER = {
    fr: "Unlock My Data est une plateforme citoyenne et open source, portée par l'association les e-novateurs, qui rend transparentes les pratiques de données des services numériques. Sa communauté de bénévoles a analysé plus d'une centaine de services (traceurs, politiques de confidentialité, fuites connues) et propose des outils concrets pour comparer les alternatives et exercer ses droits RGPD.",
    en: "Unlock My Data is a citizen-led, open-source platform run by the non-profit les e-novateurs that makes the data practices of digital services transparent. Its community of volunteers has analysed more than a hundred services (trackers, privacy policies, known breaches) and offers concrete tools to compare ethical alternatives and exercise GDPR rights.",
};

const T = {
    fr: {
        back: "Espace presse",
        flag: "Pour diffusion immédiate",
        read: "Lecture",
        dateline: (loc: string, date: string) => `${loc}, le ${date} — `,
        boilerTitle: "À propos d'Unlock My Data",
        correction: (d: string) => `Rectificatif du ${d}`,
        end: "— FIN —",
        pdf: "Télécharger en PDF",
        print: "Imprimer / PDF",
        copyText: "Copier le texte",
        copied: "Copié",
        share: "Partager",
        copyLink: "Copier le lien",
        byEmail: "Par e-mail",
        printAria: "Imprimer",
        assetsTitle: "Données et graphiques",
        assetsNote: "Graphiques libres de reprise. Les tableaux portent chaque chiffre avec son numérateur, son dénominateur et sa méthode.",
        contactTitle: "Contact presse",
        contactDelay: "Réponse sous 48 h ouvrées",
        others: "Autres communiqués",
        basePath: "/presse",
        newWindow: "nouvelle fenêtre",
    },
    en: {
        back: "Press room",
        flag: "For immediate release",
        read: "Read",
        dateline: (loc: string, date: string) => `${loc}, ${date} — `,
        boilerTitle: "About Unlock My Data",
        correction: (d: string) => `Correction, ${d}`,
        end: "— END —",
        pdf: "Download as PDF",
        print: "Print / PDF",
        copyText: "Copy the text",
        copied: "Copied",
        share: "Share",
        copyLink: "Copy the link",
        byEmail: "By email",
        printAria: "Print",
        assetsTitle: "Data and charts",
        assetsNote: "Charts free to reuse. The tables carry every figure with its numerator, denominator and method.",
        contactTitle: "Press contact",
        contactDelay: "Reply within 48 business hours",
        others: "Other releases",
        basePath: "/press",
        newWindow: "new window",
    },
} as const;

/** `**…**` → bold, `[label](/path)` → internal link, `[label](https://…)` →
 *  external link, used to point a figure at the decision it comes from,
 *  `[¹](#id)` → jump to the paragraph carrying that `id` (footnotes).
 *  Paragraphs are plain strings in pressReleases.ts, so this is the only
 *  inline markup they accept. */
/** French typography: a non-breaking space keeps « and » glued to the quoted
 *  words, and ; : ? ! to the word before, so none of them wraps alone. */
const glue = (text: string) => text.replace(/« /g, "«\u00a0").replace(/ ([»:;?!])/g, "\u00a0$1");

function withEmphasis(text: string, newWindow: string) {
    return glue(text).split(/(\*\*.+?\*\*|\[[^\]]+\]\((?:\/|#|https:\/\/)[^)]*\))/g).map((chunk, i) => {
        const bold = chunk.match(/^\*\*(.+)\*\*$/);
        if (bold) return <strong key={i} className="font-semibold text-umd-slate-900">{bold[1]}</strong>;
        const link = chunk.match(/^\[([^\]]+)\]\(((?:\/|#|https:\/\/)[^)]*)\)$/);
        if (!link) return chunk;
        const [, label, href] = link;
        if (href.startsWith("#")) return <a key={i} href={href} className="no-underline hover:text-umd-indigo-800">{label}</a>;
        // The icon is glued to the last word, otherwise it wraps alone onto the next line.
        const cut = label.lastIndexOf(" ") + 1;
        // Every link opens a new tab so the reader keeps their place in the release.
        return (
            <a key={i} href={href} target="_blank" rel="noopener noreferrer" className="underline hover:text-umd-indigo-800">
                {label.slice(0, cut)}
                <span className="whitespace-nowrap">
                    {label.slice(cut)}
                    {!href.startsWith("/") && <ExternalLink className="ml-0.5 inline h-3.5 w-3.5 align-[-0.1em]" aria-hidden="true" />}
                </span>
                <span className="sr-only">({newWindow})</span>
            </a>
        );
    });
}

function PartBar({ n, of }: { n: number; of: number }) {
    return (
        <div
            role="img"
            aria-label={`${n} / ${of}`}
            className="mx-auto mt-3 h-2 w-full max-w-[10rem] overflow-hidden rounded-full bg-umd-slate-200 [print-color-adjust:exact]"
        >
            <div className="h-full rounded-full bg-umd-indigo-600" style={{ width: `${(n / of) * 100}%` }} />
        </div>
    );
}

function Block({ b, newWindow }: { b: PressBlock; newWindow: string }) {
    if (b.type === "h2") return <h2 className="umd-heading-3 mb-3 mt-8 text-xl">{b.text}</h2>;
    if (b.type === "quote") {
        return (
            <blockquote className="my-6 border-l-4 border-umd-indigo-300 pl-5">
                <p className="text-lg italic leading-relaxed text-umd-slate-700">{glue(`« ${b.text} »`)}</p>
                <cite className="mt-2 block text-sm not-italic text-umd-slate-500">{b.cite}</cite>
            </blockquote>
        );
    }
    if (b.type === "figure") {
        return (
            <figure className="my-6">
                <img src={b.src} alt={b.alt} className="umd-card w-full p-3" loading="lazy" />
                {(b.caption || b.dataHref) && (
                    <figcaption className="mt-2 text-xs leading-snug text-umd-slate-500">
                        {b.caption}
                        {b.dataHref && (
                            <>
                                {b.caption ? " — " : ""}
                                <a href={b.dataHref} className="underline hover:text-umd-indigo-800">
                                    données
                                </a>
                            </>
                        )}
                    </figcaption>
                )}
            </figure>
        );
    }
    if (b.type === "list") {
        return (
            <ul className="mb-4 ml-1 list-none space-y-2">
                {b.items.map((it) => (
                    <li key={it} className="relative pl-5 leading-relaxed text-umd-slate-700 before:absolute before:left-0 before:top-[0.55em] before:h-1.5 before:w-1.5 before:rounded-full before:bg-umd-indigo-600">
                        {withEmphasis(it, newWindow)}
                    </li>
                ))}
            </ul>
        );
    }
    if (b.type === "stats") {
        return (
            <div className="my-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
                {b.items.map((it) => (
                    <div key={it.l} className="umd-card p-4 text-center">
                        <div className="data text-3xl font-bold leading-none text-umd-indigo-800">{it.v}</div>
                        {it.part && <PartBar {...it.part} />}
                        <div className="mt-2 text-xs leading-snug text-umd-slate-500">{it.l}</div>
                    </div>
                ))}
            </div>
        );
    }
    return <p id={b.id} className={`mb-4 scroll-mt-32 leading-relaxed ${b.id ? "text-sm" : ""} ${b.lead ? "text-lg text-umd-slate-800" : "text-umd-slate-700"}`}>{withEmphasis(b.text, newWindow)}</p>;
}

function CopyButton({ text, label, copied }: { text: string; label: string; copied: string }) {
    const [done, setDone] = useState(false);
    return (
        <button
            type="button"
            className="umd-btn umd-btn-outline umd-btn-sm justify-center"
            onClick={() => {
                if (navigator.clipboard) navigator.clipboard.writeText(text);
                setDone(true);
                window.setTimeout(() => setDone(false), 1800);
            }}
        >
            {done ? <><Check className="h-4 w-4" aria-hidden="true" />{copied}</> : label}
        </button>
    );
}

export default function PressReleaseDetail({ slug, lang = "fr" }: { slug: string; lang?: Lang }) {
    const release = getRelease(slug);
    const t = T[lang];

    if (!release) {
        return (
            <div className="mx-auto max-w-3xl px-6 py-24 text-center">
                <p className="text-umd-slate-500">{lang === "fr" ? "Communiqué introuvable." : "Release not found."}</p>
                <Link href={t.basePath} className="umd-btn umd-btn-outline umd-btn-sm mt-4 inline-flex">
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />{t.back}
                </Link>
            </div>
        );
    }

    const c: PressReleaseContent = release[lang];
    const others = PUBLISHED_RELEASES.filter((r) => r.slug !== release.slug).slice(0, 2);

    // Les pièces téléchargeables sont déduites des figures du corps plutôt que
    // listées à la main : une figure ajoutée apporte son graphique et son tableau
    // sans qu'on pense à mettre la barre latérale à jour.
    const assets = Array.from(
        new Map(
            c.body
                .filter((b): b is Extract<PressBlock, { type: "figure" }> => b.type === "figure")
                .flatMap((b) => [b.src, b.dataHref])
                .filter((href): href is string => Boolean(href))
                .map((href) => [href, { href, label: href.split("/").pop() ?? href }]),
        ).values(),
    );

    const copyLink = () => {
        if (navigator.clipboard && typeof window !== "undefined") navigator.clipboard.writeText(window.location.href);
    };
    const handlePdf = () => {
        if (release.pdf) window.open(release.pdf, "_blank");
        else window.print();
    };

    return (
        <div className="bg-white text-umd-slate-900">
            <div className="mx-auto max-w-7xl px-6 pt-6 print:hidden">
                <Link href={t.basePath} className="umd-btn umd-btn-ghost umd-btn-sm inline-flex">
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />{t.back}
                </Link>
            </div>

            <div className="mx-auto grid max-w-7xl gap-10 px-6 py-10 lg:grid-cols-[1fr_280px] print:block print:py-2">
                {/* Article */}
                <article className="min-w-0">
                    <header className="mb-6">
                        <span className="umd-pill umd-pill-indigo mb-4">
                            <Megaphone aria-hidden="true" />
                            {t.flag}
                        </span>
                        <h1 className="umd-heading-1 mb-4">{c.title}</h1>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-umd-slate-500">
                            <span className="data">{c.date}</span>
                            <span aria-hidden="true">·</span>
                            <span>{c.loc}</span>
                            <span aria-hidden="true">·</span>
                            <span>{t.read} {c.read}</span>
                            <span aria-hidden="true">·</span>
                            <span>les e-novateurs</span>
                        </div>
                    </header>

                    <p className="mb-6 border-l-4 border-umd-indigo-200 pl-5 text-lg font-medium leading-relaxed text-umd-slate-800">{glue(c.chapo)}</p>

                    {c.corrections?.map((k) => (
                        <p key={k.date} className="mb-6 border-l-4 border-amber-400 pl-5 text-lg font-medium leading-relaxed text-umd-slate-800">
                            <span className="font-bold">{t.correction(k.date)} — </span>
                            {glue(k.text)}
                        </p>
                    ))}

                    <div className="max-w-prose">
                        <p className="mb-4 leading-relaxed text-umd-slate-700">
                            <span className="font-bold text-umd-slate-900">{t.dateline(c.loc, c.date)}</span>
                            {c.body[0]?.type === "p" ? withEmphasis(c.body[0].text, t.newWindow) : ""}
                        </p>
                        {c.body.slice(1).map((b, i) => <Block key={i} b={b} newWindow={t.newWindow} />)}

                        <div className="umd-card mt-8 bg-umd-slate-50 p-5 shadow-none">
                            <h3 className="umd-heading-3 mb-2 text-base">{t.boilerTitle}</h3>
                            <p className="m-0 text-sm leading-relaxed text-umd-slate-600">{BOILER[lang]}</p>
                        </div>

                        <p className="mt-8 text-center text-sm font-bold tracking-widest text-umd-slate-500">{t.end}</p>
                    </div>
                </article>

                {/* Actions */}
                <aside className="space-y-6 lg:sticky lg:top-28 lg:self-start print:hidden">
                    <div className="umd-card flex flex-col gap-2.5 p-4">
                        <button type="button" onClick={handlePdf} className="umd-btn umd-btn-primary umd-btn-sm justify-center">
                            <Download className="h-4 w-4" aria-hidden="true" />
                            {release.pdf ? t.pdf : t.print}
                        </button>
                        <CopyButton text={`${c.title}\n\n${c.chapo}`} label={t.copyText} copied={t.copied} />
                        <div className="umd-divider" />
                        <p className="text-[11px] font-bold uppercase tracking-widest text-umd-slate-500">{t.share}</p>
                        <div className="flex gap-2">
                            <button type="button" onClick={copyLink} title={t.copyLink} aria-label={t.copyLink} className="umd-btn umd-btn-outline umd-btn-sm flex-1 justify-center">
                                <LinkIcon className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <a href={`mailto:?subject=${encodeURIComponent(c.title)}`} title={t.byEmail} aria-label={t.byEmail} className="umd-btn umd-btn-outline umd-btn-sm flex-1 justify-center">
                                <Mail className="h-4 w-4" aria-hidden="true" />
                            </a>
                            <button type="button" onClick={() => window.print()} title={t.printAria} aria-label={t.printAria} className="umd-btn umd-btn-outline umd-btn-sm flex-1 justify-center">
                                <Printer className="h-4 w-4" aria-hidden="true" />
                            </button>
                        </div>
                    </div>

                    {assets.length > 0 && (
                        <div className="umd-card p-4">
                            <p className="mb-2 text-[11px] font-bold uppercase tracking-widest text-umd-slate-500">{t.assetsTitle}</p>
                            <div className="flex flex-col gap-1.5">
                                {assets.map((a) => (
                                    <a key={a.href} href={a.href} download className="flex items-center gap-2 text-sm text-umd-indigo-700 hover:underline">
                                        <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                        <span className="truncate">{a.label}</span>
                                    </a>
                                ))}
                            </div>
                            <p className="mt-2.5 text-xs leading-snug text-umd-slate-500">{t.assetsNote}</p>
                        </div>
                    )}

                    <div className="umd-card p-4">
                        <p className="mb-2 text-[11px] font-bold uppercase tracking-widest text-umd-slate-500">{t.contactTitle}</p>
                        <a href={`mailto:${PRESS_EMAIL}`} className="block text-sm font-bold text-umd-indigo-700">{PRESS_EMAIL}</a>
                        <p className="mt-1.5 text-xs text-umd-slate-500">{t.contactDelay}</p>
                    </div>

                    {others.length > 0 && (
                        <div className="umd-card p-4">
                            <p className="mb-2 text-[11px] font-bold uppercase tracking-widest text-umd-slate-500">{t.others}</p>
                            <div className="flex flex-col gap-3">
                                {others.map((o) => (
                                    <Link key={o.slug} href={`${t.basePath}/${o.slug}`} className="block text-left hover:opacity-80">
                                        <span className="data block text-xs text-umd-slate-500">{o[lang].date}</span>
                                        <span className="block text-sm font-bold leading-snug text-umd-slate-800">{o[lang].title}</span>
                                    </Link>
                                ))}
                            </div>
                        </div>
                    )}
                </aside>
            </div>
        </div>
    );
}
