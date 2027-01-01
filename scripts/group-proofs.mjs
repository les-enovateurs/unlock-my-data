#!/usr/bin/env node
/**
 * Internal dashboard of the links between services and groups: which are proven, which are not.
 *   npm run group-proofs              writes local-tools/group-proofs.html (git-ignored)
 *   npm run group-proofs -- --check   also rereads each source and looks for the quote
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', eacute: 'é', egrave: 'è', agrave: 'à', ecirc: 'ê', ccedil: 'ç', reg: '®', trade: '™', copy: '©', ndash: '–', mdash: '—' };

/** Same text whatever the markup, the spacing or the style of apostrophes and quotation marks. */
export function plainText(html) {
  return html
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<\/?(?:a|b|i|u|em|strong|span|font|sup|sub|ix:[a-z]+)\b[^>]*>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m)
    .replace(/[’‘]/g, "'").replace(/[“”]/g, '"')
    .replace(/[\u00ad\u200b]/g, '').replace(/\s+/g, ' ').trim();
}

export function statusOf(fiche) {
  const types = (fiche.group_proofs ?? []).map((p) => p.type);
  return types.includes('legal') ? 'proven' : types.length ? 'to confirm' : 'no proof';
}

// Some sites turn away a bare user agent, and pick the language from this header.
const HEADERS = {
  'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
  'accept-language': 'en-US,en;q=0.9',
};

async function readSource(url) {
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const body = Buffer.from(await res.arrayBuffer());
  if (body.subarray(0, 4).toString() !== '%PDF') return plainText(body.toString());
  // A bare "<" in a PDF is text, not the start of a tag.
  return plainText(execFileSync('pdftotext', ['-q', '-', '-'], { input: body, maxBuffer: 1 << 28 }).toString().replaceAll('<', '&lt;'));
}

async function checkQuotes(rows) {
  const sources = new Map();
  for (const { proofs } of rows) for (const { url } of proofs) if (!sources.has(url)) sources.set(url, readSource(url).catch((e) => e));
  for (const row of rows) {
    row.checks = await Promise.all(row.proofs.map(async ({ url, quote }) => {
      const text = await sources.get(url);
      if (text instanceof Error) return `unreadable: ${text.message}`;
      return text.includes(plainText(quote)) ? 'found' : 'QUOTE NOT FOUND';
    }));
  }
}

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const LABELS = { proven: 'Prouvé', 'to confirm': 'À confirmer', 'no proof': 'Sans preuve' };

function html(rows) {
  const count = (s) => rows.filter((r) => r.status === s).length;
  const body = rows.map((r) => `<tr data-status="${r.status}"><td>${esc(r.groupName)}${r.size > 1 ? ` <small>(${r.size} services)</small>` : ''}</td><td>${esc(r.name)}</td><td class="${r.status.replace(' ', '-')}">${LABELS[r.status]}</td><td>${r.proofs.map((p, i) => `<p>${p.type === 'legal' ? 'Juridique' : 'Technique'} : <a href="${esc(p.url)}">${esc(p.title)}</a>, ${esc(p.checked_at)}${r.checks ? ` <b>[${esc(r.checks[i])}]</b>` : ''}<br><q>${esc(p.quote)}</q></p>`).join('')}</td></tr>`).join('\n');
  return `<!doctype html><html lang="fr"><meta charset="utf-8"><title>Preuves des groupes</title>
<style>body{font:15px system-ui;margin:2rem auto;max-width:1100px;padding:0 1rem}table{border-collapse:collapse;width:100%}th,td{text-align:left;vertical-align:top;padding:.6rem;border-bottom:1px solid #ddd}p{margin:0 0 .4rem}.proven{color:#17653a}.to-confirm{color:#8a5300}.no-proof{color:#a3162a}small{color:#555}</style>
<h1>Preuves des groupes</h1>
<p>${rows.length} fiches : ${count('proven')} prouvées, ${count('to confirm')} à confirmer, ${count('no proof')} sans preuve.</p>
<p><label>Afficher <select onchange="for(const r of document.querySelectorAll('[data-status]'))r.hidden=this.value&&r.dataset.status!==this.value"><option value="">tout</option>${Object.entries(LABELS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label></p>
<table><thead><tr><th>Groupe<th>Service<th>Statut<th>Preuves</thead><tbody>${body}</tbody></table></html>`;
}

async function main() {
  const groups = readJson('public/data/groups.json');
  const rows = readJson('public/data/manual/slugs.json')
    .map(({ slug }) => [slug, readJson(`public/data/manual/${slug}.json`)])
    .filter(([, f]) => f.group)
    .map(([slug, f]) => ({ slug, name: f.name, group: f.group, groupName: groups[f.group]?.name ?? f.group, status: statusOf(f), proofs: f.group_proofs ?? [] }));
  for (const row of rows) row.size = rows.filter((r) => r.group === row.group).length;
  rows.sort((a, b) => (b.size > 1) - (a.size > 1) || a.groupName.localeCompare(b.groupName) || a.name.localeCompare(b.name));
  const check = process.argv.includes('--check');
  if (check) await checkQuotes(rows);
  const out = path.join(root, 'local-tools/group-proofs.html');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, html(rows));
  for (const s of Object.keys(LABELS)) console.log(`${s}: ${rows.filter((r) => r.status === s).length}`);
  const bad = rows.flatMap((r) => (r.checks ?? []).flatMap((c, i) => (c === 'found' ? [] : [`${r.slug}: ${c} ${r.proofs[i].url}`])));
  for (const line of bad) console.log(line);
  console.log(out);
  process.exitCode = bad.length ? 1 : 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
