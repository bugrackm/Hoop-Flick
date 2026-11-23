import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadGame } from './helpers/game-harness.mjs';

function loadQuietGame() {
  const game = loadGame();
  game.evaluate('ensureAudio = () => {}; playGameSound = () => {}');
  return game;
}

const json = (game, code) => JSON.parse(game.evaluate(`JSON.stringify(${code})`));

test('a day always gets the same three different missions, easy to hard', () => {
  const game = loadQuietGame();
  const a = json(game, 'generateDailyMissions("2026-11-04")');
  const b = json(game, 'generateDailyMissions("2026-11-04")');
  assert.deepEqual(a, b, 'same day, same set');
  assert.equal(a.missions.length, 3);
  assert.equal(new Set(a.missions.map((m) => m.type)).size, 3, 'no duplicate types');
  assert.deepEqual(a.missions.map((m) => m.tier), [0, 1, 2]);
  assert.deepEqual(a.missions.map((m) => m.reward), [15, 25, 40]);
  const days = new Set();
  for (let d = 1; d <= 20; d += 1) {
    days.add(game.evaluate(`generateDailyMissions("2026-12-${String(d).padStart(2, '0')}").missions.map((m) => m.type).join()`));
  }
  assert.ok(days.size > 5, 'different days give different sets');
});

test('daily generation caps the plain-play family at two across many dates', () => {
  const game = loadQuietGame();
  const family = ['baskets', 'perfects', 'perfectChain'];
  for (let offset = 0; offset < 3660; offset += 1) {
    const day = new Date(Date.UTC(2026, 0, 1 + offset)).toISOString().slice(0, 10);
    const set = json(game, `generateDailyMissions("${day}")`);
    assert.ok(set.missions.filter((mission) => family.includes(mission.type)).length <= game.evaluate('MISSION_PLAIN_PLAY_FAMILY_LIMIT'), day);
    assert.equal(new Set(set.missions.map((mission) => mission.type)).size, 3, day);
    assert.deepEqual(set, json(game, `generateDailyMissions("${day}")`), day);
  }
});

test('score missions scale with the best score and stay within bounds', () => {
  const game = loadQuietGame();
  game.evaluate('best = 0');
  assert.deepEqual(json(game, '[0, 1, 2].map((tier) => getMissionTarget("runScore", tier))'), [15, 25, 40]);
  game.evaluate('best = 200');
  assert.deepEqual(json(game, '[0, 1, 2].map((tier) => getMissionTarget("runScore", tier))'), [70, 120, 170]);
  game.evaluate('best = 100000');
  assert.deepEqual(json(game, '[0, 1, 2].map((tier) => getMissionTarget("runScore", tier))'), [150, 250, 400]);
});

test('sum missions add up, max missions keep the best run, both stop at the target', () => {
  const game = loadQuietGame();
  game.evaluate(`missionState = {
    day: getLocalLoginDay(), bonusClaimed: false,
    missions: [
      { type: "baskets", tier: 0, target: 3, reward: 15, progress: 0, claimed: false },
      { type: "runScore", tier: 1, target: 50, reward: 25, progress: 0, claimed: false },
      { type: "coins", tier: 2, target: 2, reward: 40, progress: 0, claimed: false }
    ]
  }`);
  game.evaluate('recordMissionProgress({ baskets: 1, runScore: 30 }); recordMissionProgress({ baskets: 1, runScore: 20 })');
  assert.deepEqual(json(game, 'missionState.missions.map((m) => m.progress)'), [2, 30, 0]);
  game.evaluate('recordMissionProgress({ baskets: 5, runScore: 80, coins: 1 })');
  assert.deepEqual(json(game, 'missionState.missions.map((m) => m.progress)'), [3, 50, 1]);
  const toasts = json(game, 'achievementToastQueue.map((e) => e.kind + ":" + e.id)');
  const shown = game.evaluate('achievementToastEntry ? achievementToastEntry.kind + ":" + achievementToastEntry.id : ""');
  assert.deepEqual([shown, ...toasts].filter(Boolean).sort(), ['mission:baskets', 'mission:runScore'], 'one toast per completed mission');
});

