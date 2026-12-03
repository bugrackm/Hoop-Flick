import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGame } from './helpers/game-harness.mjs';

function loadSoundGame()
{
    const game = loadGame();

    game.evaluate(`
        globalThis.audioCalls = [];
        globalThis.cues = [];
        const originalPlayGameSound = playGameSound;
        muted = false;
        userPaused = false;
        Math.random = () => 0.5;
        playTone = (...args) => audioCalls.push(["tone", ...args]);
        playNoise = (...args) => audioCalls.push(["noise", ...args]);
        playGameSound = (name, detail) =>
        {
            cues.push([name, detail]);
            originalPlayGameSound(name, detail);
        };
    `);
    return (game);
}

function readCalls(game, name)
{
    return (JSON.parse(game.evaluate(`JSON.stringify(${name}.splice(0))`)));
}

test('ball skins have valid and distinct pitch and tone settings', () =>
{
    let game, sounds, families, seen, sound, key;

    game = loadSoundGame();
    sounds = JSON.parse(game.evaluate('JSON.stringify(BALL_SKINS)'));
    families = JSON.parse(game.evaluate('JSON.stringify(Object.keys(BALL_SOUND_FAMILIES))'));
    assert.deepEqual(families.sort(), [
        'cosmic', 'electric', 'fire', 'glass', 'jelly', 'metal', 'paper', 'rubber', 'stone', 'wood'
    ]);
    seen = new Set();
    for ({ sound } of Object.values(sounds))
    {
        assert.ok(sound);
        assert.ok(families.includes(sound.family));
        assert.ok(Number.isFinite(sound.pitch) && sound.pitch >= 0.7 && sound.pitch <= 1.4);
        assert.ok(Number.isFinite(sound.tone) && sound.tone >= -1 && sound.tone <= 1);
        key = JSON.stringify(sound);
        assert.ok(!seen.has(key), `duplicate settings: ${key}`);
        seen.add(key);
    }
    assert.deepEqual(sounds.classic.sound, { family: 'rubber', pitch: 1, tone: 0 });
    assert.equal(game.evaluate('getBallSound("missing") === BALL_SKINS.classic.sound'), true);
});

test('every family renders short, lowpass impacts within the rubber wall gain budget', () =>
{
    let game, families, family, kind, strength, calls, call, gain, budget;

    game = loadSoundGame();
    families = JSON.parse(game.evaluate('JSON.stringify(BALL_SOUND_FAMILIES)'));
    for (family of Object.keys(families))
    {
        for (kind of ['rim', 'net', 'board', 'wall', 'bumper'])
        {
            for (strength of [0, 0.5, 1])
            {
                game.evaluate(`
                    getBallSound = () => ({ family: "${family}", pitch: 1.4, tone: 1 });
                    playGameSound("${kind}", { strength: ${strength} });
                `);
                calls = readCalls(game, 'audioCalls');
                assert.ok(calls.length > 0, `${family} ${kind}`);
                gain = 0;
                for (call of calls)
                {
                    if (call[0] === 'noise')
                    {
                        assert.equal(call[3], 'lowpass');
                        assert.ok(call[4] <= 2800 && call[5] <= 2800);
                        assert.ok(call[1] + 0.02 <= 0.25);
                        gain += call[2];
                    }
                    else
                    {
                        assert.ok(call[2] + call[5] + 0.02 <= 0.25);
                        assert.ok(call[7] <= 2800);
                        gain += call[4];
                    }
                }
                budget = 0.018 + strength * 0.035 + 0.02 + strength * 0.04;
                // The legacy bumper staggers its three layers.
                if (family === 'rubber' && kind === 'bumper')
                    continue;
                assert.ok(gain <= budget, `${family} ${kind}: ${gain} > ${budget}`);
            }
        }
    }
});

test('Classic preserves the original rim and wall primitive calls', () =>
{
    const game = loadSoundGame();

    game.evaluate(`
        selectedThemeId = "gym";
        selectedBallSkinId = "classic";
        playGameSound("rim", { strength: 0.5 });
        playGameSound("wall", { strength: 0.5 });
    `);
    assert.deepEqual(readCalls(game, 'audioCalls'), [
        ['tone', 420, 0.13, 'triangle', 0.031, 0, 403.2],
        ['tone', 1134, 0.06, 'sine', 0.00868, 0, 0],
        ['noise', 0.02, 0.0186, 'lowpass', 2200, 700, 0.7],
        ['tone', 120, 0.09, 'triangle', 0.035500000000000004, 0, 66],
        ['noise', 0.06, 0.04, 'lowpass', 900, 300, 0.7]
    ]);
});

