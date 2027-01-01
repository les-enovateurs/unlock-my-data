import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import Ajv from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { checkGroups, checkProviders, checkUniqueAppIds, detectLanguage, findPairs } from './check-data.mjs';

test('detectLanguage', () => {
  assert.equal(detectLanguage('Vous pouvez demander la suppression de vos données par email'), 'fr');
  assert.equal(detectLanguage('You can request the deletion of your data by email'), 'en');
  assert.equal(detectLanguage('Google LLC'), null);
  assert.equal(detectLanguage('https://example.com/privacy'), null);
  assert.equal(detectLanguage('https://www.mgel.fr/charte-de-la-protection-des-donnees/'), null);
});

test('findPairs flags wrong language, untranslated text and key drift', () => {
  const findings = [];
  findPairs(
    {
      comments_fr: 'Les données sont stockées aux États-Unis par le groupe',
      comments_en: 'Les données sont stockées aux États-Unis par le groupe',
      response_delay_fr: 'Un mois pour les demandes',
      response_delay_en: 'Un mois pour les demandes de la plupart des clients',
      i18n: { fr: { a: 'x', b: 'y' }, en: { a: 'x', c: 'z' } },
      quotes: [{ quote: 'We share your data with the partners of the group', quote_en: 'We share your data with the partners of the group' }],
      privacy_policy_quote_fr: 'We share your data with the partners of the group',
      privacy_policy_quote_en: 'We share your data with the partners of the group',
    },
    'fiche',
    (rule, where) => findings.push(`${rule} @ ${where}`)
  );
  assert.deepEqual(findings.sort(), [
    'EN text looks French @ fiche.response_delay_fr',
    'FR and EN text identical (untranslated) @ fiche.comments_fr',
    'key missing in EN @ fiche.i18n.b',
    'key missing in FR @ fiche.i18n.c',
  ]);
});

test('checkUniqueAppIds flags a Play Store id used by two fiches', () => {
  const found = [];
  checkUniqueAppIds(
    { a: { playstore: { id: 'x' } }, b: { playstore: { id: 'x' } }, c: { playstore: { id: 'y' } }, d: {} },
    (rule, where) => found.push(where),
  );
  assert.deepEqual(found, ['x: a, b']);
});

const schema = JSON.parse(fs.readFileSync(new URL('../schemas/service.schema.json', import.meta.url), 'utf8'));

// The documentation is generated from these descriptions (#631).
test('checkProviders flags unknown providers and missing fiches', () => {
  const found = [];
  checkProviders(
    { ikea: { leaks: [{ provider: 'yotpo' }, {}] }, macif: { leaks: [{ provider: 'almeris' }] } },
    { yotpo: { name: 'Yotpo' }, maileva: { name: 'Maileva', service: 'maileva' } },
    (rule, where) => found.push(where),
  );
  assert.deepEqual(found, ['macif: almeris', 'maileva: maileva']);
});

test('checkGroups flags a group missing from groups.json', () => {
  const found = [];
  checkGroups({ gmail: { group: 'google' }, waze: { group: 'gogle' }, vinted: {} }, { google: { name: 'Google' } }, (rule, where) => found.push(where));
  assert.deepEqual(found, ['waze: gogle']);
});

test('every schema attribute is described', () => {
  const missing = [];
  const visit = (node, at) => {
    for (const [key, attribute] of Object.entries(node.properties ?? {})) {
      if (!attribute.description) missing.push(`${at}${key}`);
    }
  };
  visit(schema, '');
  for (const [name, def] of Object.entries(schema.$defs)) {
    if (!def.description) missing.push(name);
    visit(def, `${name}.`);
  }
  assert.deepEqual(missing, []);
});

test('mandatory attributes, alone and in pairs', () => {
  const ajv = new Ajv();
  addFormats(ajv);
  const validate = ajv.compile(schema);
  const minimal = { name: 'Acme', country_code: 'fr', created_at: '2026-01-01', created_by: 'Alice' };
  assert.ok(validate(minimal));
  for (const key of Object.keys(minimal)) {
    const { [key]: _omitted, ...rest } = minimal;
    assert.ok(!validate(rest), `${key} should be mandatory`);
  }
  assert.ok(!validate({ ...minimal, status: 'published' }), 'status needs a logo');
  assert.ok(!validate({ ...minimal, updated_at: '2026-01-02' }), 'updated_at needs updated_by');
});
