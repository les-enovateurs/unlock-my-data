import assert from 'node:assert/strict';
import { test } from 'node:test';
import { plainText, statusOf } from './group-proofs.mjs';

test('a quote is found whatever the markup, entities and apostrophes', () => {
  const page = plainText("<script>x</script><p>Waze&nbsp;is a <b>Google</b>\n company.</p><p>L&rsquo;&eacute;diteur</p>");
  assert.equal(page, "Waze is a Google company. L'éditeur");
  assert.ok(page.includes(plainText('L’éditeur')));
});

test('a technical source alone proves nothing', () => {
  assert.equal(statusOf({}), 'no proof');
  assert.equal(statusOf({ group_proofs: [{ type: 'technical' }] }), 'to confirm');
  assert.equal(statusOf({ group_proofs: [{ type: 'technical' }, { type: 'legal' }] }), 'proven');
});