test('rewards are claimed once; the bonus needs all three claimed', () => {
  const game = loadQuietGame();
  game.evaluate(`coins = 0; missionState = {
    day: getLocalLoginDay(), bonusClaimed: false,
    missions: [
      { type: "baskets", tier: 0, target: 1, reward: 15, progress: 1, claimed: false },
      { type: "perfects", tier: 1, target: 1, reward: 25, progress: 1, claimed: false },
      { type: "coins", tier: 2, target: 2, reward: 40, progress: 1, claimed: false }
    ]
  }`);
  assert.equal(game.evaluate('getClaimableMissionCount()'), 2);
  assert.equal(game.evaluate('claimMission(2)'), false, 'unfinished mission cannot be claimed');
  assert.equal(game.evaluate('claimMission(0)'), true);
  assert.equal(game.evaluate('claimMission(0)'), false, 'second claim does nothing');
  assert.equal(game.evaluate('claimMission(1)'), true);
  assert.equal(game.evaluate('claimMissionBonus()'), false, 'bonus waits for the third');
  assert.equal(game.evaluate('coins'), 40);
  game.evaluate('recordMissionProgress({ coins: 1 })');
  assert.equal(game.evaluate('claimMission(2)'), true);
  assert.equal(game.evaluate('getClaimableMissionCount()'), 1, 'bonus is now claimable');
  assert.equal(game.evaluate('claimMissionBonus()'), true);
  assert.equal(game.evaluate('claimMissionBonus()'), false);
  assert.equal(game.evaluate('coins'), 15 + 25 + 40 + 30);
  assert.equal(game.evaluate('getClaimableMissionCount()'), 0);
});

test('missions roll over to a new set on a new local day', () => {
  const game = loadQuietGame();
  game.evaluate('missionState = generateDailyMissions("2026-11-03"); missionState.missions[0].progress = 1');
  assert.equal(game.evaluate('ensureDailyMissions(new Date(2026, 10, 3, 23, 59))'), false);
  assert.equal(game.evaluate('ensureDailyMissions(new Date(2026, 10, 4, 0, 1))'), true);
  assert.equal(game.evaluate('missionState.day'), '2026-11-04');
  assert.deepEqual(json(game, 'missionState.missions.map((m) => m.progress)'), [0, 0, 0]);
});

test('mission state survives a save round trip and bad data is reset', () => {
  const game = loadQuietGame();
  game.evaluate(`missionState = generateDailyMissions(getLocalLoginDay());
    missionState.missions[0].progress = missionState.missions[0].target;
    missionState.missions[0].claimed = true;
    missionState.missions[1].progress = 1`);
  const before = json(game, 'missionState');
  const restored = json(game, 'migrateSaveData(JSON.parse(JSON.stringify(makeSaveObject())), false).missions');
  assert.deepEqual(restored, before);
  assert.deepEqual(json(game, 'normalizeMissionState({ day: "x", missions: [] })'), { day: '', missions: [], bonusClaimed: false, rerollUsed: false });
  const forged = json(game, `normalizeMissionState({ day: "2026-11-04", bonusClaimed: true, missions: [
    { type: "baskets", target: 10, progress: 2, claimed: true },
    { type: "coins", target: 5, progress: 99 },
    { type: "games", target: 3, progress: -4 }
  ] })`);
  assert.equal(forged.missions[0].claimed, false, 'cannot be claimed before it is complete');
  assert.equal(forged.missions[1].progress, 5, 'progress is clamped to the target');
  assert.equal(forged.missions[2].progress, 0);
  assert.equal(forged.bonusClaimed, false);
  assert.equal(json(game, 'migrateSaveData({ version: 6 }, false).missions').missions.length, 0, 'old saves start empty');
});

test('a scored basket advances basket, perfect and score missions', () => {
  const game = loadQuietGame();
  game.evaluate('resetGame(true); setGameState("playing")');
  game.evaluate(`missionState = {
    day: getLocalLoginDay(), bonusClaimed: false,
    missions: [
      { type: "baskets", tier: 0, target: 10, reward: 15, progress: 0, claimed: false },
      { type: "perfects", tier: 1, target: 10, reward: 25, progress: 0, claimed: false },
      { type: "runScore", tier: 2, target: 100, reward: 40, progress: 0, claimed: false }
    ]
  }`);
  game.evaluate('ball.touchedHoop = false; ball.touchedWall = false; scoreTargetHoop(getHoopById(targetHoopId))');
  game.evaluate('ball.touchedHoop = true; ball.touchedWall = false; scoreTargetHoop(getHoopById(targetHoopId))');
  assert.deepEqual(json(game, 'missionState.missions.map((m) => m.progress)'), [2, 1, game.evaluate('score')]);
});

