import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { sharedSource, ballArtSource, hoopArtSource, obstaclesSource, loadGame } from './helpers/game-harness.mjs';

function loadMixer(source) {
  const sandbox = vm.createContext({});
  vm.runInContext(sharedSource, sandbox);
  vm.runInContext(source.replace('  global.HoopFlick', '  global.testMixColor = mixColor;\n  global.HoopFlick'), sandbox);
  return sandbox.testMixColor;
}

const cases = [
  ['#000000', '#ffffff', 0, '#000000'],
  ['#000000', '#ffffff', 1, '#ffffff'],
  ['#000000', '#ffffff', 0.5, '#808080'],
  ['#ffffff', '#000000', 0.5, '#808080'],
  ['#Aa12F0', '#10EF23', 0.3, '#7c54b3'],
  ['#000001', '#000002', 0.5, '#000002'],
  ['#abc', '#ffffff', 0.5, '#abc'],
  ['#123456', 'white', 0.5, '#123456'],
  ['rgb(0,0,0)', '#ffffff', 0.5, 'rgb(0,0,0)'],
  [null, '#ffffff', 0.5, null],
  ['#123456', undefined, 0.5, '#123456']
];

for (const [name, source] of [['ball', ballArtSource], ['hoop', hoopArtSource], ['obstacles', obstaclesSource]]) {
  test(`${name} colour mixing pins hex parsing, rounding and clamping`, () => {
    const mix = loadMixer(source);
    for (const [color, target, amount, expected] of cases) assert.equal(mix(color, target, amount), expected);
    assert.equal(mix('#204060', '#6080a0', -0.5), '#204060');
    assert.equal(mix('#204060', '#6080a0', 1.5), '#6080a0');
    assert.equal(mix('#abcdef', '#000000', Infinity), '#000000');
    assert.equal(mix('#abcdef', '#000000', NaN), '#NaNNaNNaN');
  });
}

test('flame colour mixing pins the unclamped blend behaviour', () => {
  const game = loadGame();
  const mix = (color, target, amount) => game.evaluate('mixHexColor')(color, target, amount);
  for (const [color, target, amount, expected] of cases) assert.equal(mix(color, target, amount), expected);
  assert.equal(mix('#204060', '#6080a0', -0.5), '#002040');
  assert.equal(mix('#204060', '#6080a0', 1.5), '#80a0c0');
  assert.equal(mix('#abcdef', '#000000', NaN), '#NaNNaNNaN');
});
