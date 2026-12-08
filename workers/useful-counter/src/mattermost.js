// Throws on a refused post so the caller keeps the week's counts and the cron run shows as failed.
export async function postToMattermost(env, text) {
    const r = await fetch(env.MATTERMOST_WEBHOOK_URL, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text }),
    });
    if (!r.ok) throw new Error(`Mattermost webhook ${r.status}: ${await r.text()}`);
}
