import { test } from "node:test";
import assert from "node:assert/strict";
import worker, { digestText } from "./index.js";

/** In-memory stand-in for D1, with SQLite's semantics for the statements the Worker uses. */
function fakeDb() {
    const rows = new Map();
    const exec = (s) => {
        if (s.sql.startsWith("SELECT")) {
            return { results: [...rows].filter(([, r]) => r.week > 0).map(([slug, r]) => ({ slug, week: r.week })) };
        }
        for (const r of rows.values()) r.week = 0;
        return { results: [] };
    };
    return {
        rows,
        prepare: (sql) => ({
            sql,
            bind: (slug) => ({
                run: async () => {
                    const r = rows.get(slug) ?? { count: 0, week: 0 };
                    rows.set(slug, { count: r.count + 1, week: r.week + 1 });
                },
            }),
        }),
        batch: async (statements) => statements.map(exec),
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
    t.mock.method(globalThis, "fetch", async (url, init) => {
        const u = String(url);
        if (u === "https://hook") return posts.push(JSON.parse(init.body).text), new Response("");
        if (u.endsWith("/contributor-aliases.json")) return Response.json({ "Charlotte L": "Charlotte Leriche" });
        if (u.endsWith("/uber.json")) return Response.json([{ author: "Charlotte L" }, { author: "Charlotte Leriche" }]);
        return Response.json([]);
    });
    const run = async () => {
        let job;
        worker.scheduled({}, { DB, SITE_URL: "https://site", MATTERMOST_WEBHOOK_URL: "https://hook" }, { waitUntil: (p) => (job = p) });
        await job;
    };

    await run();
    assert.equal(posts.length, 1);
    assert.match(posts[0], /^\*\*3 mercis/);
    assert.match(posts[0], /- uber : 2 \(merci Charlotte Leriche\)/);
    assert.deepEqual(DB.rows.get("uber"), { count: 2, week: 0 });

    await run();
    assert.equal(posts.length, 1);
});
