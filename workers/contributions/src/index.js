// Opens the pull requests of the contribution forms. The GitHub token lives here
// because anything shipped to the browser is public. Everything received is
// untrusted: only the files a form can legitimately write are accepted, always on
// a fresh branch, never on master.
const REPO = "les-enovateurs/unlock-my-data";
const API = `https://api.github.com/repos/${REPO}`;
const MAX_BYTES = 15_000_000;
const MAX_FILES = 12;

const SLUG = /^[a-z0-9-]{1,80}$/;
const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/;
const HISTORY_TYPES = ["create", "update", "leak", "vulnerability"];

const fichePath = (slug) => `public/data/manual/${slug}.json`;
const reviewPath = (slug) => `public/data/policy-analysis/reviews/${slug}.json`;

/** Files each form may write. No SVG in proofs: served from our domain, it could run scripts. */
const ALLOWED_PATHS = {
    fiche: (slug) => [
        fichePath(slug),
        new RegExp(`^public/proofs/proof-${slug}-\\d+\\.(png|jpe?g|webp|gif|avif|heic)$`, "i"),
        new RegExp(`^public/img/logos/${slug}\\.(png|jpe?g|webp|gif|avif|svg)$`, "i"),
        new RegExp(`^public/export/${slug}/[\\w-][\\w.-]*\\.(zip|pdf|png|jpe?g)$`, "i"),
    ],
    // A fiche can point to the guide of its parent group: the folder is not always the slug.
    guide: () => [/^public\/data\/(migrations|cleanup)\/[a-z0-9-]+\/[a-z0-9-]+\.(fr|en)\.md$/],
    review: (slug) => [reviewPath(slug)],
    "policy-text": (slug) => [
        `public/data/policy-analysis/text/${slug}.md`,
        `public/data/policy-analysis/text/${slug}.meta.json`,
    ],
    suggestion: (slug) => [new RegExp(`^public/data/suggestions/${slug}-\\d{13}\\.json$`)],
};

/** An error whose message can be shown to the volunteer. */
class Refused extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

const isText = (value, max) => typeof value === "string" && value.trim() !== "" && value.length <= max;
/** Text that GitHub or a tool would obey. The title and the description can reach the merge
 *  commit, and release-please reads both to write the changelog and pick the version. */
const COMMANDS = new RegExp([
    "@", // notifies a user
    "\\[|skip(?=-checks)", // [skip ci], skip-checks: true
    "(?<![a-z0-9])(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)(?![a-z0-9])|#(?=\\d)", // "Closes #12" closes an issue on merge
    "&(?=#|\\w+;)", // an HTML entity would rebuild any of these
    "<(?=!--)", // hides text from the reviewer
    "(?:BEGIN|END)(?=_)|Release(?=-As)|BREAKING(?=[ -]CHANGE)", // release-please
    "\\b(?:feat(?:ure)?|fix|docs|style|refactor|perf|test|build|ci|chore|revert|deps)(?=(?:\\([^)\\n]*\\))?!?:)|!(?=:)", // conventional commits
].join("|"), "gi");
/** A zero-width space after the first word keeps the text readable and breaks the command. */
const inert = (text) => text.replace(COMMANDS, "$&\u200b");

const decode = (base64) => new TextDecoder().decode(Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)));
const encode = (text) => btoa(Array.from(new TextEncoder().encode(text), (b) => String.fromCharCode(b)).join(""));

function isJson(base64) {
    try {
        const value = JSON.parse(decode(base64));
        return value !== null && typeof value === "object";
    } catch {
        return false;
    }
}

const SUGGESTION_LIMITS = { name: 80, mission: 40, requested_by: 100, url: 300, reason: 300 };
const SUGGESTION_REQUIRED = ["name", "mission", "requested_by"];

