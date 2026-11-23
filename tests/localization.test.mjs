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

test('player copy uses the agreed swish, bank, achievement and hoop terms', () => {
  const { tr, en } = translations();
  for (const [key, value] of Object.entries(tr)) {
    if (!key.endsWith('Name')) assert.doesNotMatch(value, /perfect|bounce|hoop|başarım|bank shot/i, key);
  }
  for (const [key, value] of Object.entries(en)) {
    if (!key.endsWith('Name')) assert.doesNotMatch(value, /perfect|bounce baskets|^bounce$|^bounce in|lifetime bounce|deliksiz/i, key);
  }
  assert.equal(tr.achievementUnlocked, 'Başarı açıldı');
  assert.equal(tr.achievementGroupPerfect, 'Deliksiz Serisi');
  assert.equal(en.perfect, 'Swish');
  assert.equal(en.bounce, 'Bank!');
  assert.equal(tr.retryText, 'Son potaya dön ve oynamaya devam et.');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.doesNotMatch(html, /Başarım|Son hoop/);
  assert.match(html, /data-i18n="bounceBaskets">Duvar Basketleri</);
});
