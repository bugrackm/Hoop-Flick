import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { sharedSource, ballArtSource, loadGame } from './helpers/game-harness.mjs';

function loadBallArtWithRandomGuard() {
  const sandbox = vm.createContext({});
  vm.runInContext('Math.random = () => { throw new Error("Math.random used while drawing"); };', sandbox);
  vm.runInContext(sharedSource, sandbox);
  vm.runInContext(ballArtSource, sandbox);
  return sandbox.HoopFlickBallArt;
}

function createRecordingContext() {
  const state = {
    globalAlpha: 0.63,
    globalCompositeOperation: 'xor'
  };
  const stack = [];
  const calls = [];
  const forbiddenAssignments = [];
  let depth = 0;
  const methods = {
    save() {
      stack.push({ ...state });
      depth += 1;
      calls.push(['save']);
    },
    restore() {
      assert.ok(depth > 0, 'restore must have a matching save');
      Object.assign(state, stack.pop());
      depth -= 1;
      calls.push(['restore']);
    }
  };
  const context = new Proxy(methods, {
    get(target, key) {
      if (key === '__depth') return depth;
      if (key === '__calls') return calls;
      if (key === '__forbiddenAssignments') return forbiddenAssignments;
      if (key in state) return state[key];
      if (key in target) return target[key];
      return (...args) => calls.push([key, ...args]);
    },
    set(target, key, value) {
      if (key === 'shadowBlur' || key === 'filter') forbiddenAssignments.push([key, value]);
      state[key] = value;
      return true;
    }
  });
  return context;
}

test('every ball skin has a supported art definition', () => {
  const game = loadGame();
  const skins = JSON.parse(game.evaluate('JSON.stringify(BALL_SKINS)'));
  const supported = new Set(loadBallArtWithRandomGuard().SKIN_IDS);
  const shopIds = JSON.parse(game.evaluate('JSON.stringify(BALL_SKIN_DISPLAY_ORDER)'));
  const challengeIds = JSON.parse(game.evaluate('JSON.stringify(CHALLENGE_SKIN_ORDER)'));
  const presets = JSON.parse(game.evaluate('JSON.stringify(BALL_EFFECT_PRESETS)'));
  assert.equal(Object.keys(skins).length, 50);
  assert.equal(shopIds.length, 44);
  for (const id of shopIds.slice(14))
    assert.equal(presets[skins[id].effectPreset].comboThreshold, 3, id);
  assert.equal(challengeIds.length, 6);
  assert.deepEqual([...shopIds, ...challengeIds].sort(), Object.keys(skins).sort(), 'every skin is listed exactly once');
  for (const [skinId, skin] of Object.entries(skins)) {
    assert.ok(skin.art, `${skinId} needs an art definition`);
    assert.equal(skin.art.id, skinId);
    assert.ok(supported.has(skin.art.id), `${skinId} needs a registered painter`);
    assert.ok(presets[skin.effectPreset], `${skinId} needs an existing effect preset`);
  }
});

test('all ball art variants draw deterministically without leaking canvas state', () => {
  const game = loadGame();
  const skins = JSON.parse(game.evaluate('JSON.stringify(BALL_SKINS)'));
  const BallArt = loadBallArtWithRandomGuard();
  const context = createRecordingContext();
  const times = [0, 1.37, 4.82];
  const rotations = [-0.35, 0.8, 3.1];

  for (const skin of Object.values(skins)) {
    for (const heat of [0, 0.5, 1]) {
      for (const flash of [0, 1]) {
        for (const darkBackground of [false, true]) {
          for (let index = 0; index < times.length; index += 1) {
            assert.doesNotThrow(() => BallArt.drawBall(context, skin.art, {
              radius: 12.95,
              rotation: rotations[index],
              time: times[index],
              heat,
              heatColors: ['#fff0a6', '#ff8a2e', '#c4702c'],
              flash,
              darkBackground,
              look: { x: 0.7, y: -0.4 }
            }), `${skin.id} should draw for heat=${heat}, flash=${flash}, dark=${darkBackground}`);
            assert.equal(context.__depth, 0, `${skin.id} must balance save/restore`);
            assert.equal(context.globalAlpha, 0.63, `${skin.id} must restore globalAlpha`);
            assert.equal(context.globalCompositeOperation, 'xor', `${skin.id} must restore compositing`);
          }
        }
      }
    }
  }
  assert.deepEqual(context.__forbiddenAssignments, [], 'drawBall must not assign shadowBlur or filter');
});

const motion_periods = { ringPlanet: 1.4, jellyBell: 0.85, mintTwist: 1, twistFunnel: 1 / 1.2, beachPanels: 1.2 };

test('linked painter geometry stays finite and repeatable through turns and reversals', () =>
{
  let game;
  let art;
  let renderer;
  let values;
  let context;
  let repeat;
  let options;

  game = loadGame();
  renderer = loadBallArtWithRandomGuard();
  for (const [id, period] of Object.entries(motion_periods))
  {
    art = JSON.parse(game.evaluate(`JSON.stringify(BALL_SKINS.${id}.art)`));
    for (const phase of [0, 0.25, 0.5, 0.75, 1])
    {
      for (const rotation of [0, Math.PI / 2, Math.PI])
      {
        for (const heat of [0, 0.5, 1])
        {
          options = { radius: 16, time: phase * period, rotation, heat };
          context = createRecordingContext();
          repeat = createRecordingContext();
          renderer.drawBall(context, art, options);
          renderer.drawBall(repeat, art, options);
          assert.deepEqual(context.__calls, repeat.__calls, id);
          for (values of context.__calls)
          {
            for (const value of values)
            {
              if (typeof value === 'number')
                assert.ok(Number.isFinite(value), id);
            }
            if (values[0] === 'ellipse')
              assert.ok(values[3] >= 0 && values[4] >= 0, id);
          }
          assert.equal(context.__depth, 0, id);
        }
      }
    }
  }
});

test('ball painters use deterministic flat canvas primitives', () =>
{
  assert.doesNotMatch(ballArtSource, /Math\.random\s*\(|create(?:Radial|Linear|Conic)Gradient|shadowBlur|\.filter\s*=/);
});

test('wild faces stay upright through a spin while the peppermint turns with it', () =>
{
  let game;
  let renderer;
  let art;
  let upright;
  let turned;

  game = loadGame();
  renderer = loadBallArtWithRandomGuard();
  for (const id of ['pandaPatch', 'frogCroak', 'foxMask', 'penguinBib', 'lionMane', 'mintTwist'])
  {
    art = JSON.parse(game.evaluate(`JSON.stringify(BALL_SKINS.${id}.art)`));
    upright = createRecordingContext();
    turned = createRecordingContext();
    renderer.drawBall(upright, art, { radius: 16, time: 0.3, rotation: 0, heat: 1 });
    renderer.drawBall(turned, art, { radius: 16, time: 0.3, rotation: Math.PI, heat: 1 });
    if (id === 'mintTwist')
      assert.notDeepEqual(upright.__calls, turned.__calls, id);
    else
      assert.deepEqual(upright.__calls, turned.__calls, id);
  }
});