test('setting the clock back does not hand out a fresh set', () => {
  const game = loadQuietGame();
  game.evaluate('missionState = generateDailyMissions("2026-11-05"); missionState.missions[0].progress = 1');
  assert.equal(game.evaluate('ensureDailyMissions(new Date(2026, 10, 4, 12, 0))'), false);
  assert.equal(game.evaluate('missionState.day'), '2026-11-05');
  assert.equal(game.evaluate('missionState.missions[0].progress'), 1);
});

test('saved mission types must be real mission types', () => {
  const game = loadQuietGame();
  const hostile = JSON.parse(game.evaluate(`JSON.stringify(normalizeMissionState({ day: "2026-11-04", missions: [
    { type: "constructor", target: 1, progress: 1 }, { type: "baskets", target: 1 }, { type: "coins", target: 1 }
  ] }))`));
  assert.equal(hostile.missions.length, 0);
  game.evaluate('missionState = generateDailyMissions(getLocalLoginDay())');
  assert.equal(game.evaluate('recordMissionProgress(Object.create({ baskets: 5, coins: 5, perfects: 5, games: 5 }))'), false, 'inherited keys are ignored');
});

test('a free seeded reroll preserves its tier, excludes every original type and respects the family cap', () => {
  const game = loadQuietGame();
  game.evaluate('ensureDailyMissions = () => false; coins = 73; best = 200');
  const family = ['baskets', 'perfects', 'perfectChain'];
  for (let offset = 0; offset < 365; offset += 1) {
    const day = new Date(Date.UTC(2026, 0, 1 + offset)).toISOString().slice(0, 10);
    for (let tier = 0; tier < 3; tier += 1) {
      game.evaluate(`missionState = generateDailyMissions("${day}"); missionState.missions[${tier}].progress = Math.min(1, missionState.missions[${tier}].target - 1)`);
      const original = json(game, 'missionState');
      assert.equal(game.evaluate(`rerollMission(${tier}, makeSeededRandom(${offset + 1}))`), true);
      const replaced = json(game, 'missionState');
      const mission = replaced.missions[tier];
      assert.ok(!original.missions.some((entry) => entry.type === mission.type));
      assert.equal(mission.tier, tier);
      assert.equal(mission.target, game.evaluate(`getMissionTarget("${mission.type}", ${tier})`));
      assert.equal(mission.reward, [15, 25, 40][tier]);
      assert.equal(mission.progress, 0);
      assert.equal(mission.claimed, false);
      assert.equal(replaced.rerollUsed, true);
      assert.ok(replaced.missions.filter((entry) => family.includes(entry.type)).length <= game.evaluate('MISSION_PLAIN_PLAY_FAMILY_LIMIT'));
      original.missions.forEach((entry, index) => {
        if (index !== tier) assert.deepEqual(replaced.missions[index], entry);
      });
      game.evaluate(`missionState = ${JSON.stringify(original)}`);
      assert.equal(game.evaluate(`rerollMission(${tier}, makeSeededRandom(${offset + 1}))`), true);
      assert.deepEqual(json(game, 'missionState'), replaced, 'same seed, same replacement');
      const after = json(game, 'missionState');
      assert.equal(game.evaluate(`rerollMission(${(tier + 1) % 3}, makeSeededRandom(9))`), false);
      assert.deepEqual(json(game, 'missionState'), after, 'only one reroll');
      assert.equal(game.evaluate('coins'), 73, 'reroll is free');
    }
  }
});

test('claimed, complete and missing missions cannot use the free reroll', () => {
  const game = loadQuietGame();
  game.evaluate(`missionState = generateDailyMissions(getLocalLoginDay()); coins = 41;
    missionState.missions[0].progress = missionState.missions[0].target;
    missionState.missions[1].claimed = true`);
  const before = json(game, 'missionState');
  for (const index of [0, 1, -1, 3, 0.5]) {
    assert.equal(game.evaluate(`rerollMission(${index}, () => { throw new Error("must not draw"); })`), false);
    assert.deepEqual(json(game, 'missionState'), before);
    assert.equal(game.evaluate('coins'), 41);
  }
  assert.equal(game.evaluate('rerollMission(2, makeSeededRandom(7))'), true, 'invalid attempts did not spend it');
});

