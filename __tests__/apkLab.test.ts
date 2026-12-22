import path from "node:path";
import { apkLabSlugs, isOwnReport, readApkLabApp, readManifest } from "../lib/apkLab";

const FIXTURE = path.join(process.cwd(), "__tests__", "fixtures", "apk-lab");
const ABSENT = path.join(process.cwd(), "__tests__", "fixtures", "apk-lab-nowhere");

describe("apkLab reader", () => {
  it("lists the slugs of the published dataset", () => {
    expect(apkLabSlugs(FIXTURE)).toEqual(["acme", "bidule"]);
  });

  it("returns an empty dataset instead of throwing when nothing was hydrated", () => {
    // What `generateStaticParams` gets in CI: no pages, no crash.
    expect(apkLabSlugs(ABSENT)).toEqual([]);
    expect(readManifest(ABSENT)).toMatchObject({ app_count: 0, hydrated: false });
  });

  it("reads one application document", () => {
    expect(readApkLabApp("acme", FIXTURE)).toMatchObject({
      slug: "acme",
      handle: "com.acme.app",
      latest: { min_sdk: 26, dex_method_count: 210000 },
    });
  });

  it("reads the size history, ordered and flagged where the variant changed", () => {
    // The only series that crosses the private boundary. A fiche draws it, so an
    // unordered or unflagged point would show up as growth that never happened.
    const doc = readApkLabApp("acme", FIXTURE)!;
    expect(doc.size_history.map((p) => p.version_name)).toEqual(["3.1.0", "3.2.0", "3.2.1"]);
    expect(doc.size_history[1].variant_change).toBe(true);
    expect(doc.size_history[2].variant_change).toBeUndefined();
  });

  it("returns null for a slug outside the dataset", () => {
    // 141 fiches on the site, a couple dozen analysed. The miss is the norm.
    expect(readApkLabApp("carrefour", FIXTURE)).toBeNull();
  });

  it("publishes no unsigned tracker candidate", () => {
    // The private repo holds 230 `pending` candidates, unreviewed, each naming
    // an editor. `publish` filters them out; this asserts the site never
    // receives one, whatever the drop contains.
    const doc = readApkLabApp("acme", FIXTURE) as { tracker_candidates: { status: string }[] };
    expect(doc.tracker_candidates.every((c) => c.status !== "pending")).toBe(true);
  });
});

describe("isOwnReport", () => {
  const doc = {
    static: { version_name: "2.0" },
    size_history: [{ version_name: "1.9", total_bytes: 1, abi_count: 1 }],
  };

  it("claims reports written since the Exodus sync ended", () => {
    expect(isOwnReport({ version: "3.0", report_date: "2026-12-09T08:42:45.000Z" }, null)).toBe(true);
  });

  it("claims older reports of a version we measured", () => {
    expect(isOwnReport({ version: "2.0", report_date: "2026-09-11T00:00:00.000Z" }, doc)).toBe(true);
    expect(isOwnReport({ version: "1.9", report_date: "2026-09-11T00:00:00.000Z" }, doc)).toBe(true);
  });

  it("leaves the other ones to Exodus", () => {
    expect(isOwnReport({ version: "1.8", report_date: "2026-10-07T16:51:00.000Z" }, doc)).toBe(false);
  });
});
