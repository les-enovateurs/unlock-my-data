import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const script = path.resolve(import.meta.dirname, 'update-services.js');

test('merged fiches without a logo are listed as incomplete, drafts are not', (t) => {
  // The script writes relative to the working directory: run it in a throwaway project.
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'umd-services-'));
  t.after(() => fs.rmSync(cwd, { recursive: true }));
  const write = (file, data) => {
    const target = path.join(cwd, 'public/data', file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, JSON.stringify(data));
  };
  write('manual/smartbox.json', { name: 'Smartbox', leaks: [{}] });
  write('manual/nissan.json', { name: 'Nissan', status: 'published' });
  write('manual/draft.json', { name: 'Draft', status: 'draft' });
  write('manual/shown.json', { name: 'Shown', logo: '/img/logos/shown.webp' });
  write('manual/compared.json', { name: 'Compared' });
  write('compare/compared.json', { name: 'Compared', logo: '/img/logos/compared.webp' });

  execFileSync(process.execPath, [script], { cwd });
  const read = (file) => JSON.parse(fs.readFileSync(path.join(cwd, 'public/data', file), 'utf8'));
  assert.deepEqual(read('incomplete.json'), [{ slug: 'nissan', name: 'Nissan' }, { slug: 'smartbox', name: 'Smartbox' }]);
  assert.deepEqual(read('services.json').map((s) => s.slug), ['compared', 'shown']);
});
