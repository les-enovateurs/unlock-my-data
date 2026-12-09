import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkUniqueAppIds, detectLanguage, findPairs } from './check-data.mjs';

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
