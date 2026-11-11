import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPins, createRoll, hookAccel, LANE, SPOTS, trajectory } from '../src/lane.js';

const throwOf = (o) => ({ x: 0, angle: 0, speed: 8, hook: 0, ...o });
const down = (r) => r.filter((s) => !s).length;

test('the rack is laid out like a real one', () => {
  assert.equal(SPOTS.length, 10);
  assert.equal(SPOTS[0].x, 0);
  assert.ok(Math.abs(SPOTS[0].z + LANE.length) < 1e-9);
  assert.ok(Math.abs(SPOTS[6].x - -0.4572) < 1e-6 && Math.abs(SPOTS[9].x - 0.4572) < 1e-6);
});

test('a hook curves the ball only once it is out of the oil', () => {
  assert.equal(hookAccel(1, 8, -2), 0);
  assert.ok(hookAccel(1, 8, -14) > 1);
  const left = trajectory(throwOf({ hook: -1, x: 0.3, angle: 0.02 })).at(-1);
  const right = trajectory(throwOf({ hook: 1, x: 0.3, angle: 0.02 })).at(-1);
  assert.ok(left[0] < right[0]);
});

test('a ball into the gutter knocks nothing down', () => {
  const r = createRoll(createPins(), throwOf({ x: -0.45, angle: -0.06 }));
  assert.equal(down(r.finish()), 0);
  assert.ok(r.events.some((e) => e.type === 'gutter'));
});

test('a ball down the middle knocks pins down, and the sim always settles', () => {
  const r = createRoll(createPins(), throwOf({ x: 0.0 }));
  const res = r.finish();
  assert.ok(down(res) >= 4, `only ${down(res)} down`);
  assert.ok(r.settled);
});

test('a ball in the pocket strikes, a hooked ball can too, and a weak one on the edge does not', () => {
  const strikes = (o) => down(createRoll(createPins(), throwOf(o)).finish()) === 10;
  assert.ok(strikes({ x: 0.07, speed: 8.5 }));
  assert.ok(strikes({ x: 0.06, speed: 8.5 }) || strikes({ x: 0.08, speed: 8.5 }));
  // A hook that ends in the pocket: found by walking the angle.
  let found = false;
  for (let a = -0.01; a < 0.04 && !found; a += 0.001) found = strikes({ x: 0.2, angle: a, hook: -0.3, speed: 8.5 });
  assert.ok(found, 'a hooked strike exists');
  assert.ok(!strikes({ x: 0.4, angle: -0.03, speed: 5 }));
});

test('already-down pins stay out of the second ball', () => {
  const standing = Array(10).fill(false); standing[6] = true; standing[9] = true;
  const r = createRoll(createPins(standing), throwOf({ x: 0.4, angle: 0.0, hook: 0, speed: 8 }));
  const res = r.finish();
  assert.equal(res.filter(Boolean).length <= 2, true);
});
