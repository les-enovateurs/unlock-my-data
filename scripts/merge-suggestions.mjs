// Runs after `next build`: adds the suggestions of public/data/suggestions/ to the exported missions.json.
// The sources stay untouched, so there is nothing to commit.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DATA = path.join(path.dirname(fileURLToPath(import.meta.url)), '../public/data');
const MISSIONS = path.join(DATA, 'missions.json');
const SUGGESTIONS = path.join(DATA, 'suggestions');
const EXPORTED = path.join(DATA, '../../out/data/missions.json');

const norm = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const isText = (value) => typeof value === 'string' && value.trim() !== '';

/** Changes `missions` in place. Throws, before any change, when the suggestion cannot be used. */
export function mergeSuggestion(missions, slug, { name, url, mission: id, requested_by: organisation }) {
  if (!isText(name) || !isText(organisation)) throw new Error('name or requested_by is missing');
  if (url !== undefined && !/^https?:\/\//i.test(url)) throw new Error('url is not a web link');
  const mission = missions.find((m) => m.id === id);
  if (!mission) throw new Error(`unknown mission "${id}"`);

  // The name too: the slug of a listed app can differ (Airbnb is "airbnb-inc").
  const listed = missions.flatMap((m) => m.apps).filter((a) => a.slug === slug || norm(a.name) === norm(name));
  if (!listed.length) {
    const app = { name, slug, ...(url && { url }) };
    mission.apps.push(app);
    listed.push(app);
  }
  // An app can sit in several missions.
  for (const app of listed) {
    app.requested_by ??= [];
    if (!app.requested_by.some((o) => norm(o) === norm(organisation))) app.requested_by.push(organisation);
  }
}

function main() {
  const files = fs.existsSync(SUGGESTIONS) ? fs.readdirSync(SUGGESTIONS).filter((f) => f.endsWith('.json')).sort() : [];
  const missions = JSON.parse(fs.readFileSync(MISSIONS, 'utf8'));
  let merged = 0;
  for (const file of files) {
    try {
      const slug = file.match(/^([a-z0-9-]+)-\d{13}\.json$/)?.[1];
      if (!slug) throw new Error('unexpected file name');
      mergeSuggestion(missions, slug, JSON.parse(fs.readFileSync(path.join(SUGGESTIONS, file), 'utf8')));
      merged++;
    } catch (error) {
      console.error(`✗ ${file}: ${error.message}`);
      process.exitCode = 1;
    }
  }
  fs.writeFileSync(EXPORTED, JSON.stringify(missions, null, 2) + '\n');
  console.log(`${merged}/${files.length} suggestions added to the exported missions.json`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
