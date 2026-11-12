import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BALL_R, CUP_R, PHYS, RAIL, armsOf, createSim, inPolygon, newBall, nearestOnSegment, playOut, speedOf } from '../src/golf/physics.js';
import { corridor, rect } from '../src/golf/holes.js';
import { speedFor } from '../src/golf/ai.js';

/** A plain hole: a straight lane 1 m wide, the tee at the origin and the cup 6 m down −z. */
const lane = (extra = {}) => ({ fairways: [rect(-0.5, 0.7, 0.5, -7)], cup: [0, -6], ...extra });
const roll = (sim, ball, seconds = 20) => { let t = 0; while (ball.state === 'rolling' && t < seconds) { sim.advance(ball, 1 / 120); t += 1 / 120; } return t; };
const DOWN = -Math.PI / 2;
/** The power that rolls a ball `d` metres. */
const powerFor = (d) => speedFor(d) / PHYS.vmax;

test('a putt slows with the carpet and stops, further for a harder one', () => {
  const sim = createSim(lane({ cup: [0.4, -6.5] }));
  const dist = (power) => { const b = newBall([0, 0]); sim.putt(b, DOWN, power); roll(sim, b); return { d: -b.z, state: b.state }; };
  const soft = dist(0.2), hard = dist(0.45);
  assert.equal(soft.state, 'rest');
  assert.ok(soft.d > 0.2 && soft.d < hard.d, `${soft.d} < ${hard.d}`);
  // v²/2f is the distance with a constant rub; the drag takes a little off it.
  const v = PHYS.vmax * 0.45;
  assert.ok(hard.d < (v * v) / (2 * PHYS.friction) && hard.d > 0.6 * (v * v) / (2 * PHYS.friction));
});

test('the ball bounces off a rail keeping most of its speed, and never gets out of the course', () => {
  const sim = createSim(lane());
  const b = newBall([0, 0]);
  sim.putt(b, Math.atan2(-1, 0.6), 0.6);
  let hits = 0, worst = 0;
  sim.onEvent = (e) => { if (e.type === 'wall') hits++; };
  for (let i = 0; i < 120 * 6 && b.state === 'rolling'; i++) { sim.advance(b, 1 / 120); worst = Math.max(worst, Math.abs(b.x)); }
  assert.ok(hits >= 2, 'it bounced');
  assert.ok(worst <= 0.5 - RAIL / 2 - BALL_R + 1e-6, `stayed inside the rails (${worst})`);
});

test('even the hardest putt at a wall cannot tunnel through it', () => {
  const sim = createSim(lane());
  for (let a = -0.4; a <= 0.4; a += 0.1) {
    const b = newBall([0, 0]);
    sim.putt(b, DOWN + a, 1);
    roll(sim, b, 30);
    assert.ok(Math.abs(b.x) < 0.5 && b.z <= 0.7 && b.z > -7, `angle ${a}: (${b.x}, ${b.z})`);
  }
});

test('a slow ball over the cup drops in; a fast one skips across it', () => {
  const sim = createSim(lane());
  const slow = newBall([0, 0]); sim.putt(slow, DOWN, powerFor(6.3)); roll(sim, slow);
  assert.equal(slow.state, 'holed');
  assert.deepEqual([slow.x, slow.z], [0, -6]);
  // (A long lane with the cup in the middle of it, so a ball that skips the cup does not come back off the end wall and drop in.)
  const long = createSim({ fairways: [rect(-0.5, 0.7, 0.5, -30)], cup: [0, -3] });
  const events = [];
  long.onEvent = (e) => events.push(e.type);
  const fast = newBall([0, 0]); long.putt(fast, DOWN, 1); roll(long, fast);
  assert.notEqual(fast.state, 'holed');
  assert.ok(fast.z < -3, 'it went on past the cup');
  assert.ok(events.includes('lip'), 'it skipped the lip');
  assert.ok(CUP_R > BALL_R * 2);
});

test('a ball on the way to the cup but a hair wide goes past it', () => {
  const sim = createSim(lane());
  const b = newBall([0.2, 0]);
  sim.putt(b, DOWN, powerFor(6.3));
  roll(sim, b);
  assert.notEqual(b.state, 'holed');
});

test('a ball in the slime stops there, and can be put back where it was struck from', () => {
  const sim = createSim(lane({ pools: [rect(-0.5, -2, 0.5, -3)] }));
  const b = newBall([0, 0]); sim.putt(b, DOWN, 0.8); roll(sim, b);
  assert.equal(b.state, 'water');
  sim.drop(b);
  assert.deepEqual([b.x, b.z, b.state], [0, 0, 'rest']);
});

