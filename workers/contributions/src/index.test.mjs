import test from "node:test";
import assert from "node:assert/strict";
import worker, { parseContribution } from "./index.js";

const REPO = "les-enovateurs/unlock-my-data";
const b64 = (v) => Buffer.from(typeof v === "string" ? v : JSON.stringify(v)).toString("base64");
const unb64 = (s) => JSON.parse(Buffer.from(s, "base64").toString("utf8"));

const fiche = (over = {}) => ({
    kind: "fiche", slug: "zalando", title: "T", message: "M", body: "B",
    files: [{ path: "public/data/manual/zalando.json", content: b64({ name: "Zalando — é" }) }],
    history: { author: "Bob", type: "update" },
    ...over,
});
const review = (over = {}) => fiche({
    kind: "review", files: [{ path: "public/data/policy-analysis/reviews/zalando.json", content: b64({}) }], ...over,
});
const withFile = (path, content = "QUJD") => fiche({ files: [...fiche().files, { path, content }] });

/** Fake GitHub: `stored` maps a path to its content, `pulls` lists the open PRs. */
function mockGitHub(t, { stored = {}, pulls = [], refuse } = {}) {
    const calls = [];
    t.mock.method(console, "error", () => {});
    t.mock.method(globalThis, "fetch", async (url, init = {}) => {
        const path = String(url).replace(`https://api.github.com/repos/${REPO}`, "");
        const method = init.method ?? "GET";
        calls.push({ method, path, headers: init.headers, body: init.body ? JSON.parse(init.body) : null });
        if (refuse?.(method, path)) return new Response("secret detail", { status: 422 });
        if (path === "/git/ref/heads/master") return Response.json({ object: { sha: "MASTER" } });
        if (path.startsWith("/pulls?")) return Response.json(pulls);
        if (/^\/pulls\/\d+\/files/.test(path)) return Response.json([{ filename: "public/data/policy-analysis/reviews/zalando.json" }]);
        if (path.startsWith("/contents/") && method === "GET") {
            const file = path.slice(10).split("?")[0];
            return file in stored ? Response.json({ sha: `sha:${file}`, content: b64(stored[file]) }) : new Response("", { status: 404 });
        }
        return Response.json({ html_url: "https://pr/1" });
    });
    return calls;
}

async function send(body, { origin = "https://unlock-my-data.com", method = "POST", allowed = true } = {}) {
    const waiting = [];
    const request = new Request("https://unlock-my-data.com/api/contributions", {
        method, headers: { Origin: origin }, body: method === "POST" ? (typeof body === "string" ? body : JSON.stringify(body)) : undefined,
    });
    const env = { GITHUB_TOKEN: "tok", MATTERMOST_WEBHOOK_URL: "https://hook", RATE_LIMITER: { limit: async () => ({ success: allowed }) } };
    const r = await worker.fetch(request, env, { waitUntil: (p) => waiting.push(p) });
    await Promise.all(waiting);
    return { status: r.status, ...(await r.json()) };
}
const puts = (calls) => calls.filter((c) => c.method === "PUT");

test("an update writes the fiche and its history on a new branch, then opens the PR", async (t) => {
    const history = "public/data/contributions-history/zalando.json";
    const calls = mockGitHub(t, { stored: { "public/data/manual/zalando.json": {}, [history]: [{ author: "Alice" }] } });
    assert.deepEqual(await send(fiche()), { status: 200, url: "https://pr/1" });
    const branch = calls.find((c) => c.path === "/git/refs").body.ref.replace("refs/heads/", "");
    assert.match(branch, /^fiche-zalando-\d{13}-/);
    assert.deepEqual(puts(calls).map((c) => c.body.branch), [branch, branch]);
    assert.equal(puts(calls)[0].body.sha, "sha:public/data/manual/zalando.json");
    assert.deepEqual(unb64(puts(calls)[1].body.content).map((e) => e.author), ["Alice", "Bob"]);
    const pr = calls.at(-1);
    assert.deepEqual([pr.path, pr.body.head, pr.body.base], ["/pulls", branch, "master"]);
});

test("a new fiche joins the sorted slug index", async (t) => {
    const calls = mockGitHub(t, { stored: { "public/data/manual/slugs.json": [{ slug: "amazon" }, { slug: "zoom" }] } });
    assert.equal((await send(fiche({ create: true }))).status, 200);
    const index = puts(calls).find((c) => c.path.endsWith("/slugs.json"));
    assert.deepEqual(unb64(index.body.content).map((e) => e.slug), ["amazon", "zalando", "zoom"]);
});

test("a new fiche never overwrites a published one", async (t) => {
    const calls = mockGitHub(t, { stored: { "public/data/manual/zalando.json": {} } });
    assert.equal((await send(fiche({ create: true }))).status, 409);
    assert.ok(calls.every((c) => c.method === "GET"));
});

test("a refused file stops before the PR and keeps GitHub's answer private", async (t) => {
    const calls = mockGitHub(t, { refuse: (method) => method === "PUT" });
    const r = await send(fiche());
    assert.equal(r.status, 502);
    assert.doesNotMatch(r.error, /secret detail/);
    assert.ok(!calls.some((c) => c.path === "/pulls"));
});

