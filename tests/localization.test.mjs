import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadGame } from './helpers/game-harness.mjs';

const translations = () => JSON.parse(loadGame().evaluate('JSON.stringify(TRANSLATIONS)'));

test('translation keys match in both languages and retired copy is absent', () => {
  const { tr, en } = translations();
  assert.deepEqual(Object.keys(tr).sort(), Object.keys(en).sort());
  for (const key of ['ballCollectionHint', 'comingSoon', 'comingSoonText']) {
    for (const strings of [tr, en]) assert.equal(Object.hasOwn(strings, key), false, key);
    assert.doesNotMatch(readFileSync(new URL('../index.html', import.meta.url), 'utf8'), new RegExp(key));
  }
});
