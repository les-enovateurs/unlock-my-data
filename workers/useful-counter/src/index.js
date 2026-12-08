import { alternativeVote, alternativesDigest } from "./alternatives.js";

const SLUG = /^[a-z0-9-]{1,80}$/;

async function vote(request, env) {
    const url = new URL(request.url);
    const slug = url.pathname.split("/")[3] ?? "";
    if (request.method !== "POST") return new Response(null, { status: 405 });
    if (!SLUG.test(slug)) return new Response(null, { status: 400 });
    // Votes only from the site's own pages, not from a form on another domain.
    if (request.headers.get("Origin") !== url.origin) return new Response(null, { status: 403 });
    await env.DB.prepare(
        "INSERT INTO useful (slug, count, week) VALUES (?1, 1, 1) ON CONFLICT(slug) DO UPDATE SET count = count + 1, week = week + 1",
    ).bind(slug).run();
    return new Response(null, { status: 204 });
}

async function fetchJson(url) {
    const r = await fetch(url);
    return r.ok ? r.json() : null;
}

export function digestText(rows, names, volunteers) {
    const total = rows.reduce((n, r) => n + r.week, 0);
    const lines = rows
        .sort((a, b) => b.week - a.week)
        .map((r) => {
            const who = volunteers[r.slug]?.length ? ` (merci ${volunteers[r.slug].join(", ")})` : "";
            return `- ${names[r.slug] ?? r.slug} : ${r.week}${who}`;
        });
    return [`**${total} merci${total > 1 ? "s" : ""} cette semaine sur les fiches Unlock My Data**`, ...lines].join("\n");
}

async function digest(env) {
    // RETURNING gives post-update values (week = 0), so read then reset. A D1 batch is one
    // transaction: a vote can't slip in between and be lost.
    const [{ results: rows }] = await env.DB.batch([
        env.DB.prepare("SELECT slug, week FROM useful WHERE week > 0"),
        env.DB.prepare("UPDATE useful SET week = 0 WHERE week > 0"),
    ]);
    if (!rows.length) return;
    const services = (await fetchJson(`${env.SITE_URL}/data/services.json`)) ?? [];
    const names = Object.fromEntries(services.map((s) => [s.slug, s.name]));
    // One person, several spellings (same table as scripts/analyze-contributors.js).
    const aliases = (await fetchJson(`${env.SITE_URL}/data/contributor-aliases.json`)) ?? {};
    const volunteers = {};
    for (const { slug } of rows) {
        const history = (await fetchJson(`${env.SITE_URL}/data/contributions-history/${slug}.json`)) ?? [];
        volunteers[slug] = [...new Set(history.map((e) => aliases[e.author?.trim()] ?? e.author?.trim()).filter(Boolean))];
    }
    // a failed post loses that week's digest; the all-time count is untouched.
    await fetch(env.MATTERMOST_WEBHOOK_URL, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text: digestText(rows, names, volunteers) }),
    });
}

async function alternativesWeekly(env) {
    const services = (await fetchJson(`${env.SITE_URL}/data/services.json`)) ?? [];
    await alternativesDigest(env, Object.fromEntries(services.map((s) => [s.slug, s.name])));
}

export default {
    fetch: (request, env) =>
        new URL(request.url).pathname.startsWith("/api/alternatives/") ? alternativeVote(request, env) : vote(request, env),
    scheduled: (_event, env, ctx) => ctx.waitUntil(Promise.all([digest(env), alternativesWeekly(env)])),
};
