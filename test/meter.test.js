import test from 'node:test';
import assert from 'node:assert/strict';
import { METER, DIFFICULTIES, periodFor, sweep, judge, toSpeed, fromSpeed } from '../src/meter.js';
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

test('a shorter period sweeps faster, and the default is the Easy period', () => {
  assert.equal(sweep(0.5, 1), 1, 'half of a one-second sweep is the top');
  assert.ok(Math.abs(sweep(METER.period / 2) - sweep(METER.period / 2, METER.period)) < 1e-9);
  assert.ok(Math.abs(sweep(0.9, 1.8) - sweep(0.45, 0.9)) < 1e-9, 'both are half way through their sweep');
  assert.equal(periodFor('easy'), METER.period);
  assert.ok(periodFor('normal') < periodFor('easy'));
  assert.ok(periodFor('hard') < periodFor('normal'));
});

test('each difficulty is a level in the menu, and an unknown one plays as Easy', () => {
  assert.deepEqual(DIFFICULTIES.map((d) => d.id), ['easy', 'normal', 'hard']);
  assert.equal(periodFor('impossible'), periodFor('easy'));
  assert.equal(periodFor(undefined), periodFor('easy'));
});
