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
  assert.equal(tr.achievementEyebrow, 'BAŞARILAR');
  assert.equal(en.achievementEyebrow, 'ACHIEVEMENTS');
  assert.equal(en.perfect, 'Swish');
  assert.equal(en.bounce, 'Bank!');
  assert.equal(tr.retryText, 'Son potaya dön, devam et.');
  assert.equal(en.retryText, 'Return to your last hoop and keep playing.');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.doesNotMatch(html, /Başarım|Son hoop/);
  assert.match(html, /data-i18n="retryText">Son potaya dön, devam et\.</);
  assert.match(html, /data-i18n="bounceBaskets">Duvar Basketleri</);
});

const achievementNames = {
  perfect_streak_5: ['Kıvılcım', 'Spark'],
  perfect_streak_10: ['Alev Aldı', 'On Fire'],
  perfect_streak_20: ['Harladı', 'Blazing'],
  perfect_streak_30: ['Hall of Flame', 'Hall of Flame'],
  high_score_200: ['İki Yüz', 'Two Hundred'],
  high_score_350: ['Üç Yüz Elli', 'Three Fifty'],
  high_score_500: ['Beş Yüz', 'Five Hundred'],
  high_score_700: ['Yedi Yüz', 'Seven Hundred'],
  high_score_1000: ['Hall of Flame', 'Hall of Flame'],
  run_bounce_5: ['Sek Sek', 'Hopscotch'],
  run_bounce_10: ['Duvar Dansı', 'Wall Dance'],
  run_bounce_20: ['Pinball Kralı', 'Wall Pinball'],
  lifetime_bounce_20: ['Duvarla Tanış', 'Meet the Wall'],
  lifetime_bounce_50: ['Duvar Dostu', 'Wall Buddy'],
  lifetime_bounce_100: ['Duvar Fısıldayan', 'Wall Whisperer'],
  daily_login_7: ['Saha Müdavimi', 'Court Regular'],
  daily_login_14: ['Ritim Tutturdu', 'In Rhythm'],
  daily_login_30: ['Potadan Kopamayan', 'Hoop Devotee'],
  ball_collection_5: ['Top Çantası', 'Ball Bag'],
  ball_collection_10: ['Top Bende', 'Ballin’'],
  ball_collection_20: ['İkinci Raf', 'Second Shelf'],
  ball_collection_30: ['Top Dolabı', 'Ball Cabinet'],
  ball_collection_all: ['Tam Kadro', 'Full Rack'],
  double_bounce_basket: ['Çifte Sek', 'Double Bank'],
  theme_collection_all: ['Her Sahada', 'Every Court'],
  first_shot_bounce: ['Duvardan Açılış', 'Opening Bank'],
  last_second_timed_basket: ['Son Saniye', 'At the Buzzer']
};

test('every achievement keeps its id and has the agreed unique localized name', () => {
  const game = loadGame();
  const definitions = JSON.parse(game.evaluate('JSON.stringify(ACHIEVEMENTS)'));
  const strings = translations();
  assert.deepEqual(definitions.map(({ id }) => id), Object.keys(achievementNames));
  for (const [index, language] of ['tr', 'en'].entries()) {
    const names = definitions.map(({ id, nameKey }) => {
      assert.equal(strings[language][nameKey], achievementNames[id][index], id);
      return strings[language][nameKey];
    });
    const sharedNames = new Map([
      ['Hall of Flame', ['achievementPerfect30Name', 'achievementScore1000Name']]
    ]);
    for (const name of new Set(names)) {
      const keys = definitions.filter(({ nameKey }) => strings[language][nameKey] === name).map(({ nameKey }) => nameKey);
      if (sharedNames.has(name)) assert.deepEqual(keys, sharedNames.get(name), language);
      else assert.equal(keys.length, 1, `${language}: ${name}`);
    }
  }
});

test('achievement descriptions preserve streak, wall and login conditions', () => {
  const { tr, en } = translations();
  for (const n of [5, 10, 20, 30]) {
    assert.equal(tr[`achievementPerfect${n}Description`], `Üst üste ${n} deliksiz at.`);
    assert.equal(en[`achievementPerfect${n}Description`], `Make ${n} swishes in a row.`);
  }
  for (const n of [20, 50, 100]) {
    assert.equal(tr[`achievementLifetimeBounce${n}Description`], `Toplam ${n} duvar basketi at.`);
    assert.equal(en[`achievementLifetimeBounce${n}Description`], `Bank ${n} shots in total.`);
  }
  for (const n of [7, 14, 30]) {
    assert.equal(tr[`achievementDaily${n}Description`], `${n} gün art arda oyuna gir.`);
    assert.equal(en[`achievementDaily${n}Description`], `Visit the game for ${n} consecutive days.`);
  }
  for (const n of [20, 30])
  {
    assert.equal(tr[`achievementBall${n}Description`], `En az ${n} top görünümüne sahip ol.`);
    assert.equal(en[`achievementBall${n}Description`], `Own at least ${n} ball styles.`);
  }
  assert.equal(tr.achievementDoubleBounceDescription, 'Tek atışta duvardan iki kez sektirip basket at.');
  assert.equal(en.achievementDoubleBounceDescription, 'Make a basket after two wall bounces in one shot.');
});

