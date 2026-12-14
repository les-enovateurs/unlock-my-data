import type { ReactNode } from "react";
import { KEY_QUOTE_TOPICS } from "@/scripts/policyQuotes.mjs";

/** One published entry of public/data/policy-analysis/_quotes.json — built by
 *  `npm run build-policy-index` from the proposals in policy-quotes.json and
 *  the review sidecars (scripts/policyQuotes.mjs decides what is shown). */
export type KeyQuote = { quote: string; quote_en?: string; topic: keyof typeof KEY_QUOTE_TOPICS; plain: { fr: string; en: string }; validated_by: string | null; plain_by?: string | null };
export type KeyQuoteEntry = {
    name: string;
    agent?: string;
    created_by: string;
    created_at: string;
    updated_at?: string | null;
    archive_url: string | null;
    /** The English version of the policy, when one exists: `quote_en` is a verbatim slice of it. */
    en?: { policy_url: string; text_sha256: string; archive_url?: string | null } | null;
    live_check: { at: string; reachable: boolean; found?: boolean[] } | null;
    /** Frozen once by .claude/skills/policy-quotes/ai_impact.py: [min, max] estimated by EcoLogits. */
    usage?: { impact: { energy_kwh: number[]; gwp_kgco2eq: number[] } };
    quotes: KeyQuote[];
};

/** English readers get the English policy's own sentence when one matches; otherwise the French one, labelled as such. */
export function quoteIn(q: KeyQuote, lang: string) {
    const en = lang !== "fr";
    return { text: en && q.quote_en ? q.quote_en : q.quote, frenchOnly: en && !q.quote_en };
}

const T = {
    fr: {
        plain: "En clair :", plainBy: (n: string) => `« En clair » réécrit par ${n}`, source: (n: string) => `Politique de confidentialité de ${n}`,
        validatedBy: (v: string) => `Validée par ${v}`,
        credit: (a: string | undefined, unchecked: number, n: number) =>
            `Phrases proposées par ${a || "un agent IA"}` + (unchecked === 0 ? ", toutes validées par une personne."
                : unchecked === n ? ", publiées sans validation humaine." : ` ; ${unchecked} sur ${n} publiées sans validation humaine.`),
    },
    en: {
        plain: "In plain words:", plainBy: (n: string) => `Plain-words line rewritten by ${n}`, source: (n: string) => `${n} privacy policy`, frenchOnly: " (French version: no matching sentence in the English one)",
        validatedBy: (v: string) => `Validated by ${v}`,
        credit: (a: string | undefined, unchecked: number, n: number) =>
            `Sentences proposed by ${a || "an AI agent"}` + (unchecked === 0 ? ", all validated by a person."
                : unchecked === n ? ", published without human validation." : `; ${unchecked} of ${n} published without human validation.`),
    },
};

/** Who proposed the sentences, said once under the list rather than on every card. */
export function keyQuotesCredit(entry: KeyQuoteEntry, lang: string) {
    const unchecked = entry.quotes.filter((q) => !q.validated_by).length;
    return T[lang === "fr" ? "fr" : "en"].credit(entry.agent, unchecked, entry.quotes.length);
}

export function KeyQuoteCard({ q, name, lang, action }: {
    q: KeyQuote; name: string; lang: string; action?: ReactNode;
}) {
    const l = lang === "fr" ? "fr" : "en";
    const topic = KEY_QUOTE_TOPICS[q.topic];
    const shown = quoteIn(q, l);
    return (
        <figure className="umd-card umd-keyquote h-full">
            <span aria-hidden="true" className="umd-keyquote-mark">«</span>
            {topic && <span className={"umd-chip w-fit " + (topic.level === "high" ? "umd-chip-danger" : "umd-chip-warn")}>{topic[l]}</span>}
            <blockquote lang={shown.frenchOnly ? "fr" : undefined}>{shown.text}</blockquote>
            <figcaption>— {T[l].source(name)}{shown.frenchOnly && T.en.frenchOnly}</figcaption>
            <p className="umd-keyquote-plain"><b>{T[l].plain}</b> {q.plain[l]}</p>
            {(q.validated_by || q.plain_by) && (
                <p className="umd-keyquote-credit">
                    {[q.validated_by && T[l].validatedBy(q.validated_by), q.plain_by && T[l].plainBy(q.plain_by)].filter(Boolean).join(" · ")}
                </p>
            )}
            {action}
        </figure>
    );
}
