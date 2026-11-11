import assert from 'node:assert/strict';
import { test } from 'node:test';
import { frames, marks, position, total } from '../src/scoring.js';

const run = (n, v) => Array(n).fill(v);

test('a perfect game is 300', () => {
  const r = run(12, 10);
  assert.equal(total(r), 300);
  assert.equal(position(r).over, true);
});

test('all gutters is 0 and all fives (spares) with a five is 150', () => {
  assert.equal(total(run(20, 0)), 0);
  assert.equal(total(run(21, 5)), 150);
});

test('a strike waits for its two bonus balls', () => {
  const fr = frames([10, 3]);
  assert.equal(fr[0].total, null);
  assert.equal(frames([10, 3, 4])[0].total, 17);
  assert.equal(frames([10, 3, 4])[1].total, 24);
});

test('a spare waits for one bonus ball', () => {
  assert.equal(frames([7, 3])[0].total, null);
  assert.equal(frames([7, 3, 5])[0].total, 15);
});

test('known game', () => {
  const r = [10, 7, 3, 9, 0, 10, 0, 8, 8, 2, 0, 6, 10, 10, 10, 8, 1];
  assert.equal(total(r), 167);
});

test('position: rack, second ball and the tenth', () => {
  assert.deepEqual(position([]), { frame: 0, ball: 0, standing: 10, over: false });
  assert.deepEqual(position([4]), { frame: 0, ball: 1, standing: 6, over: false });
  assert.equal(position([10]).frame, 1);
  const nine = run(18, 0);
  assert.equal(position([...nine, 10]).standing, 10);
  assert.equal(position([...nine, 10, 4]).standing, 6);
  assert.equal(position([...nine, 6, 4]).standing, 10);
  assert.equal(position([...nine, 6, 4, 3]).over, true);
  assert.equal(position([...nine, 6, 3]).over, true);
});

test('marks', () => {
  const fr = frames([10, 7, 3, 0, 9]);
  assert.deepEqual(marks(fr[0], 0), ['X']);
  assert.deepEqual(marks(fr[1], 1), ['7', '/']);
  assert.deepEqual(marks(fr[2], 2), ['-', '9']);
  const t = frames([...run(18, 0), 10, 10, 5])[9];
  assert.deepEqual(marks(t, 9), ['X', 'X', '5']);
  assert.deepEqual(marks(frames([...run(18, 0), 10, 4, 6])[9], 9), ['X', '4', '/']);
});