test('existing achievement unlocks and claims survive the display rename', () => {
  const game = loadGame();
  const ids = Object.keys(achievementNames);
  const normalized = JSON.parse(game.evaluate(`JSON.stringify(normalizeAchievementState({
    unlockedIds: ${JSON.stringify(ids)}, claimedIds: ${JSON.stringify(ids)}
  }))`));
  assert.deepEqual(normalized.unlockedIds, ids);
  assert.deepEqual(normalized.claimedIds, ids);
});

const shelf_names = [
  ['Halkalı', 'Ring Planet'], ['Roket', 'Rocket'], ['Çift Kuyruk', 'Comet'],
  ['Astronot', 'Astronaut'], ['Uçan Daire', 'Saucer'], ['Denizanası', 'Jellyfish'],
  ['Kaplumbağa', 'Turtle'], ['Palyaço', 'Clownfish'], ['Vatoz', 'Manta Ray'], ['Denizyıldızı', 'Sea Star'],
  ['Pembe Halka', 'Doughnut'], ['Nane Şekeri', 'Peppermint'], ['Kurabiye', 'Cookie'],
  ['Buzlu Çubuk', 'Ice Pop'], ['Jöle', 'Jelly Mold'], ['Panda', 'Panda'],
  ['Kurbağa', 'Frog'], ['Tilki', 'Fox'], ['Penguen', 'Penguin'], ['Aslan', 'Lion'],
  ['Gökkuşağı', 'Rainbow'], ['Kar Tanesi', 'Snowflake'], ['Hortum', 'Twister'],
  ['Damla', 'Raindrop'], ['Esinti', 'Windsock'], ['Tenis Topu', 'Tennis Ball'],
  ['Sekizli', 'Eight Ball'], ['Tüylü Top', 'Shuttlecock'], ['Ragbi Topu', 'Rugby Ball'], ['Plaj Topu', 'Beach Ball']
];

test('new shop balls use the catalogue names and show their descriptions above the purchase copy', () =>
{
  let game;
  let ids;
  let skin;
  let name;
  let description;
  let index;
  let locale;

  game = loadGame();
  game.evaluate('coins = 500; ensureAudio = () => {}; playGameSound = () => {}');
  ids = JSON.parse(game.evaluate('JSON.stringify(BALL_SKIN_DISPLAY_ORDER.slice(14))'));
  assert.equal(ids.length, shelf_names.length);
  for (index = 0; index < ids.length; index += 1)
  {
    skin = ids[index];
    for (const [column, language] of ['tr', 'en'].entries())
    {
      locale = JSON.stringify(language);
      game.evaluate(`language = ${locale}; selectBallSkin("${skin}")`);
      name = game.evaluate('shopDialogTitle.textContent');
      description = game.evaluate('shopDialogDescription.textContent');
      assert.equal(name, shelf_names[index][column], skin);
      assert.equal(description, game.evaluate(`TRANSLATIONS[${locale}].${skin}Description`));
      assert.ok(description && description !== skin + 'Description', skin);
      assert.equal(game.evaluate('shopDialogDescription.hidden'), false);
      assert.equal(game.evaluate('shopDialogText.textContent'), game.evaluate(`formatPurchaseCopy(ECONOMY_PRICES.ball.${skin}).text`));
      assert.equal(game.evaluate('shopDialogDetail.textContent'), game.evaluate(`formatPurchaseCopy(ECONOMY_PRICES.ball.${skin}).detail`));
      game.evaluate('cancelShopDialog()');
    }
  }
  game.evaluate('selectBallSkin("zebra")');
  assert.equal(game.evaluate('shopDialogDescription.hidden'), true);
});

test('court shop order, translated labels and prices match the catalogue', () =>
{
  let game;
  let rows;
  let order;
  let expected;
  let row;

  game = loadGame();
  rows = [
    ['snowPass', 'Kar Geçidi', 'Snow Pass', 200],
    ['pipeReef', 'Mercan Koyu', 'Pipe Reef', 300],
    ['spaceDock', 'Uzay Rıhtımı', 'Space Dock', 450],
    ['cloudForest', 'Sis Ormanı', 'Cloud Forest', 250],
    ['lavaFalls', 'Lav Şelalesi', 'Lava Falls', 500],
    ['candyVale', 'Şeker Vadisi', 'Candy Vale', 350]
  ];
  expected = ['gym', 'sunset', 'rooftop', 'minimal', 'neon'];
  for (row of rows)
  {
    expected.push(row[0]);
    game.evaluate('language = "tr"');
    assert.equal(game.evaluate(`t(THEMES.${row[0]}.nameKey)`), row[1]);
    game.evaluate('language = "en"');
    assert.equal(game.evaluate(`t(THEMES.${row[0]}.nameKey)`), row[2]);
    assert.equal(game.evaluate(`ECONOMY_PRICES.theme.${row[0]}`), row[3]);
  }
  order = Array.from(game.evaluate('THEME_DISPLAY_ORDER'));
  assert.deepEqual(order, expected);
});
