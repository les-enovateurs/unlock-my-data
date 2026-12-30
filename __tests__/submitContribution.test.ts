import { createGitHubPR, createGuidePR, createPolicyTextPR, createReviewPR } from "@/tools/github";

const decode = (b64: string) => Buffer.from(b64, "base64").toString("utf8");
const reply = (status: number, body: unknown) =>
  (global.fetch = jest.fn(async () => ({ ok: status < 400, status, json: async () => body })) as any);
const sent = () => {
  const [url, init] = (global.fetch as jest.Mock).mock.calls[0];
  return { url, headers: init.headers, ...JSON.parse(init.body) };
};
const paths = () => sent().files.map((f: any) => f.path);

beforeEach(() => { reply(200, { url: "https://pr/1" }); });

test("a fiche goes to our own worker, without any credential", async () => {
  const url = await createGitHubPR({ name: "Société", author: "Bob" } as any, "societe.json", { name: "Société — €", logo: "" }, "T", "M", "Update", true, "societe",
    [{ path: "public/img/logos/societe.png", content: "QUJD", isBinary: true }]);
  expect(url).toBe("https://pr/1");
  const s = sent();
  expect(s.url).toBe("/api/contributions");
  expect(s.headers).toEqual({ "Content-Type": "application/json" });
  expect(s).toMatchObject({ kind: "fiche", slug: "societe", create: false, announce: false, history: { author: "Bob", type: "update" } });
  expect(s.files[0]).toEqual({ path: "public/img/logos/societe.png", content: "QUJD" });
  expect(JSON.parse(decode(s.files[1].content))).toEqual({ name: "Société — €" });
});

test("a leak report counts as a report even when it creates the fiche", async () => {
  await createGitHubPR({ name: "B", author: "Dan" } as any, "b.json", {name: "B"}, "T", "M", "leak-report", false, "b");
  expect(sent()).toMatchObject({ create: true, history: { author: "Dan", type: "leak" } });
});

test("only the review page is announced to the team", async () => {
  await createGitHubPR({ name: "B", author: "Dan" } as any, "b.json", {name: "B"}, "T", "M", "Approval", true, "b");
  expect(sent().announce).toBe(true);
});

test("a guide keeps the path published in the fiche", async () => {
  await createGuidePR("A", "facebook", "volume", "fr", "x", "T", "M", undefined, "/data/cleanup/meta/volume.fr.md");
  expect(paths()).toEqual(["public/data/cleanup/meta/volume.fr.md"]);
});

test("a guide without a published path gets the default one", async () => {
  await createGuidePR("A", "spotify", "migration", "en", "x", "T", "M", "deezer");
  expect(paths()).toEqual(["public/data/migrations/spotify/deezer.en.md"]);
});

test("a review ships the vendor registry only when it holds something", async () => {
  await createReviewPR({ slug: "z" }, "z", "A", "T", "M", {});
  expect(paths()).toEqual(["public/data/policy-analysis/reviews/z.json"]);
  reply(200, { url: "u" });
  await createReviewPR({ slug: "z" }, "z", "A", "T", "M", { adyen: {} });
  expect(paths()).toHaveLength(2);
});

test("a pasted policy ships the exact text and its provenance together", async () => {
  await createPolicyTextPR("doctolib", "TEXTE", "Alice", "Doctolib");
  expect(paths()).toEqual(["public/data/policy-analysis/text/doctolib.md", "public/data/policy-analysis/text/doctolib.meta.json"]);
  expect(decode(sent().files[0].content)).toBe("TEXTE");
  expect(JSON.parse(decode(sent().files[1].content))).toMatchObject({ pasted: true, by: "Alice" });
});

test("a refusal shows the worker's reason, and never a false thank-you", async () => {
  reply(409, { error: "La fiche existe déjà" });
  await expect(createReviewPR({}, "z", "A", "T", "M")).rejects.toThrow("La fiche existe déjà");
  reply(200, null);
  await expect(createReviewPR({}, "z", "A", "T", "M")).rejects.toThrow(/Envoi impossible/);
});