/** These values end up in missions.json, and the link becomes clickable on the site. */
function isSuggestion(base64) {
    const value = JSON.parse(decode(base64));
    return SUGGESTION_REQUIRED.every((key) => Object.hasOwn(value, key))
        && Object.entries(value).every(([key, v]) => Object.hasOwn(SUGGESTION_LIMITS, key) && isText(v, SUGGESTION_LIMITS[key]))
        && SLUG.test(value.mission)
        && (value.url === undefined || (/^https?:\/\//i.test(value.url) && URL.canParse(value.url)));
}

export function parseContribution(input) {
    const { kind, slug, files, title, message, body, create, history, announce } = input ?? {};
    const bad = (why) => new Refused(400, `Contribution refusée : ${why}.`);

    if (!Object.hasOwn(ALLOWED_PATHS, kind ?? "")) throw bad("type inconnu");
    if (typeof slug !== "string" || !SLUG.test(slug)) throw bad("identifiant de service invalide");
    if (!isText(title, 200) || !isText(message, 2000) || !isText(body, 4000)) throw bad("titre ou message invalide");
    if (!Array.isArray(files) || !files.length || files.length > MAX_FILES) throw bad("nombre de fichiers invalide");

    const allowed = ALLOWED_PATHS[kind](slug);
    for (const file of files) {
        const path = file?.path;
        if (typeof path !== "string" || !allowed.some((a) => (typeof a === "string" ? a === path : a.test(path)))) {
            throw bad("format ou emplacement de fichier non autorisé");
        }
        if (typeof file.content !== "string" || !file.content || !BASE64.test(file.content)) throw bad("fichier illisible");
        if (path.endsWith(".json") && !isJson(file.content)) throw bad("données illisibles");
    }
    if (new Set(files.map((f) => f.path)).size !== files.length) throw bad("fichier en double");
    if (kind === "suggestion" && (files.length !== 1 || !isSuggestion(files[0].content))) throw bad("suggestion invalide");
    if (kind === "fiche") {
        if (!files.some((f) => f.path === fichePath(slug))) throw bad("fiche absente");
        if (!isText(history?.author, 100) || !HISTORY_TYPES.includes(history?.type)) throw bad("auteur invalide");
    }

    return {
        kind, slug, files,
        title: inert(title),
        // Some forms already repeat the message in the body.
        body: inert(body.includes(message) ? body : `${message}\n\n${body}`),
        create: kind === "fiche" && create === true,
        history: kind === "fiche" ? { author: history.author.trim(), type: history.type } : null,
        announce: announce === true && kind === "fiche" && create !== true && history.type === "update",
    };
}

function github(token) {
    const call = (method, path, body) =>
        fetch(`${API}${path}`, {
            method,
            headers: {
                Authorization: `Bearer ${token}`,
                Accept: "application/vnd.github+json",
                "X-GitHub-Api-Version": "2022-11-28",
                "User-Agent": "unlock-my-data-forms",
                ...(body ? { "Content-Type": "application/json" } : {}),
            },
            body: body ? JSON.stringify(body) : undefined,
        });
    const must = async (method, path, body) => {
        const r = await call(method, path, body);
        if (!r.ok) throw new Error(`GitHub ${method} ${path}: ${r.status} ${await r.text()}`);
        return r.json();
    };
    /** null when the file does not exist; any other failure throws. */
    const read = async (path, branch) => {
        const r = await call("GET", `/contents/${path}?ref=${branch}`);
        if (r.status === 404) return null;
        if (!r.ok) throw new Error(`GitHub GET ${path}: ${r.status} ${await r.text()}`);
        return r.json();
    };
    const write = (path, branch, content, message, sha) =>
        must("PUT", `/contents/${path}`, { message, content, branch, ...(sha ? { sha } : {}) });
    return { must, read, write };
}

// Slugs are cut to 10 characters: two services can share a prefix.
const branchPrefix = ({ kind, slug }) => `${kind}-${slug.slice(0, 10).replace(/-+$/, "")}-`;

/** The open PR of the same review, to mention it. Never write on its branch: nothing
 *  proves that the sender is its author, and the new file would replace their work.
 *  Forks are skipped: anyone can name a branch "review-…" in theirs. */
async function findOpenPR(gh, contribution) {
    const prefix = branchPrefix(contribution);
    for (const pr of await gh.must("GET", "/pulls?state=open&per_page=100")) {
        if (pr.head?.repo?.full_name !== REPO || !pr.head.ref.startsWith(prefix)) continue;
        const files = await gh.must("GET", `/pulls/${pr.number}/files`);
        if (files.some((f) => f.filename === contribution.files[0].path)) return pr;
    }
    return null;
}

/** The schema check fails any fiche missing from this index. */
async function addToSlugIndex(gh, branch, slug) {
    const path = "public/data/manual/slugs.json";
    const file = await gh.read(path, branch);
    const entries = JSON.parse(decode(file.content.replace(/\s/g, "")));
    if (entries.some((e) => e.slug === slug)) return;
    entries.push({ slug });
    entries.sort((a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
    await gh.write(path, branch, encode(JSON.stringify(entries, null, 2)), `Add ${slug} to manual/slugs.json`, file.sha);
}

/** One history file per service: a shared one made any two PRs conflict. */
async function addToHistory(gh, branch, slug, { author, type }) {
    const path = `public/data/contributions-history/${slug}.json`;
    const file = await gh.read(path, branch);
    const entries = file ? JSON.parse(decode(file.content.replace(/\s/g, ""))) : [];
    entries.push({ author, date: new Date().toISOString().slice(0, 10), type });
    await gh.write(path, branch, encode(JSON.stringify(entries, null, 2) + "\n"), `Update contributions history for ${slug}`, file?.sha);
}

export async function openPullRequest(gh, contribution) {
    const { kind, slug, files, title, body, create, history } = contribution;
    if (create && (await gh.read(fichePath(slug), "master"))) {
        throw new Refused(409, `La fiche ${slug} existe déjà : modifiez-la au lieu d'en créer une nouvelle.`);
    }

    const open = kind === "review" || kind === "policy-text" ? await findOpenPR(gh, contribution) : null;
    // The French and English guides leave in the same millisecond: the time alone is not unique.
    const branch = `${branchPrefix(contribution)}${Date.now()}-${crypto.randomUUID().slice(0, 4)}`;
    const master = await gh.must("GET", "/git/ref/heads/master");
    await gh.must("POST", "/git/refs", { ref: `refs/heads/${branch}`, sha: master.object.sha });

    // Never the visitor's words: "[skip ci]" or "chore(release):" in a commit switches the CI off.
    const message = `Update ${slug} (${kind})`;
    for (const { path, content } of files) {
        const existing = await gh.read(path, branch);
        await gh.write(path, branch, content, message, existing?.sha);
    }
    if (create) await addToSlugIndex(gh, branch, slug);
    if (history) await addToHistory(gh, branch, slug, history);

    const pr = await gh.must("POST", "/pulls", {
        title, head: branch, base: "master",
        body: open ? `${body}\n\n⚠️ Une autre PR est ouverte pour ce service : #${open.number}. À comparer avant de fusionner.` : body,
    });
    return pr.html_url;
}

const ANNOUNCEMENTS = new Map([
    ["published", "✅ Publication proposée"],
    ["changes_requested", "📝 Modifications demandées"],
]);

/** The visitor picks neither the words nor the link. The slug must exist on master,
 *  otherwise it could carry a message of its own. */
async function announceOnMattermost(env, gh, { slug, files }, url) {
    if (!env.MATTERMOST_WEBHOOK_URL || !(await gh.read(fichePath(slug), "master"))) return;
    const { status } = JSON.parse(decode(files.find((f) => f.path === fichePath(slug)).content));
    const r = await fetch(env.MATTERMOST_WEBHOOK_URL, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text: `**${ANNOUNCEMENTS.get(status) ?? "✏️ Fiche relue"} : ${slug}**\n${url}` }),
    });
    if (!r.ok) console.error(`Mattermost webhook ${r.status}`);
}

async function readBody(request) {
    const tooLarge = new Refused(413, "Fichiers trop lourds : 10 Mo maximum au total.");
    if (Number(request.headers.get("Content-Length")) > MAX_BYTES) throw tooLarge;
    const text = await request.text();
    if (text.length > MAX_BYTES) throw tooLarge;
    try {
        return JSON.parse(text);
    } catch {
        throw new Refused(400, "Contribution illisible.");
    }
}

export default {
    async fetch(request, env, ctx) {
        const reply = (status, data) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
        try {
            if (request.method !== "POST") throw new Refused(405, "Méthode non autorisée.");
            if (request.headers.get("Origin") !== new URL(request.url).origin) throw new Refused(403, "Origine non autorisée.");
            // The address only feeds Cloudflare's counter; it is neither stored nor sent to GitHub.
            const { success } = await env.RATE_LIMITER.limit({ key: request.headers.get("CF-Connecting-IP") ?? "unknown" });
            if (!success) throw new Refused(429, "Trop d'envois en peu de temps : réessayez dans une minute.");

            const contribution = parseContribution(await readBody(request));
            const gh = github(env.GITHUB_TOKEN);
            const url = await openPullRequest(gh, contribution);
            if (contribution.announce) {
                ctx.waitUntil(announceOnMattermost(env, gh, contribution, url).catch((e) => console.error(e.message)));
            }
            return reply(200, { url });
        } catch (error) {
            if (error instanceof Refused) return reply(error.status, { error: error.message });
            // GitHub's answer goes to the logs, not to the visitor.
            console.error(error.message);
            return reply(502, { error: "L'envoi vers GitHub a échoué. Réessayez plus tard." });
        }
    },
};
