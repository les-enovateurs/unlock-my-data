/** Rejection reasons, deliberately few: the six-reason grid was never used.
 *  A reason a volunteer cannot explain in one line is a reason nobody picks. */
export type RejectReason =
  | "citation_absente"      // le passage cité n'est pas dans la politique
  | "hors_sujet"            // le passage existe mais ne dit pas ça
  | "mauvaise_categorie"    // le passage existe et dit ça, mais pas ici
  | "hors_perimetre"        // vrai, mais ne concerne pas un particulier
  | "doublon";              // déjà dit par une autre carte de la même relecture

export const REJECT_REASONS: RejectReason[] = [
  "citation_absente", "hors_sujet", "mauvaise_categorie", "hors_perimetre",
  "doublon",
];

/**
 * Where a service stands. The queue used to file three different situations
 * under `needs_review`: a policy nobody could fetch, one fetched but not yet
 * analysed, and one genuinely waiting for a reviewer. They need different
 * screens — the first needs a paste box, not a review grid — so they are
 * different states.
 */
export type PolicyStatus =
  | "texte_indisponible"      // récupération impossible (mur anti-bot, JS)
  | "analyse_en_attente"      // texte présent, LLM pas encore passé
  | "relecture_en_attente"    // analysé, personne n'a relu
  | "relu"                    // un bénévole a terminé
  | "publie";                 // un mainteneur a publié

/** The vocabulary written before 2026-08-16. Still on disk, still read. */
export type LegacyStatus = "needs_review" | "human_reviewed" | "published";

/** What may be found in a stored sidecar: either vocabulary. */
export type ReviewStatus = PolicyStatus | LegacyStatus;

export interface ReviewItemVerdict {
  verdict: "validated" | "rejected";
  reason: RejectReason | null;
  note: string;
  by: string;
  at: string;
  /** Fingerprint of the citation this verdict was cast on.
   *
   *  Item keys are positional (`dest/3`, `signal/1`): a re-analysis that
   *  returns the recipients in another order, or one fewer, silently moves a
   *  verdict onto a different company. Storing what was actually ruled on is
   *  what lets the screen say "this changed since you ruled" instead of
   *  carrying the verdict over in silence. Absent on verdicts written before
   *  2026-08-17 — treated as "unknown", never as "unchanged". */
  quote_ref?: string;
}

export interface Reviewer { name: string; date: string; action: string }

export interface ReviewSidecar {
  slug: string;
  status: ReviewStatus;
  reviewers: Reviewer[];
  items: Record<string, ReviewItemVerdict>;
  service_note: string;
  updated_at: string;
  /** A reviewer's rewrite of a key quote's "En clair" line, keyed `keyquote/<i>`.
   *  The quote itself is verbatim and never editable; this line is ours. */
  key_quote_plain?: Record<string, { fr: string; en: string; by: string; at: string }>;
  /** Key quote indexes as ranked by a reviewer; the first one is featured. */
  key_quote_order?: { order: number[]; by: string; at: string };
}
