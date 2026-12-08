const SLUG = /^[a-z0-9-]{1,80}$/;
// Services without a fiche are proposed by name. No dots, slashes or brackets: the
// name ends up in the Mattermost digest, where those would become links or Markdown.
const NAME = /^[\p{L}\p{N}][\p{L}\p{N} &'+-]{1,59}$/u;
const COLUMN = { up: "up", down: "down", propose: "proposed" };

export async function alternativeVote(request, env) {
    const url = new URL(request.url);
    const slug = url.pathname.split("/")[3] ?? "";
    if (request.method !== "POST") return new Response(null, { status: 405 });
    if (request.headers.get("Origin") !== url.origin) return new Response(null, { status: 403 });
    const body = await request.json().catch(() => null);
    const alt = typeof body?.alt === "string" ? body.alt.trim() : "";
    const column = COLUMN[body?.kind];
    if (!SLUG.test(slug) || !column || alt === slug || !(SLUG.test(alt) || NAME.test(alt))) {
        return new Response(null, { status: 400 });
    }
    // No IP or identifier is stored: a vote is a counter bump, nothing more.
    await env.DB.prepare(
        `INSERT INTO alternative_votes (slug, alt, ${column}, week) VALUES (?1, ?2, 1, 1)
         ON CONFLICT(slug, alt) DO UPDATE SET ${column} = ${column} + 1, week = week + 1`,
    ).bind(slug, alt).run();
    return new Response(null, { status: 204 });
}

export function alternativesDigestText(rows, names) {
    const label = (s) => names[s] ?? s;
    const lines = rows
        .sort((a, b) => a.slug.localeCompare(b.slug) || b.proposed - a.proposed)
        .map((r) => {
            const parts = [
                r.proposed ? `proposée ${r.proposed} fois` : "",
                r.up ? `${r.up} pertinente` : "",
                r.down ? `${r.down} pas pertinente` : "",
            ].filter(Boolean);
            return `- ${label(r.slug)} → ${label(r.alt)} : ${parts.join(", ")}`;
        });
    return ["**Alternatives ayant reçu un avis cette semaine** (totaux cumulés, à relire avant tout ajout dans une fiche)", ...lines].join("\n");
}

export async function alternativesDigest(env, names) {
    const [{ results: rows }] = await env.DB.batch([
        env.DB.prepare("SELECT slug, alt, up, down, proposed FROM alternative_votes WHERE week > 0"),
        env.DB.prepare("UPDATE alternative_votes SET week = 0 WHERE week > 0"),
    ]);
    if (!rows.length) return;
    await fetch(env.MATTERMOST_WEBHOOK_URL, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text: alternativesDigestText(rows, names) }),
    });
}