test('the day-seeded default reroll repeats and its saved use resets only on a new day', () => {
  const game = loadQuietGame();
  game.evaluate('missionState = generateDailyMissions(getLocalLoginDay())');
  const initial = json(game, 'missionState');
  assert.equal(game.evaluate('rerollMission(0)'), true);
  const used = json(game, 'missionState');
  game.evaluate(`missionState = ${JSON.stringify(initial)}`);
  assert.equal(game.evaluate('rerollMission(0)'), true);
  assert.deepEqual(json(game, 'missionState'), used);
  assert.deepEqual(json(game, 'migrateSaveData(JSON.parse(JSON.stringify(makeSaveObject())), false).missions'), used);
  game.evaluate('missionState = generateDailyMissions("2026-11-04"); missionState.rerollUsed = true');
  assert.equal(game.evaluate('ensureDailyMissions(new Date(2026, 10, 3))'), false);
  assert.equal(game.evaluate('missionState.rerollUsed'), true, 'clock rollback keeps used flag');
  assert.equal(game.evaluate('ensureDailyMissions(new Date(2026, 10, 5))'), true);
  assert.equal(game.evaluate('missionState.rerollUsed'), false);
});

test('missing and corrupt reroll flags normalize to unused without changing saved missions', () => {
  const game = loadQuietGame();
  for (const flag of [undefined, null, 0, 1, 'true', [], {}, false, true]) {
    const state = json(game, 'generateDailyMissions("2026-11-04")');
    delete state.rerollUsed;
    if (flag !== undefined) state.rerollUsed = flag;
    const normalized = json(game, `normalizeMissionState(${JSON.stringify(state)})`);
    assert.equal(normalized.rerollUsed, flag === true);
    assert.deepEqual(normalized.missions, state.missions);
  }
  assert.equal(game.evaluate('normalizeMissionState(null).rerollUsed'), false);
});

function recordMissionDom(game) {
  game.evaluate(`(() => {
    const originalCreate = document.createElement;
    document.createElement = (tag) => {
      const node = originalCreate(tag);
      node.tag = tag;
      node.children = [];
      node.attributes = {};
      node.listeners = {};
      node.append = (...children) => {
        children.forEach((child) => { child.parent = node; });
        node.children.push(...children);
      };
      node.contains = (child) => child === node || node.children.some((entry) => entry.contains?.(child));
      node.closest = () => node.className?.split(" ").includes("missionCard") ? node : node.parent?.closest();
      node.querySelector = (selector) => cardButtons(node).find((button) => selector === "button" || selector.includes('"' + button.dataset.missionSwapAction + '"')) || null;
      node.focus = () => { document.activeElement = node; };
      node.setAttribute = (key, value) => { node.attributes[key] = value; };
      node.addEventListener = (name, listener) => { node.listeners[name] = listener; };
      return node;
    };
    missionList.replaceChildren = (...cards) => { missionList.children = cards; };
    missionBallList.contains = () => false;
    missionList.contains = (node) => (missionList.children || []).some((card) => card.contains(node));
    globalThis.cardButtons = (node) => [
      ...(node.tag === "button" ? [node] : []),
      ...(node.children || []).flatMap(cardButtons)
    ];
  })()`);
}

