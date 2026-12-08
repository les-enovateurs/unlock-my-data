import { test } from "node:test";
import assert from "node:assert/strict";
import { alternativeVote, alternativesDigestText } from "./alternatives.js";

const ORIGIN = "https://unlock-my-data.com";

function fakeDb() {
    const calls = [];
    return { calls, prepare: (sql) => ({ bind: (...args) => ({ run: async () => calls.push({ sql, args }) }) }) };
}

const send = (DB, slug, body, origin = ORIGIN) =>
    alternativeVote(new Request(`${ORIGIN}/api/alternatives/${slug}`, {
        method: "POST", headers: { Origin: origin, "content-type": "application/json" }, body: JSON.stringify(body),
    }), { DB }).then((r) => r.status);

test("a vote on a catalogue alternative is counted in its own column", async () => {
    const DB = fakeDb();
    assert.equal(await send(DB, "whatsapp", { alt: "signal", kind: "down" }), 204);
    assert.match(DB.calls[0].sql, /down = down \+ 1/);
    assert.deepEqual(DB.calls[0].args, ["whatsapp", "signal"]);
});

test("a service without a fiche can be proposed by name", async () => {
    const DB = fakeDb();
    assert.equal(await send(DB, "zoom", { alt: "Jitsi Meet", kind: "propose" }), 204);
    assert.match(DB.calls[0].sql, /proposed = proposed \+ 1/);
});

test("links, Markdown, unknown kinds and self-votes are refused", async () => {
    const DB = fakeDb();
    for (const body of [
        { alt: "evil.com", kind: "propose" },
        { alt: "[x](http://a)", kind: "propose" },
        { alt: "signal", kind: "admin" },
        { alt: "whatsapp", kind: "up" },
        { kind: "up" },
    ]) assert.equal(await send(DB, "whatsapp", body), 400, JSON.stringify(body));
    assert.equal(DB.calls.length, 0);
});

test("votes from another site are refused", async () => {
    const DB = fakeDb();
    assert.equal(await send(DB, "whatsapp", { alt: "signal", kind: "up" }, "https://example.org"), 403);
    assert.equal(DB.calls.length, 0);
});

test("the digest names services and lists proposals", () => {
    const text = alternativesDigestText(
        [{ slug: "zoom", alt: "Jitsi Meet", up: 0, down: 0, proposed: 2 }, { slug: "whatsapp", alt: "signal", up: 3, down: 1, proposed: 0 }],
        { whatsapp: "WhatsApp", signal: "Signal", zoom: "Zoom" },
    );
    assert.match(text, /WhatsApp → Signal : 3 pertinente, 1 pas pertinente/);
    assert.match(text, /Zoom → Jitsi Meet : proposée 2 fois/);
});
