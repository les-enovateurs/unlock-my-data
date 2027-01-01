import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mergeSuggestion } from './merge-suggestions.mjs';

const missions = () => [
  { id: 'messaging', apps: [] },
  { id: 'travel', apps: [{ name: 'Airbnb', slug: 'airbnb-inc' }] },
  { id: 'food', apps: [{ name: "McDonald's", slug: 'mcdonalds' }] },
  { id: 'loyalty', apps: [{ name: "McDonald's", slug: 'mcdonalds' }] },
];

test('a new app joins the chosen mission', () => {
  const m = missions();
  mergeSuggestion(m, 'wedo', { name: 'WeDo', url: 'https://wedo.example', mission: 'messaging', requested_by: 'A', reason: 'x' });
  assert.deepEqual(m[0].apps, [{ name: 'WeDo', slug: 'wedo', url: 'https://wedo.example', requested_by: ['A'] }]);
});

test('a listed app only gains the organisation, once, wherever it is listed', () => {
  const m = missions();
  for (const requested_by of ['Média A', 'media a', 'B']) {
    mergeSuggestion(m, 'airbnb', { name: 'AirBnB', mission: 'messaging', requested_by });
  }
  mergeSuggestion(m, 'mcdonalds', { name: 'McDonalds', mission: 'food', requested_by: 'A' });
  assert.deepEqual(m[0].apps, []);
  assert.deepEqual(m[1].apps, [{ name: 'Airbnb', slug: 'airbnb-inc', requested_by: ['Média A', 'B'] }]);
  assert.deepEqual([m[2].apps[0].requested_by, m[3].apps[0].requested_by], [['A'], ['A']]);
});

test('an unusable suggestion changes nothing', () => {
  const m = missions();
  const good = { name: 'WeDo', mission: 'messaging', requested_by: 'A' };
  for (const bad of [{ mission: 'nope' }, { requested_by: '' }, { url: 'javascript:alert(1)' }]) {
    assert.throws(() => mergeSuggestion(m, 'wedo', { ...good, ...bad }));
  }
  assert.deepEqual(m, missions());
});