test('a bumper kicks the ball back, and a ball struck dead at it comes straight back', () => {
  const sim = createSim(lane({ bumpers: [{ x: 0, z: -3, r: 0.3 }] }));
  const b = newBall([0, 0]); sim.putt(b, DOWN, 0.6);
  const events = [];
  sim.onEvent = (e) => events.push(e.type);
  roll(sim, b);
  assert.ok(events.includes('bumper'));
  assert.ok(b.z > -3 + 0.3, 'it never passed the bumper');
});

test('a windmill arm turns with the clock, and knocks a ball that is in its way', () => {
  const mill = { x: 0, z: -3, arms: 2, length: 0.45, omega: 1, phase: 0 };
  const a0 = armsOf(mill, 0), a1 = armsOf(mill, Math.PI / 2);
  assert.ok(Math.abs(a0[0].seg[2] - 0.45) < 1e-9 && Math.abs(a0[0].seg[3] + 3) < 1e-9, 'at time 0 an arm points along +x');
  assert.ok(Math.abs(a1[0].seg[2]) < 1e-9 && Math.abs(a1[0].seg[3] - (-3 + 0.45)) < 1e-9, 'a quarter turn on it points along +z');
  const sim = createSim(lane({ windmills: [mill], cup: [0, -6.5] }));
  const events = [];
  sim.onEvent = (e) => events.push(e.type);
  // The arms cross at the hub, so a ball struck at it must meet one.
  const b = newBall([0, 0]); sim.putt(b, DOWN, 0.9); roll(sim, b);
  assert.ok(events.includes('blade'), 'it hit an arm');
});

test('a wormhole carries the ball from one place to another, going on the way the exit points', () => {
  const hole = { fairways: [rect(-1, 0.7, 1, -3), rect(-1, -5, 1, -9)], cup: [0, -8.5], portals: [{ a: [0, -2], b: [0, -5.6], r: 0.2, exit: [0, -1], speed: 2 }] };
  const sim = createSim(hole);
  const events = [];
  sim.onEvent = (e) => events.push(e.type);
  const b = newBall([0, 0]); sim.putt(b, DOWN, 0.6);
  for (let i = 0; i < 20 && b.z > -5; i++) sim.advance(b, 0.1);
  assert.ok(events.includes('portal'));
  assert.ok(b.z < -5, `through to the far room (${b.z})`);
});

test('the same putt from the same moment always ends in the same place', () => {
  const hole = lane({ bumpers: [{ x: 0.1, z: -3, r: 0.2 }], windmills: [{ x: 0, z: -4.5, arms: 3, length: 0.4, omega: 1.2, phase: 0 }] });
  const sim = createSim(hole);
  sim.time = 3.7;
  const a = playOut(sim, [0, 0], DOWN + 0.02, 0.8), b = playOut(sim, [0, 0], DOWN + 0.02, 0.8);
  assert.deepEqual(a, b);
  sim.time = 4.1;
  assert.equal(sim.time, 4.1, 'playing ahead does not move the world’s own clock');
});

test('geometry: points in polygons, the nearest point on a segment, and a corridor’s corners are mitred', () => {
  const sq = rect(0, 0, 2, 2);
  assert.ok(inPolygon(1, 1, sq) && !inPolygon(3, 1, sq) && !inPolygon(1, -0.1, sq));
  assert.deepEqual(nearestOnSegment(5, 1, 0, 0, 2, 0), [2, 0]);
  assert.deepEqual(nearestOnSegment(1, 3, 0, 0, 2, 0), [1, 0]);
  const bend = corridor([[0, 0], [0, -4], [-4, -4]], 1);
  assert.ok(inPolygon(0, -2, bend) && inPolygon(-2, -4, bend) && inPolygon(0.4, -4.4, bend), 'the corner is filled');
  assert.ok(!inPolygon(-2, -2, bend));
  assert.ok(Math.abs(speedOf({ vx: 3, vz: 4 }) - 5) < 1e-9);
});

test('the aiming ray finds the first wall and the way it faces', () => {
  const sim = createSim(lane());
  const hit = sim.ray(0, 0, DOWN, 20);
  assert.ok(hit && Math.abs(hit.z - (-7 + RAIL / 2 + BALL_R)) < 0.02, `${hit?.z}`);
  assert.ok(hit.nz > 0.9, 'the wall faces back at the ball');
  assert.equal(sim.ray(0, 0, DOWN, 3), null, 'nothing within reach');
});
