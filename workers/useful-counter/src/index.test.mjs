import { test } from "node:test";
import assert from "node:assert/strict";
import worker, { digestText } from "./index.js";

/** In-memory stand-in for D1, with SQLite's semantics for the statements the Worker uses. */
function fakeDb() {
    const rows = new Map();
    return {
        rows,
        prepare: (sql) => ({
            // Only the useful table is faked; the alternatives digest finds nothing to post.
            all: async () => ({ results: !sql.includes("FROM useful") ? [] : [...rows].filter(([, r]) => r.week > 0).map(([slug, r]) => ({ slug, week: r.week })) }),
            bind: (slug, n) => ({
                run: async () => {
                    const r = rows.get(slug) ?? { count: 0, week: 0 };
                    rows.set(slug, { count: r.count + 1, week: r.week + 1 });
                },
                // UPDATE useful SET week = week - ?2 WHERE slug = ?1
                subtract: () => (rows.get(slug).week -= n),
            }),
        }),
        batch: async (statements) => statements.map((s) => s.subtract()),
    };
}

const ORIGIN = "https://unlock-my-data.com";
const vote = (DB, slug, init = { method: "POST", headers: { Origin: ORIGIN } }) =>
    worker.fetch(new Request(`${ORIGIN}/api/useful/${slug}`, init), { DB }).then((r) => r.status);

test("a vote from the site counts, both all-time and for the week", async () => {
    const DB = fakeDb();
    assert.equal(await vote(DB, "uber"), 204);
    assert.equal(await vote(DB, "uber"), 204);
    assert.deepEqual(DB.rows.get("uber"), { count: 2, week: 2 });
});

test("votes from another site, bad slugs and other methods are refused", async () => {
    const DB = fakeDb();
    assert.equal(await vote(DB, "uber", { method: "POST", headers: { Origin: "https://evil.example" } }), 403);
    assert.equal(await vote(DB, "Bad%20Slug"), 400);
    assert.equal(await vote(DB, "uber", { method: "GET" }), 405);
    assert.equal(DB.rows.size, 0);
});

test("digest text lists services by thanks, with their volunteers", () => {
    const text = digestText(
        [{ slug: "temu", week: 1 }, { slug: "uber", week: 2 }],
        { uber: "Uber" },
        { uber: ["Charlotte Leriche", "Solène"], temu: [] },
    );
    assert.equal(text, "**3 mercis cette semaine sur les fiches Unlock My Data**\n- Uber : 2 (merci Charlotte Leriche, Solène)\n- temu : 1");
});

test("weekly digest posts the week's real counts, resets them, keeps totals, then stays silent", async (t) => {
    const DB = fakeDb();
    await vote(DB, "uber");
    await vote(DB, "uber");
    await vote(DB, "temu");
    const posts = [];
    const fetched = [];
    t.mock.method(globalThis, "fetch", async (url, init) => {
        const u = String(url);
        if (u === "https://hook") return posts.push(JSON.parse(init.body).text), new Response("");
        fetched.push(u);
        if (u.endsWith("/services.json")) return Response.json([{ slug: "uber", name: "Uber" }, { slug: "temu", name: "Temu" }]);
        if (u.endsWith("/contributors-stats.json")) return Response.json({ allContributions: [{ company: "Uber", allContributors: ["Charlotte Leriche"] }] });
        return Response.json([]);
    });
    const run = async () => {
        let job;
        worker.scheduled({}, { DB, SITE_URL: "https://site", MATTERMOST_WEBHOOK_URL: "https://hook" }, { waitUntil: (p) => (job = p) });
        await job;
    };

    await run();
    assert.equal(posts.length, 1);
    // Same requests whatever the number of voted fiches.
    assert.equal(fetched.filter((u) => u.endsWith("/contributors-stats.json")).length, 1);
    assert.ok(!fetched.some((u) => u.includes("/contributions-history/")));
    assert.match(posts[0], /^\*\*3 mercis/);
    assert.match(posts[0], /- Uber : 2 \(merci Charlotte Leriche\)/);
    assert.deepEqual(DB.rows.get("uber"), { count: 2, week: 0 });

    await run();
    assert.equal(posts.length, 1);
});

test("a refused post keeps the week's counts for the next run", async (t) => {
    const DB = fakeDb();
    await vote(DB, "uber");
    t.mock.method(globalThis, "fetch", async (url) =>
        String(url) === "https://hook" ? new Response("no such hook", { status: 404 }) : Response.json([]),
    );
    const env = { DB, SITE_URL: "https://site", MATTERMOST_WEBHOOK_URL: "https://hook" };
    let job;
    worker.scheduled({}, env, { waitUntil: (p) => (job = p) });
    await assert.rejects(job, /Mattermost webhook 404/);
    assert.deepEqual(DB.rows.get("uber"), { count: 1, week: 1 });
});