test('a Rooftop net impact sends one cue and plays only the selected family', () =>
{
    const game = loadSoundGame();

    game.evaluate(`
        selectedThemeId = "rooftop";
        selectedBallSkinId = "ghost";
        simulationTime = 1;
        onBallImpact(0, -1, (IMPACT_FEEDBACK_MIN_SPEED + IMPACT_FEEDBACK_FULL_SPEED) / 2, "net");
    `);
    assert.deepEqual(readCalls(game, 'cues'), [['net', { strength: 0.5 }]]);
    assert.deepEqual(readCalls(game, 'audioCalls'), [
        ['tone', 273 * 1.28, 0.115, 'sine', 0.011 + 0.5 * 0.024, 0, 273 * 1.28 * 0.58, 630 * Math.pow(2, -0.35 * 0.75)]
    ]);
});

test('skins sharing a family audition at different pitches and cutoffs', () =>
{
    let game, gold, disco;

    game = loadSoundGame();
    game.evaluate('selectedBallSkinId = "gold"; playGameSound("wall", { strength: 0.5 });');
    [gold] = readCalls(game, 'audioCalls');
    game.evaluate('selectedBallSkinId = "disco"; playGameSound("wall", { strength: 0.5 });');
    [disco] = readCalls(game, 'audioCalls');
    assert.equal(gold[1], 162 * 0.92);
    assert.equal(disco[1], 162 * 1.28);
    assert.ok(gold[7] < disco[7]);
});

test('muted impacts produce no audio primitive calls', () =>
{
    const game = loadSoundGame();

    game.evaluate('muted = true; simulationTime = 1; onBallImpact(1, 0, 900, "wall");');
    assert.deepEqual(readCalls(game, 'cues'), [['wall', { strength: 1 }]]);
    assert.deepEqual(readCalls(game, 'audioCalls'), []);
});

test('the customizer auditions a tile or the large preview once per click and respects mute', () =>
{
    let game, selected_sound, locked_sound;

    game = loadSoundGame();
    game.evaluate(`
        const createElement = document.createElement;
        document.createElement = (tag) =>
        {
            const element = createElement(tag);
            element.listeners = {};
            element.addEventListener = (name, fn) => { element.listeners[name] = fn; };
            return (element);
        };
        customizeBallPreview.replaceChildren = (preview) => { customizeBallPreview.child = preview; };
        ballSkinList.replaceChildren = (...tiles) => { ballSkinList.tiles = tiles; };
        audioContext = { state: "running" };
        state = "customize";
        ownedBallSkins.add("gold");
        renderBallCustomizer();
    `);
    assert.deepEqual(readCalls(game, 'cues'), []);
    assert.deepEqual(readCalls(game, 'audioCalls'), []);

    game.evaluate('ballSkinList.tiles.find(tile => tile.dataset.skinId === "gold").listeners.click()');
    assert.equal(game.evaluate('selectedBallSkinId'), 'gold');
    assert.deepEqual(readCalls(game, 'cues'), [['wall', { strength: 0.5, ballSkinId: 'gold' }]]);
    selected_sound = readCalls(game, 'audioCalls');
    assert.equal(selected_sound.length, 2);
    assert.equal(selected_sound[0][1], 162 * 0.92);

    game.evaluate('customizeBallPreview.child.listeners.click()');
    assert.deepEqual(readCalls(game, 'cues'), [['wall', { strength: 0.5, ballSkinId: 'gold' }]]);
    assert.deepEqual(readCalls(game, 'audioCalls'), selected_sound);

    game.evaluate('ballSkinList.tiles.find(tile => tile.dataset.skinId === "crystal").listeners.click()');
    assert.equal(game.evaluate('selectedBallSkinId'), 'gold');
    assert.deepEqual(readCalls(game, 'cues'), [['wall', { strength: 0.5, ballSkinId: 'crystal' }]]);
    locked_sound = readCalls(game, 'audioCalls');
    assert.equal(locked_sound.length, 2);
    assert.equal(locked_sound[0][1], 660 * 1.18);

    game.evaluate(`
        muted = true;
        customizeBallPreview.child.listeners.click();
        ballSkinList.tiles.find(tile => tile.dataset.skinId === "classic").listeners.click();
    `);
    assert.deepEqual(readCalls(game, 'audioCalls'), []);
});
