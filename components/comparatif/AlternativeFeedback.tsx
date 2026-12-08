"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import CreatableSelect from "react-select/creatable";
import { ThumbsUp, ThumbsDown } from "lucide-react";

type Kind = "up" | "down" | "propose";
export type AltItem = { key: string; label: string; href?: string };

const T = {
    fr: {
        relevant: "Pertinente", notRelevant: "Pas pertinente",
        propose: "Proposer une alternative…", create: (v: string) => `Proposer « ${v} »`,
        thanks: "Merci ! Un bénévole relira votre avis avant tout ajout.",
        failed: "Envoi impossible pour le moment.",
    },
    en: {
        relevant: "Relevant", notRelevant: "Not relevant",
        propose: "Suggest an alternative…", create: (v: string) => `Suggest “${v}”`,
        thanks: "Thanks! A volunteer will review it before anything is added.",
        failed: "Could not send right now.",
    },
};

async function send(slug: string, alt: string, kind: Kind) {
    const r = await fetch(`/api/alternatives/${slug}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ alt, kind }),
    });
    if (!r.ok) throw new Error(String(r.status));
}

/** Votes are counted server-side and reviewed by volunteers; nothing is shown back, so a
 *  burst of votes cannot change what the page says. */
export default function AlternativeFeedback({ slug, items, options, lang }: {
    slug: string;
    items: AltItem[];
    options: { value: string; label: string }[];
    lang: string;
}) {
    const t = T[lang === "en" ? "en" : "fr"];
    const storageKey = `alt-feedback:${slug}`;
    const [done, setDone] = useState<Record<string, Kind>>({});
    const [status, setStatus] = useState<"idle" | "thanks" | "failed">("idle");

    useEffect(() => {
        try { setDone(JSON.parse(localStorage.getItem(storageKey) || "{}")); } catch { setDone({}); }
        setStatus("idle");
    }, [storageKey]);

    const vote = async (alt: string, kind: Kind) => {
        const next = { ...done, [alt]: kind };
        setDone(next);
        try {
            await send(slug, alt, kind);
            setStatus("thanks");
            try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { }
        } catch {
            setDone(done);
            setStatus("failed");
        }
    };

    const btn = (alt: string, kind: "up" | "down") => {
        const Icon = kind === "up" ? ThumbsUp : ThumbsDown;
        const label = kind === "up" ? t.relevant : t.notRelevant;
        const on = done[alt] === kind;
        return (
            <button type="button" aria-label={`${label} : ${items.find(i => i.key === alt)?.label}`} aria-pressed={on}
                disabled={!!done[alt]} onClick={() => vote(alt, kind)} title={label}
                className="umd-btn umd-btn-ghost umd-btn-sm disabled:cursor-default" style={{ padding: "2px 6px" }}>
                <Icon aria-hidden="true" style={{ width: 14, height: 14 }} fill={on ? "currentColor" : "none"} />
            </button>
        );
    };

    return (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
            {items.length > 0 && (
                <ul style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 6, listStyle: "none", margin: 0, padding: 0 }}>
                    {items.map(it => (
                        <li key={it.key} className="umd-chip" style={{ fontSize: 12.5, gap: 2, paddingRight: 4 }}>
                            {it.href ? <Link href={it.href} prefetch={false}>{it.label}</Link> : it.label}
                            {btn(it.key, "up")}
                            {btn(it.key, "down")}
                        </li>
                    ))}
                </ul>
            )}
            <div style={{ width: "100%", maxWidth: 260 }}>
                <CreatableSelect
                    instanceId={`alt-propose-${slug}`}
                    aria-label={t.propose}
                    placeholder={t.propose}
                    options={options.filter(o => o.value !== slug && !items.some(i => i.key === o.value))}
                    value={null}
                    onChange={o => o && vote(o.value.trim(), "propose")}
                    formatCreateLabel={t.create}
                    styles={{ control: base => ({ ...base, minHeight: 36, fontSize: 13 }), menu: base => ({ ...base, zIndex: 20, fontSize: 13 }) }}
                />
            </div>
            {status !== "idle" && (
                <p role="status" style={{ margin: 0, fontSize: 12, color: status === "thanks" ? "var(--green-700)" : "var(--red-600)" }}>
                    {status === "thanks" ? t.thanks : t.failed}
                </p>
            )}
        </div>
    );
}
