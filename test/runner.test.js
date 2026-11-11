import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as GFX from 'madness-engine/gfx';
import { SPOTS } from '../src/lane.js';
import { createRunner } from '../src/runner.js';

function laneView(x = 0) {
  const scene = new GFX.Scene();
  const pins = SPOTS.map(() => { const g = new GFX.Group(); scene.add(g); return g; });
  return { scene, lane: { index: 0, x, pins } };
}

const step = (runner, seconds) => { for (let t = 0; t < seconds; t += 1 / 60) runner.update(1 / 60, t); };

/** A pin that is on its spot, upright, visible and standing on the floor. */
function assertRacked(lane, runner, standing) {
  lane.pins.forEach((g, i) => {
    if (!standing[i]) { assert.equal(g.visible, false, `pin ${i} should be gone`); return; }
    assert.equal(g.visible, true, `pin ${i} visible`);
    assert.ok(Math.abs(g.position.x - (lane.x + SPOTS[i].x)) < 1e-6 && Math.abs(g.position.z - SPOTS[i].z) < 1e-6, `pin ${i} on its spot`);
    assert.ok(Math.abs(g.position.y) < 1e-6, `pin ${i} on the floor (y=${g.position.y})`);
    const q = g.quaternion;
    assert.ok(Math.abs(q.w) > 0.9999 && Math.abs(q.x) + Math.abs(q.y) + Math.abs(q.z) < 0.02, `pin ${i} upright`);
    assert.equal(runner.pins[i].state, 'up');
  });
}

test('after every sweep a full rack stands all ten pins up, whatever the ball did', () => {
  const { scene, lane } = laneView(3.9);
  const runner = createRunner(GFX, scene, lane);
  const ball = new GFX.Group();
  for (let n = 0; n < 12; n++) {
    runner.launch({ x: -0.3 + Math.random() * 0.6, angle: (Math.random() - 0.5) * 0.08, speed: 6 + Math.random() * 4, hook: Math.random() * 2 - 1, z: 0, y: 0.3 }, ball);
    step(runner, 16);
    assert.equal(runner.state, 'settled', `roll ${n} settles`);
    runner.startSweep();
    step(runner, 3);
    assert.equal(runner.state, 'idle', 'the sweep finishes');
    runner.rack(Array(10).fill(true));
    step(runner, 1.5);
    assertRacked(lane, runner, Array(10).fill(true));
  }
});

test('the pins left standing stay put for the second ball, and the fallen are gone', () => {
  const { scene, lane } = laneView(0);
  const runner = createRunner(GFX, scene, lane);
  const ball = new GFX.Group();
  runner.launch({ x: 0.4, angle: 0, speed: 8, hook: 0, z: 0, y: 0.108 }, ball);
  step(runner, 16);
  const knocked = runner.knocked();
  assert.ok(knocked > 0 && knocked < 10, `a partial hit (${knocked})`);
  runner.startSweep();
  step(runner, 3);
  const standing = runner.standingNow();
  assert.equal(standing.filter(Boolean).length, 10 - knocked);
  runner.rack(standing, false);
  step(runner, 1);
  assertRacked(lane, runner, standing);
});
