import type { ReviewSidecar } from "./reviewTypes";

/** A card the volunteer rules on: a key quote or a policy change. */
export interface ReviewCard { key: string; kind: string; label: string; quote: string }

// Mirror of _LIST_BULLET in the pipeline's verify.py. Policies bullet their
// data; the model returns one comma-joined sentence. The pipeline already
// accounts for that when it locates the quote, so a front that did not would
// throw away a perfectly good span and highlight nothing — measured on zalando,
// where "votre nom et votre prénom, vos coordonnées, …" is four bullets.
// Applied before the emphasis strip, which would otherwise eat "*" markers.
const LIST_BULLET = /\n[ \t]*(?:[-*+]|\d+[.)])[ \t]+/g;
// Mirror of _LEADING_BULLET: the model often copies the bullet it read, and a
// separator before the first word separates nothing.
const LEADING_BULLET = /^[ \t]*(?:[-*+]|\d+[.)])[ \t]+/;

const squash = (s: string) =>
  (s || "").replace(LEADING_BULLET, "").replace(LIST_BULLET, ", ")
    .replace(/[*_`]/g, "").replace(/\s+/g, " ").trim().toLowerCase();

/**
 * Where to highlight this item in the published text.
 *
 * The stored span is trusted only if the slice it points at still reads as the
 * quote: a text file rewritten by a later pipeline run would otherwise
 * highlight an unrelated paragraph while claiming to show the citation. When
 * nothing matches, nothing is highlighted — a wrong highlight is worse than
 * none, since the volunteer would rule on the passage it shows them.
 */
export function resolveSpan(
  item: { quote: string; span: [number, number] | null },
  text: string
): [number, number] | null {
  const wanted = squash(item.quote);
  if (!wanted || !text) return null;
  if (item.span) {
    const [a, b] = item.span;
    if (squash(text.slice(a, b)) === wanted) return [a, b];
  }
  const needle = item.quote.trim();
  const i = text.toLowerCase().indexOf(needle.toLowerCase());
  if (i >= 0) return [i, i + needle.length];
  return skeletonSpan(item.quote, text);
}

/** Letters and digits only, plus the source offset of each kept character.
 *  Everything the two sides can legitimately disagree on — the "**" around a
 *  company name, the bullet the model turned into a comma, a line break inside
 *  a sentence — is punctuation or whitespace, so dropping it makes the citation
 *  and the passage comparable again. */
function skeleton(s: string): { norm: string; map: number[] } {
  const chars: string[] = [];
  const map: number[] = [];
  const lower = s.toLowerCase();
  for (let i = 0; i < lower.length; i++) {
    const c = lower[i];
    // Unicode-aware: "société" and "Leopoldstraße" must keep their letters.
    if (/[\p{L}\p{N}]/u.test(c)) { chars.push(c); map.push(i); }
  }
  return { norm: chars.join(""), map };
}

// The published text runs to 150 000+ characters and the pane re-renders on
// every keystroke: skeletonising it once per document is the difference
// between instant and janky.
let skeletonCache: { text: string; sk: { norm: string; map: number[] } } | null = null;
function textSkeleton(text: string) {
  if (!skeletonCache || skeletonCache.text !== text) {
    skeletonCache = { text, sk: skeleton(text) };
  }
  return skeletonCache.sk;
}

/** Last resort: match on letters and digits alone.
 *
 * Short needles are refused — "USA" would match a hundred places, and a
 * highlight on the wrong paragraph is worse than none. A quote the model
 * reworded (Zalando's hosting list, where "ou" came back as "or") still finds
 * nothing here, which is the honest answer. */
const MIN_SKELETON = 24;
function skeletonSpan(quote: string, text: string): [number, number] | null {
  const q = skeleton(quote);
  if (q.norm.length < MIN_SKELETON) return null;
  const t = textSkeleton(text);
  const at = t.norm.indexOf(q.norm);
  if (at < 0) return null;
  return [t.map[at], t.map[at + q.norm.length - 1] + 1];
}

/**
 * Fingerprint of the citation a verdict was cast on.
 *
 * Cheap and synchronous on purpose: crypto.subtle is async and absent from the
 * test environment, and this guards against a citation *changing*, not against
 * anyone forging one. Squashed first, so re-running the pipeline over the same
 * passage with different bullet markers does not raise a false alarm.
 */
export function quoteRef(quote: string): string {
  const s = squash(quote);
  let h = 2166136261;                       // FNV-1a, 32-bit
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `${(h >>> 0).toString(36)}.${s.length}`;
}

/**
 * Verdicts whose citation is no longer the one that was ruled on.
 *
 * A verdict written before fingerprints existed carries none: it is reported as
 * stale rather than trusted, because "we cannot tell" and "it is fine" are not
 * the same claim — and a wrong verdict published under a volunteer's name is
 * the one failure this whole screen exists to prevent.
 */
export function staleVerdicts(items: ReviewCard[], sidecar: ReviewSidecar): Set<string> {
  const out = new Set<string>();
  for (const it of items) {
    const v = sidecar.items[it.key];
    if (!v) continue;
    if (v.quote_ref !== quoteRef(it.quote)) out.add(it.key);
  }
  return out;
}

export function untreatedCount(items: ReviewCard[], sidecar: ReviewSidecar): number {
  return items.filter((it) => !sidecar.items[it.key]).length;
}

/**
 * Where the volunteer goes after ruling on `currentKey`.
 *
 * Follows the list from the card just ruled on and wraps around, so an item
 * scrolled past earlier comes back instead of being lost. `currentKey` is
 * treated as settled even when the sidecar handed in here predates the save —
 * it is the verdict that triggered the move.
 */
export function nextUntreatedKey(
  items: ReviewCard[], sidecar: ReviewSidecar, currentKey: string
): string | null {
  const i = items.findIndex((it) => it.key === currentKey);
  const ordered = i < 0 ? items : [...items.slice(i + 1), ...items.slice(0, i)];
  const hit = ordered.find((it) => it.key !== currentKey && !sidecar.items[it.key]);
  return hit ? hit.key : null;
}

/** A sidecar read from disk may predate any field added since it was written. */
export function normalizeSidecar(slug: string, raw: any): ReviewSidecar {
  return {
    slug: raw?.slug || slug,
    status: raw?.status || "needs_review",
    reviewers: raw?.reviewers || [],
    items: raw?.items || {},
    service_note: raw?.service_note || "",
    updated_at: raw?.updated_at || "",
    key_quote_plain: raw?.key_quote_plain || {},
    ...(raw?.key_quote_order && { key_quote_order: raw.key_quote_order }),
  };
}
