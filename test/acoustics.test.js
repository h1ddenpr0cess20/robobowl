import assert from 'node:assert/strict';
import { test } from 'node:test';
import { acoustics, SPEED_OF_SOUND } from '../src/acoustics.js';

// A listener at the foul line, facing down the lane (-z): right is +x.
const ears = { x: 0, y: 1.5, z: 0, fx: 0, fz: -1 };
const at = (x, z, y = 1.5) => [x, y, z];

test('loudness falls 6 dB for every doubling of distance, from the reference distance out', () => {
  const near = acoustics(ears, at(0, -4), 2), far = acoustics(ears, at(0, -8), 2), farther = acoustics(ears, at(0, -16), 2);
  assert.ok(Math.abs(near.gain / far.gain - 2) < 1e-9);
  assert.ok(Math.abs(far.gain / farther.gain - 2) < 1e-9);
  assert.ok(Math.abs(20 * Math.log10(near.gain / far.gain) - 6.02) < 0.01, '6 dB');
});

test('a louder thing carries further: the same distance is louder for a larger reference distance', () => {
  const p = at(0, -10);
  assert.ok(acoustics(ears, p, 7).gain > acoustics(ears, p, 2.5).gain);
});

test('sound arrives late, at the speed of sound', () => {
  const a = acoustics(ears, at(0, -18.5), 5);
  assert.ok(Math.abs(a.delay - Math.hypot(18.5, 0) / SPEED_OF_SOUND) < 0.002, `${a.delay}`);
  assert.ok(a.delay > 0.05 && a.delay < 0.06, 'about 54 ms from the pin deck to the foul line');
  assert.ok(acoustics(ears, at(0, -2), 5).delay < a.delay);
});

test('the air takes the highs off distant sounds and the far ones are the more reverberant', () => {
  const near = acoustics(ears, at(0, -2), 5), far = acoustics(ears, at(0, -18), 5);
  assert.ok(far.cutoff < near.cutoff);
  assert.ok(far.wet > near.wet);
});

test('stereo place is where it is across the listener’s view', () => {
  assert.ok(acoustics(ears, at(4, -6), 5).pan > 0.3, 'to the right');
  assert.ok(acoustics(ears, at(-4, -6), 5).pan < -0.3, 'to the left');
  assert.ok(Math.abs(acoustics(ears, at(0, -6), 5).pan) < 1e-9, 'dead ahead');
  // Turned round to face up the lane, the same source is on the other side.
  const back = { ...ears, fz: 1 };
  assert.ok(acoustics(back, at(4, -6), 5).pan < -0.3);
  // Facing across the lanes (+x), a source down the lane (-z) is on the left.
  const side = { ...ears, fx: 1, fz: 0 };
  assert.ok(acoustics(side, at(0, -6), 5).pan < -0.3);
});

test('right on top of the listener there is no side, and the gain never goes wild', () => {
  const a = acoustics(ears, [0.05, 1.5, 0.05], 5);
  assert.ok(Math.abs(a.pan) < 0.2);
  assert.ok(a.gain <= 1 && Number.isFinite(a.gain));
});
