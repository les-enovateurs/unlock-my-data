import { alternativeVote, alternativesDigest } from "./alternatives.js";
import { postToMattermost } from "./mattermost.js";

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
    const { results: rows } = await env.DB.prepare("SELECT slug, week FROM useful WHERE week > 0").all();
    if (!rows.length) return;
    const services = (await fetchJson(`${env.SITE_URL}/data/services.json`)) ?? [];
    const names = Object.fromEntries(services.map((s) => [s.slug, s.name]));
    // One file for all services: one request per voted fiche can exceed Cloudflare's limit per run.
    // Built by scripts/analyze-contributors.js, which already merges the spellings of a name.
    const stats = await fetchJson(`${env.SITE_URL}/data/contributors-stats.json`);
    const byName = Object.fromEntries((stats?.allContributions ?? []).map((c) => [c.company, c.allContributors]));
    const volunteers = Object.fromEntries(rows.map(({ slug }) => [slug, (byName[names[slug]] ?? []).filter(Boolean)]));
    await postToMattermost(env, digestText(rows, names, volunteers));
    // Subtract what was posted rather than zeroing: a vote cast during the post stays for next week.
    await env.DB.batch(rows.map((r) => env.DB.prepare("UPDATE useful SET week = week - ?2 WHERE slug = ?1").bind(r.slug, r.week)));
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
