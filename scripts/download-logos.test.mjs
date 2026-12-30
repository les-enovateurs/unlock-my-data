import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { toDirectImageUrl } from './download-logos.mjs';

test('Wikipedia media-viewer link resolves to the file itself', () => {
  assert.equal(
    toDirectImageUrl('https://fr.wikipedia.org/wiki/Deezer#/media/Fichier:Logo_Deezer_2023.svg'),
    'https://fr.wikipedia.org/wiki/Special:FilePath/Logo_Deezer_2023.svg',
  );
});

test('direct image link is left untouched', () => {
  const url = 'https://upload.wikimedia.org/wikipedia/commons/a/b/Logo.svg';
  assert.equal(toDirectImageUrl(url), url);
});

test('Commons file page resolves to the file itself', () => {
  assert.equal(
    toDirectImageUrl('https://commons.wikimedia.org/wiki/File:Tuta_logo.svg'),
    'https://commons.wikimedia.org/wiki/Special:FilePath/Tuta_logo.svg',
  );
});

test('a new logo URL replaces the webp already on disk', async (t) => {
  // The script works from its own location: run a copy in a throwaway project.
  const repo = path.join(import.meta.dirname, '..');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'logos-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const dir of ['scripts', 'public/data/manual', 'public/img/logos']) fs.mkdirSync(path.join(root, dir), { recursive: true });
  fs.symlinkSync(path.join(repo, 'node_modules'), path.join(root, 'node_modules'));
  fs.copyFileSync(path.join(repo, 'scripts/download-logos.mjs'), path.join(root, 'scripts/download-logos.mjs'));

  const square = (width) => sharp({ create: { width, height: 10, channels: 3, background: 'red' } });
  const webp = path.join(root, 'public/img/logos/acme.webp');
  fs.writeFileSync(webp, await square(10).webp().toBuffer());
  const fiche = path.join(root, 'public/data/manual/acme.json');
  const logo = `data:image/png;base64,${(await square(20).png().toBuffer()).toString('base64')}`;
  fs.writeFileSync(fiche, JSON.stringify({ name: 'Acme', logo }));

  execFileSync(process.execPath, [fs.realpathSync(path.join(root, 'scripts/download-logos.mjs'))]);

  assert.equal((await sharp(fs.readFileSync(webp)).metadata()).width, 20);
  assert.equal(JSON.parse(fs.readFileSync(fiche, 'utf8')).logo, '/img/logos/acme.webp');
});