test('eligible mission cards show localized accessible swap controls and confirming spends the one free reroll', () => {
  for (const [lang, label] of [['tr', 'Değiştir'], ['en', 'Swap']]) {
    const game = loadQuietGame();
    recordMissionDom(game);
    game.evaluate(`language = "${lang}"; state = "missions"; missionState = generateDailyMissions(getLocalLoginDay());
      missionState.missions[0].progress = missionState.missions[0].target;
      missionState.missions[1].progress = missionState.missions[1].target;
      missionState.missions[1].claimed = true;
      globalThis.saveRequests = []; requestSave = (immediate) => saveRequests.push(immediate);
      renderMissions()`);
    assert.deepEqual(json(game, 'missionList.children.map((card) => cardButtons(card).map((button) => button.textContent))'), [
      [game.evaluate('t("achievementClaim")')], [], [label], []
    ]);
    assert.equal(game.evaluate('cardButtons(missionList.children[2])[0].type'), 'button');
    assert.equal(game.evaluate('cardButtons(missionList.children[2])[0].className'), 'secondaryButton missionSwapButton');
    assert.equal(game.evaluate('cardButtons(missionList.children[2])[0].attributes["aria-label"]'),
      `${label}: ${game.evaluate('describeMission(missionState.missions[2])')}`);
    const originalType = game.evaluate('missionState.missions[2].type');
    game.evaluate('cardButtons(missionList.children[2])[0].listeners.click()');
    assert.equal(game.evaluate('missionState.missions[2].type'), originalType);
    assert.equal(game.evaluate('missionState.rerollUsed'), false);
    assert.deepEqual(json(game, 'cardButtons(missionList.children[2]).map((button) => button.textContent)'),
      lang === 'tr' ? ['Evet', 'Vazgeç'] : ['Yes', 'Cancel']);
    assert.equal(game.evaluate('missionList.children[2].children.at(-1).children.at(-1).children[0].textContent'), lang === 'tr' ? 'Emin misin?' : 'Sure?');
    assert.equal(game.evaluate('document.activeElement === cardButtons(missionList.children[2])[0]'), true);
    for (const button of json(game, 'cardButtons(missionList.children[2]).map((button) => ({ label: button.attributes["aria-label"], text: button.textContent }))')) {
      assert.equal(button.label, `${button.text}: ${game.evaluate('describeMission(missionState.missions[2])')}`);
    }
    assert.match(game.evaluate('cardButtons(missionList.children[2])[0].className'), /secondaryButton/);
    assert.deepEqual(json(game, 'saveRequests'), []);
    game.evaluate('cardButtons(missionList.children[2])[0].listeners.click()');
    assert.notEqual(game.evaluate('missionState.missions[2].type'), originalType);
    assert.equal(game.evaluate('missionState.rerollUsed'), true);
    assert.deepEqual(json(game, 'saveRequests'), [true]);
    assert.deepEqual(json(game, 'missionList.children.flatMap(cardButtons).map((button) => button.textContent)'), [game.evaluate('t("achievementClaim")')]);
  }
});

test('each unfinished mission gets a swap control until the daily reroll is used', () => {
  const game = loadQuietGame();
  recordMissionDom(game);
  game.evaluate('missionState = generateDailyMissions(getLocalLoginDay()); language = "en"; renderMissions()');
  assert.deepEqual(json(game, 'missionList.children.map((card) => cardButtons(card).length)'), [1, 1, 1, 0]);
  game.evaluate('missionState.rerollUsed = true; renderMissions()');
  assert.equal(game.evaluate('missionList.children.flatMap(cardButtons).length'), 0);
});

test('a swap click after midnight shows the new day without spending its reroll', () => {
  const expected = loadQuietGame();
  expected.evaluate('missionState = generateDailyMissions(getLocalLoginDay())');
  const game = loadQuietGame();
  recordMissionDom(game);
  game.evaluate(`state = "missions"; missionState = generateDailyMissions(getLocalLoginDay()); renderMissions();
    missionState.day = getLocalLoginDay(new Date(Date.now() - 86400000));
    missionState.rerollUsed = true;
    cardButtons(missionList.children[0])[0].listeners.click()`);
  assert.deepEqual(json(game, 'missionState'), json(expected, 'missionState'));
  assert.equal(game.evaluate('missionState.rerollUsed'), false);
  assert.equal(game.evaluate('missionList.children.flatMap(cardButtons).length'), 3, 'new day swaps are available');
});

function loadMissionUiGame() {
  const game = loadQuietGame();
  recordMissionDom(game);
  game.evaluate(`state = "missions"; language = "en";
    missionState = generateDailyMissions(getLocalLoginDay()); renderMissions()`);
  return game;
}

const tap = (game, card, button = 0) => game.evaluate(`cardButtons(missionList.children[${card}])[${button}].listeners.click()`);
const buttons = (game) => json(game, 'missionList.children.map((card) => cardButtons(card).map((button) => button.textContent))');

