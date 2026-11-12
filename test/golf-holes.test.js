import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HOLES, TOTAL_PAR, TEE, benchOf, boundsOf, onCourse, toGo } from '../src/golf/holes.js';
import { createSim, newBall } from '../src/golf/physics.js';
import { bestPutt, plan, rollDistance, speedFor } from '../src/golf/ai.js';
import { PITCH_X, PITCH_Z, holeOrigin } from '../src/golf/world.js';

test('there are nine holes, each with a name, a par, a colour and a pattern', () => {
  assert.equal(HOLES.length, 9);
  assert.equal(new Set(HOLES.map((h) => h.name)).size, 9);
  for (const h of HOLES) {
    assert.ok(h.name && h.par >= 2 && h.par <= 5, h.name);
    assert.match(h.accent, /^#[0-9a-f]{6}$/i);
    assert.ok(h.pattern);
  }
  assert.equal(TOTAL_PAR, HOLES.reduce((s, h) => s + h.par, 0));
});

test('every hole has its tee and its cup on the course, and every point of its path too', () => {
  for (const h of HOLES) {
    assert.ok(onCourse(h, ...TEE), `${h.name}: tee`);
    assert.ok(onCourse(h, ...h.cup), `${h.name}: cup`);
    for (const p of h.path) assert.ok(onCourse(h, ...p), `${h.name}: path point ${p}`);
    assert.deepEqual(h.path[0], [0, 0]);
    assert.deepEqual(h.path.at(-1), h.cup);
    for (const b of h.bumpers ?? []) assert.ok(onCourse(h, b.x, b.z), `${h.name}: bumper ${b.x}, ${b.z}`);
    for (const m of h.windmills ?? []) assert.ok(onCourse(h, m.x, m.z), `${h.name}: windmill`);
  }
});

test('the distance still to go falls all the way along the path, from the tee to nothing at the cup', () => {
  for (const h of HOLES) {
    let last = Infinity;
    const steps = 40;
    // Along the path itself, point by point.
    const pts = [];
    for (let i = 0; i < h.path.length - 1; i++) for (let s = 0; s < steps; s++) pts.push([h.path[i][0] + ((h.path[i + 1][0] - h.path[i][0]) * s) / steps, h.path[i][1] + ((h.path[i + 1][1] - h.path[i][1]) * s) / steps]);
    for (const [x, z] of pts) { const d = toGo(h, x, z); assert.ok(d <= last + 1e-9, `${h.name}: ${d} after ${last}`); last = d; }
    assert.ok(toGo(h, ...h.cup) < 1e-9);
    assert.ok(toGo(h, 0, 0) > 5, `${h.name}: a real distance to go`);
  }
});

test('the waiting players stand beside the tee and off every fairway', () => {
  for (const h of HOLES) {
    const [x, z] = benchOf(h);
    assert.ok(!onCourse(h, x, z), `${h.name}: bench ${x}, ${z}`);
    assert.ok(x < -0.5, `${h.name}: to the left of the tee`);
  }
});

test('the holes are laid out in three rows with room between them', () => {
  const places = HOLES.map((_, i) => holeOrigin(i));
  assert.equal(new Set(places.map((p) => p.join())).size, 9);
  assert.deepEqual(places[0], [-PITCH_X, -0]);
  for (const h of HOLES) {
    const b = boundsOf(h);
    assert.ok(b.z0 > -PITCH_Z + 0.5 && b.x1 - b.x0 < PITCH_X - 1.5, `${h.name} fits its place`);
  }
});

test('the roll of a putt is the integral of its slowing, and the speed for a distance inverts it', () => {
  for (const d of [0.5, 2, 6, 11]) assert.ok(Math.abs(rollDistance(speedFor(d)) - d) < 1e-3);
  assert.ok(rollDistance(5.6) > 8 && rollDistance(5.6) < 10, `a full putt goes eight and a half metres or so (${rollDistance(5.6)})`);
  assert.ok(HOLES.every((h) => toGo(h, 0, 0) < 2 * rollDistance(5.6) + 0.5 || h.par >= 4), 'the short holes can be reached in two');
});

test('a perfect player holes every hole in par plus two at most', () => {
  for (const h of HOLES) {
    const sim = createSim(h);
    const ball = newBall(TEE);
    let strokes = 0;
    while (ball.state !== 'holed' && strokes < h.par + 3) {
      const best = bestPutt(sim, ball);
      sim.putt(ball, best.angle, best.power);
      let t = 0;
      while (ball.state === 'rolling' && t < 20) { sim.advance(ball, 1 / 120); t += 1 / 120; }
      strokes++;
      if (ball.state === 'water') sim.drop(ball);
      sim.tick(1);
    }
    assert.equal(ball.state, 'holed', `${h.name}: holed in ${strokes}`);
    assert.ok(strokes <= h.par + 2, `${h.name}: ${strokes} against par ${h.par}`);
  }
});

test('a poorer player is poorer: the same read, carried out less well', () => {
  const h = HOLES[0];
  const seeded = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const spread = (skill) => {
    const rng = seeded(7), angles = [];
    for (let i = 0; i < 80; i++) angles.push(plan(createSim(h), newBall(TEE), { skill, rng }).angle);
    const mean = angles.reduce((a, b) => a + b, 0) / angles.length;
    return Math.sqrt(angles.reduce((s, a) => s + (a - mean) ** 2, 0) / angles.length);
  };
  assert.ok(spread(0.2) > 2 * spread(0.95));
});
