import { normalizeSidecar } from "@/components/review/policyReviewModel";

test("a sidecar written before a field existed gets its default", () => {
  const s = normalizeSidecar("acme", { slug: "acme", status: "published", items: {} });
  expect(s.reviewers).toEqual([]);
  expect(s.key_quote_plain).toEqual({});
  expect(s.status).toBe("published");
});

test("verdicts on the retired inventory survive a new save", () => {
  const items = { "dest/0": { verdict: "validated", corrected_quote: "avec Criteo" } };
  expect(normalizeSidecar("acme", { slug: "acme", items }).items).toEqual(items);
});
