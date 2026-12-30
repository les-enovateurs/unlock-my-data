import { REJECT_REASONS } from "@/components/review/reviewTypes";
import dict from "@/i18n/PolicyReview.json";

describe("reject reasons", () => {
  it("keeps exactly the reasons a volunteer can explain in one line", () => {
    // hors_perimetre came from a doctolib review: half the policy is about
    // health professionals, which is true, sourced, and of no use to a person
    // reading it as a patient. None of the other three say that.
    expect(REJECT_REASONS).toEqual([
      "citation_absente", "hors_sujet", "mauvaise_categorie", "hors_perimetre",
      "doublon",
    ]);
  });

  it("is translated in both languages", () => {
    for (const lang of ["fr", "en"] as const) {
      for (const r of REJECT_REASONS) {
        expect((dict as any)[lang][`reason_${r}`]).toBeTruthy();
      }
    }
  });

  it("drops the retired keys from the dictionaries", () => {
    const retired = ["reason_hallucinated", "reason_wrong_category",
      "reason_partial_or_stitched", "reason_out_of_context",
      "reason_translation", "reason_other"];
    for (const lang of ["fr", "en"] as const) {
      for (const k of retired) expect((dict as any)[lang][k]).toBeUndefined();
    }
  });
});

describe("one-session i18n", () => {
  const d = dict as any;
  const added = ["keep", "markFalse", "algoVerified", "submitReview"];
  const removed = ["filterNeeds", "filterRejected", "filterVerified", "filterAll",
    "priorityHint", "validateNext", "validateCorrected", "nothingHere", "markReviewed"];
  it.each(["fr", "en"])("%s carries the new keys and none of the retired ones", (lang) => {
    for (const k of added) expect(d[lang][k]).toBeTruthy();
    for (const k of removed) expect(d[lang][k]).toBeUndefined();
  });
});