test('cancel restores swap focus and leaves missions and the saved state untouched', () => {
  const game = loadMissionUiGame();
  const before = json(game, 'makeSaveObject()');
  tap(game, 0);
  assert.deepEqual(json(game, 'makeSaveObject()'), before);
  tap(game, 0, 1);
  assert.deepEqual(buttons(game), [['Swap'], ['Swap'], ['Swap'], []]);
  assert.deepEqual(json(game, 'makeSaveObject()'), before);
  assert.equal(game.evaluate('document.activeElement === cardButtons(missionList.children[0])[0]'), true);
});

test('confirmation moves to another card and survives routine rebuilds with focus', () => {
  const game = loadMissionUiGame();
  tap(game, 0);
  tap(game, 1);
  assert.deepEqual(buttons(game), [['Swap'], ['Yes', 'Cancel'], ['Swap'], []]);
  game.evaluate('syncMissionUi()');
  assert.deepEqual(buttons(game), [['Swap'], ['Yes', 'Cancel'], ['Swap'], []]);
  assert.equal(game.evaluate('document.activeElement === cardButtons(missionList.children[1])[0]'), true);
  game.evaluate('cardButtons(missionList.children[1])[1].focus(); syncMissionUi()');
  assert.equal(game.evaluate('document.activeElement === cardButtons(missionList.children[1])[1]'), true);
});

test('confirmation clears on rollover and a stale Yes keeps the midnight guard', () => {
  const game = loadMissionUiGame();
  tap(game, 0);
  game.evaluate(`globalThis.staleYes = cardButtons(missionList.children[0])[0].listeners.click;
    missionState.day = getLocalLoginDay(new Date(Date.now() - 86400000)); staleYes()`);
  assert.equal(game.evaluate('missionState.rerollUsed'), false);
  assert.deepEqual(buttons(game), [['Swap'], ['Swap'], ['Swap'], []]);
  tap(game, 0);
  game.evaluate(`missionState.day = getLocalLoginDay(new Date(Date.now() - 86400000));
    gameBooted = true; tickMissionClock()`);
  assert.deepEqual(buttons(game), [['Swap'], ['Swap'], ['Swap'], []]);
});

test('closing the panel or changing tabs clears confirmation', () => {
  const game = loadMissionUiGame();
  tap(game, 0);
  game.evaluate('setGameState("menu"); setGameState("missions"); renderMissions()');
  assert.deepEqual(buttons(game), [['Swap'], ['Swap'], ['Swap'], []]);
  tap(game, 0);
  game.evaluate('selectMissionsTab("balls"); selectMissionsTab("daily"); renderMissions()');
  assert.deepEqual(buttons(game), [['Swap'], ['Swap'], ['Swap'], []]);
  assert.equal(game.evaluate('missionState.rerollUsed'), false);
});

test('completed or otherwise ineligible missions drop their confirmation', () => {
  for (const change of ['missionState.missions[0].progress = missionState.missions[0].target', 'missionState.missions[0].claimed = true', 'missionState.rerollUsed = true']) {
    const game = loadMissionUiGame();
    tap(game, 0);
    assert.ok(buttons(game).flat().includes('Yes'));
    game.evaluate(`${change}; syncMissionUi()`);
    assert.ok(!buttons(game).flat().includes('Yes'));
  }
});

test('Escape cancels confirmation and restores focus before closing the panel', () => {
  const game = loadMissionUiGame();
  const source = readFileSync(new URL('../game.js', import.meta.url), 'utf8');
  const start = source.indexOf('  window.addEventListener("keydown",');
  const end = source.indexOf('\n\n  bootGame();', start);
  assert.ok(start >= 0 && end > start);
  game.evaluate('gameBooted = true; globalThis.keyListener = null; window.addEventListener = (name, fn) => { if (name === "keydown") keyListener = fn; }');
  game.evaluate(source.slice(start, end));
  tap(game, 0);
  game.evaluate('globalThis.prevented = false; keyListener({ key: "Escape", preventDefault: () => { prevented = true; } })');
  assert.equal(game.evaluate('prevented'), true);
  assert.equal(game.evaluate('state'), 'missions');
  assert.deepEqual(buttons(game), [['Swap'], ['Swap'], ['Swap'], []]);
  assert.equal(game.evaluate('missionState.rerollUsed'), false);
  assert.equal(game.evaluate('document.activeElement === cardButtons(missionList.children[0])[0]'), true);
});
