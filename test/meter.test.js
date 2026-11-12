import test from 'node:test';
import assert from 'node:assert/strict';
import { METER, sweep, judge, toSpeed, fromSpeed } from '../src/meter.js';
import { THROW_LIMITS } from '../src/lane.js';

test('the needle sweeps out and back between 0 and 1', () => {
  assert.equal(sweep(0), 0);
  assert.ok(Math.abs(sweep(METER.period / 2) - 1) < 1e-9);
  assert.ok(Math.abs(sweep(METER.period)) < 1e-9);
  assert.ok(Math.abs(sweep(METER.period * 1.25) - 0.5) < 1e-9, 'and goes round again');
  for (let t = 0; t < 10; t += 0.013) { const v = sweep(t); assert.ok(v >= 0 && v <= 1); }
});

test('meter positions map onto the throw speed range', () => {
  assert.equal(toSpeed(0), THROW_LIMITS.speed[0]);
  assert.equal(toSpeed(1), THROW_LIMITS.speed[1]);
  assert.ok(Math.abs(fromSpeed(toSpeed(0.37)) - 0.37) < 1e-9);
});

test('stopping on the mark is perfect and gives exactly the power you set', () => {
  const r = judge(0.52, 0.5);
  assert.equal(r.grade, 'perfect');
  assert.equal(r.value, 0.5);
});

test('near the mark is good and the power is where the needle was', () => {
  const r = judge(0.5 + METER.good - 0.01, 0.5);
  assert.equal(r.grade, 'good');
  assert.equal(r.value, 0.5 + METER.good - 0.01);
});

test('far from the mark is too soft or too hard', () => {
  assert.equal(judge(0.1, 0.6).grade, 'soft');
  assert.equal(judge(0.95, 0.6).grade, 'hard');
  assert.equal(judge(0.1, 0.6).value, 0.1);
});
