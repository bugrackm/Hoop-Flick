import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { sharedSource } from './helpers/game-harness.mjs';

const ART_FILES = ['shared.js', 'ballArt.js', 'themeArt.js', 'hoopArt.js'];

function loadShared()
{
    let sandbox;

    sandbox = vm.createContext({});
    vm.runInContext(sharedSource, sandbox);
    return (sandbox.HoopFlickShared);
}

function recordPath()
{
    let calls;
    let ctx;

    calls = [];
    ctx = {
        moveTo(x, y) { calls.push(['moveTo', x, y]); },
        arcTo(x1, y1, x2, y2, r) { calls.push(['arcTo', x1, y1, x2, y2, r]); },
        closePath() { calls.push(['closePath']); }
    };
    return ({ ctx, calls });
}

// Native ctx.roundRect is missing before Safari 16 and in old Android WebViews.
test('painters never call the native roundRect', () =>
{
    let file;
    let source;

    for (file of ART_FILES)
    {
        source = readFileSync(new URL('../' + file, import.meta.url), 'utf8');
        assert.doesNotMatch(source, /\.roundRect\s*\(/, file);
    }
});

test('roundRectPath draws a closed path with one corner radius or four', () =>
{
    let shared;
    let path;

    shared = loadShared();
    path = recordPath();
    shared.roundRectPath(path.ctx, 0, 0, 10, 6, 2);
    assert.deepEqual(path.calls, [
        ['moveTo', 2, 0],
        ['arcTo', 10, 0, 10, 6, 2],
        ['arcTo', 10, 6, 0, 6, 2],
        ['arcTo', 0, 6, 0, 0, 2],
        ['arcTo', 0, 0, 10, 0, 2],
        ['closePath']
    ]);
    path = recordPath();
    shared.roundRectPath(path.ctx, 0, 0, 10, 6, [3, 3, 0, 0]);
    assert.deepEqual(path.calls, [
        ['moveTo', 3, 0],
        ['arcTo', 10, 0, 10, 6, 3],
        ['arcTo', 10, 6, 0, 6, 0],
        ['arcTo', 0, 6, 0, 0, 0],
        ['arcTo', 0, 0, 10, 0, 3],
        ['closePath']
    ]);
});
