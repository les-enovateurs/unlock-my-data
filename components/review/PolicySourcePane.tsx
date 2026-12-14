"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * The policy text, with the active citation highlighted.
 *
 * Replaces the iframe: an origin site is free to forbid framing (CSP), and a
 * volunteer cannot Ctrl-F through 156 000 characters for every one of 34 items.
 * The text shown here is the exact text the analysis ran on — which is also why
 * a hash mismatch is worth saying out loud rather than silently trusting.
 */
/* Emphasis left in the extracted Markdown (`**…**`, `<u>…</u>`) read as noise. Stripped at
   display only, segment by segment once the text is cut at the highlight, so the hashed
   file and the quote offsets stay untouched. */
const plain = (s: string) => s.replace(/\*\*|<\/?(?:u|sup)>/g, "");

export default function PolicySourcePane({
  id, text, activeSpan, matchesAnalysis, lang, toolbar,
}: {
  id?: string;
  text: string;
  activeSpan: [number, number] | null;
  matchesAnalysis: boolean;
  lang: "fr" | "en";
  toolbar?: ReactNode;
}) {
  const markRef = useRef<HTMLElement | null>(null);
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const mark = markRef.current;
    const box = scrollerRef.current;
    if (!mark || !box) return;
    // Scrolls the pane, not the page. scrollIntoView walks every scrollable
    // ancestor up to the window, so highlighting a citation used to drag the
    // whole page along — right under a volunteer picking a reject reason.
    box.scrollTo({
      top: box.scrollTop + mark.getBoundingClientRect().top
        - box.getBoundingClientRect().top - box.clientHeight / 2,
      behavior: "smooth",
    });
  }, [activeSpan]);

  const before = plain(activeSpan ? text.slice(0, activeSpan[0]) : text);
  const hit = activeSpan ? plain(text.slice(activeSpan[0], activeSpan[1])) : "";
  const after = activeSpan ? plain(text.slice(activeSpan[1])) : "";

  return (
    <div id={id} className="umd-card" style={{ padding: 0, overflow: "hidden", display: "flex", flexDirection: "column", position: "sticky", top: "var(--pane-top, 12px)", bottom: "var(--pane-bottom, auto)", alignSelf: "start", height: "var(--pane-h, calc(100vh - 120px))", zIndex: 1 }}>
      <div style={{ padding: "10px 14px", borderBottom: "1px solid var(--slate-200)", background: "var(--slate-50)", display: "flex", alignItems: "center", gap: 10 }}>
        <b style={{ fontSize: 12 }}>{lang === "fr" ? "Texte analysé" : "Analysed text"}</b>
        {toolbar}
      </div>
      {!matchesAnalysis && (
        <p style={{ margin: 0, padding: "8px 14px", fontSize: 11.5, background: "var(--amber-50, #fffbeb)", color: "var(--slate-700)", borderBottom: "1px solid var(--slate-200)" }}>
          {lang === "fr"
            ? "Ce texte ne correspond plus à celui de l'analyse — les surlignages peuvent être décalés."
            : "This text no longer matches the analysed one — highlights may be off."}
        </p>
      )}
      <div ref={scrollerRef} style={{ flex: 1, overflowY: "auto", padding: "14px 18px", fontSize: 12.5, lineHeight: 1.6, whiteSpace: "pre-wrap", color: "var(--slate-700)" }}>
        {before}
        {activeSpan && (
          <mark ref={markRef} style={{ background: "var(--amber-200, #fde68a)", padding: "1px 0" }}>{hit}</mark>
        )}
        {after}
      </div>
    </div>
  );
}