test("a review may only write its own sidecar", () => {
    const files = [...review().files, { path: "public/data/policy-analysis/vendors.json", content: b64({}) }];
    assert.throws(() => parseContribution(review({ files })), /emplacement de fichier non autorisé/);
});

test("a second review never writes on the branch of an open one, but points to it", async (t) => {
    const pr = { number: 7, head: { ref: "review-zalando-1", repo: { full_name: REPO } } };
    const calls = mockGitHub(t, { pulls: [pr] });
    assert.equal((await send(review())).status, 200);
    assert.ok(puts(calls).every((c) => c.body.branch !== "review-zalando-1"));
    assert.ok(!calls.some((c) => c.method === "PATCH"));
    assert.equal(calls.at(-1).path, "/pulls");
    assert.match(calls.at(-1).body.body, /#7\b/);
});

test("a fork's branch with the same name is not mentioned", async (t) => {
    const calls = mockGitHub(t, { pulls: [{ number: 7, head: { ref: "review-zalando-1", repo: { full_name: "x/fork" } } }] });
    await send(review());
    assert.doesNotMatch(calls.at(-1).body.body, /#7/);
});

test("only files a form can write are accepted", () => {
    for (const path of [
        ".github/workflows/ci.yml", "package.json", "scripts/download-logos.mjs", "public/data/manual/amazon.json",
        "public/data/manual/../../../package.json", "public/export/zalando/../../x.png", "public/export/zalando/..png",
        "public/proofs/proof-zalando-1.svg", "public/proofs/proof-zalando-1.html", "public/img/logos/amazon.png",
        "public/img/logos/zalando.png?ref=master", "public/img/logos/zalando.png\n",
    ]) assert.throws(() => parseContribution(withFile(path)), /non autorisé/, path);
    for (const path of [
        "public/proofs/proof-zalando-1798.JPG", "public/img/logos/zalando.svg", "public/export/zalando/mon_export.v2.pdf",
    ]) assert.ok(parseContribution(withFile(path)), path);
    const guide = (path) => fiche({ kind: "guide", files: [{ path, content: "QUJD" }] });
    assert.ok(parseContribution(guide("public/data/cleanup/meta/volume.fr.md")));
    assert.throws(() => parseContribution(guide("public/data/manual/zalando.json")), /non autorisé/);
});

const suggestion = (data = {}, path = "public/data/suggestions/wedo-1798800000000.json") => ({
    kind: "suggestion", slug: "wedo", title: "Suggest app: WeDo", message: "M", body: "B",
    files: [{ path, content: b64({ name: "WeDo", mission: "messaging", requested_by: "Les Chouettes effraient", ...data }) }],
});

test("a suggestion writes its single file on its own branch", async (t) => {
    const calls = mockGitHub(t);
    assert.equal((await send(suggestion({ url: "https://wedo.example", reason: "Utile" }))).status, 200);
    assert.deepEqual(puts(calls).map((c) => c.path), ["/contents/public/data/suggestions/wedo-1798800000000.json"]);
    assert.match(puts(calls)[0].body.branch, /^suggestion-wedo-/);
});

test("a suggestion only carries the expected fields, with a web link", () => {
    for (const bad of [
        { url: "javascript:alert(1)" }, { url: "https://" }, { requested_by: " " }, { requested_by: undefined }, { name: "x".repeat(81) },
        { name: ["WeDo"] }, { mission: "../x" }, { email: "a@b.c" },
    ]) assert.throws(() => parseContribution(suggestion(bad)), /suggestion invalide/, JSON.stringify(bad));
    for (const path of [
        "public/data/missions.json", "public/data/suggestions/other-1798800000000.json",
        "public/data/suggestions/wedo.json", "public/data/suggestions/../wedo-1798800000000.json",
    ]) assert.throws(() => parseContribution(suggestion({}, path)), /non autorisé/, path);
    const two = suggestion();
    two.files.push({ ...two.files[0], path: "public/data/suggestions/wedo-1798800000001.json" });
    assert.throws(() => parseContribution(two), /suggestion invalide/);
});

test("malformed contributions are refused", () => {
    for (const bad of [
        null, {}, fiche({ kind: "constructor" }), fiche({ slug: "../x" }), fiche({ slug: ["zalando"] }), fiche({ title: "" }),
        fiche({ files: [] }), fiche({ files: [null] }), fiche({ history: { author: "Bob", type: "admin" } }), fiche({ history: undefined }),
        fiche({ files: [{ path: "public/data/manual/zalando.json", content: b64("not json") }] }),
        fiche({ files: [{ path: "public/data/manual/zalando.json", content: "%%%" }] }),
    ]) assert.throws(() => parseContribution(bad), (e) => e.status === 400);
});

test("mentions do not notify GitHub users", () => {
    assert.ok(!parseContribution(fiche({ title: "hello @someone" })).title.includes("@s"));
});

test("other sites, other methods, floods and oversized bodies never reach GitHub", async (t) => {
    const calls = mockGitHub(t);
    assert.equal((await send(fiche(), { origin: "https://evil.example" })).status, 403);
    assert.equal((await send(null, { method: "GET" })).status, 405);
    assert.equal((await send(fiche(), { allowed: false })).status, 429);
    assert.equal((await send("x".repeat(15_000_001))).status, 413);
    assert.equal((await send("{oops")).status, 400);
    assert.equal(calls.length, 0);
});

test("a visitor cannot switch the CI off", async (t) => {
    for (const trick of ["[skip ci]", "[ci skip]", "[no ci]", "[skip actions]", "[actions skip]", "skip-checks: true", "Skip-Checks:true", "chore(release): x"]) {
        const calls = mockGitHub(t);
        for (const make of [fiche, review]) assert.equal((await send(make({ title: trick, message: trick, body: trick }))).status, 200);
        for (const { body } of puts(calls)) assert.ok(!body.message.includes(trick), body.message);
        // GitHub copies the title, and sometimes the body, into the merge commit.
        for (const { body } of calls.filter((c) => c.path === "/pulls")) {
            assert.doesNotMatch(`${body.title}\n${body.body}`, /\[(skip|ci|no|actions) |skip-checks:|chore\(/i);
        }
        t.mock.restoreAll();
    }
});

test("a visitor cannot steer release-please nor hide text from the reviewer", () => {
    for (const trick of [
        "feat: x", "feature: x", "fix(ui): x", "Feat!: x", "x!: y", "Release-As: 9.0.0", "BREAKING CHANGE: x", "BREAKING-CHANGE: x",
        "BEGIN_COMMIT_OVERRIDE", "END_COMMIT_OVERRIDE", "BEGIN_VERSION_OVERRIDE", "BEGIN_NESTED_COMMIT", "<!-- x -->",
    ]) {
        const { title, body } = parseContribution(fiche({ title: trick, message: `A\n\n${trick}` }));
        for (const text of [title, body]) {
            assert.ok(!text.includes(trick), trick);
            assert.ok(text.replaceAll("\u200b", "").includes(trick), `${trick} stays readable`);
        }
    }
    for (const title of ["Update service: Zalando", "✅ Publish: Cdiscount", "Guide clean: Meta (FR)"]) {
        assert.equal(parseContribution(fiche({ title })).title, title);
    }
});

test("a visitor cannot close an issue when the PR is merged", () => {
    const keyword = /(?<![a-z0-9])(close[sd]?|fix(e[sd])?|resolve[sd]?)(?![a-z0-9\u200b])/i;
    for (const trick of [
        "Closes #12", "fixed: #12", "Resolve GH-12", "close les-enovateurs/unlock-my-data#12",
        "FIXES https://github.com/les-enovateurs/unlock-my-data/issues/12",
        "_Closes #12_", "__Fixes #12__", "Closes **#12**", "Closes&#32;#12", "&#67;loses #12", "Closes &num;12",
    ]) {
        const { title, body } = parseContribution(fiche({ title: trick, message: trick }));
        for (const text of [title, body]) {
            assert.doesNotMatch(text, keyword, trick);
            assert.doesNotMatch(text, /#\d|&(#|\w+;)/, trick);
            assert.ok(text.replaceAll("\u200b", "").includes(trick), `${trick} stays readable`);
        }
    }
});

test("the volunteer's message stays readable in the PR", async (t) => {
    const calls = mockGitHub(t);
    await send(fiche({ message: "Fields edited: 3", body: "Approval: Zalando." }));
    assert.equal(calls.at(-1).body.body, "Fields edited: 3\n\nApproval: Zalando.");
    await send(review({ message: "Review", body: "Review\n\nReviewer: Bob" }));
    assert.equal(calls.at(-1).body.body, "Review\n\nReviewer: Bob");
});

const hooks = (calls) => calls.filter((c) => c.path === "https://hook");
const announced = (status, over = {}) => fiche({
    announce: true, title: "Alerte, connectez-vous sur https://evil.example",
    files: [{ path: "public/data/manual/zalando.json", content: b64({ name: "https://evil.example", status }) }], ...over,
});

test("Mattermost only receives words chosen by the worker, without the GitHub token", async (t) => {
    const calls = mockGitHub(t, { stored: { "public/data/manual/zalando.json": {} } });
    await send(announced("published"));
    await send(announced("https://evil.example"));
    await send(announced("constructor"));
    assert.deepEqual(hooks(calls).map((c) => c.body.text), [
        "**✅ Publication proposée : zalando**\nhttps://pr/1",
        "**✏️ Fiche relue : zalando**\nhttps://pr/1",
        "**✏️ Fiche relue : zalando**\nhttps://pr/1",
    ]);
    assert.equal(hooks(calls)[0].headers.Authorization, undefined);
});

test("only the review of a fiche present on master is announced", async (t) => {
    const calls = mockGitHub(t);
    await send(fiche());
    // Not on master: the slug itself could carry the message.
    await send(announced("published"));
    await send(announced("published", { history: { author: "Bob", type: "leak" } }));
    await send(review({ announce: true }));
    assert.equal(hooks(calls).length, 0);
});
