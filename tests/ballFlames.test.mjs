import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGame } from './helpers/game-harness.mjs';

const COLOR_KEYS = ['perfectFlameColors', 'trailColors', 'basePreset'];

function readCatalogue()
{
    let game;

    game = loadGame();
    return ({
        skins: JSON.parse(game.evaluate('JSON.stringify(BALL_SKINS)')),
        presets: JSON.parse(game.evaluate('JSON.stringify(BALL_EFFECT_PRESETS)')),
        shop_ids: JSON.parse(game.evaluate('JSON.stringify(BALL_SKIN_DISPLAY_ORDER)'))
    });
}

// matrix/toxic and sun/gold are older twins that already share a preset.
test('every new shop ball burns in flame colours no other ball uses', () =>
{
    let catalogue;
    let seen;
    let id;
    let colors;
    let key;

    catalogue = readCatalogue();
    seen = new Map();
    for (id of catalogue.shop_ids)
    {
        colors = catalogue.presets[catalogue.skins[id].effectPreset].perfectFlameColors
            || catalogue.presets[catalogue.skins[id].effectPreset].trailColors;
        key = colors.join(',').toLowerCase();
        if (catalogue.shop_ids.indexOf(id) >= 14)
            assert.equal(seen.has(key), false, id + ' shares its flame with ' + seen.get(key));
        seen.set(key, id);
    }
});

test('a new ball keeps its set flame shape and changes only the colours', () =>
{
    let catalogue;
    let id;
    let preset;
    let base;
    let key;

    catalogue = readCatalogue();
    for (id of catalogue.shop_ids.slice(14))
    {
        preset = catalogue.presets[catalogue.skins[id].effectPreset];
        assert.ok(preset.basePreset, id + ' needs a set preset');
        base = catalogue.presets[preset.basePreset];
        assert.ok(base, id);
        for (key of Object.keys(base))
        {
            if (!COLOR_KEYS.includes(key))
                assert.deepEqual(preset[key], base[key], id + ' ' + key);
        }
        for (key of ['perfectFlameColors', 'trailColors'])
        {
            assert.equal(preset[key].length, 3, id + ' ' + key);
            for (const color of preset[key])
                assert.match(color, /^#[0-9a-f]{6}$/i, id + ' ' + key);
        }
    }
});
