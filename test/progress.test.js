import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addBall, addGame, countTurkeys, createSave, DEFAULT_LOADOUT, emptyStats, sanitize, SECTIONS, unlockedIds, describe } from '../src/progress.js';

const memory = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };

test('everything the loadout starts with is unlocked from the start', () => {
  const ids = unlockedIds(emptyStats());
  for (const s of SECTIONS) if (!['metal', 'wood'].includes(s.slot)) assert.ok(ids.has(`${s.slot}:${DEFAULT_LOADOUT[s.slot]}`), s.slot);
});

test('stats unlock items, and a locked choice falls back to the default', () => {
  const s = emptyStats();
  assert.equal(sanitize({ build: 'heavy' }, s).build, 'standard');
  assert.equal(sanitize({ build: 'heavy' }, { ...s, best: 120 }).build, 'heavy');
  assert.ok(unlockedIds({ ...s, strikes: 8 }).has('ballDesign:flame'));
  assert.equal(describe({ stat: 'strikes', value: 1 }), 'Bowl 1 strike');
});

test('stats add up', () => {
  let s = addBall(emptyStats(), { pins: 10, strike: true });
  s = addBall(s, { pins: 0, gutter: true });
  s = addGame(s, { score: 150, turkeys: 1, perfect: false });
  assert.deepEqual([s.pins, s.strikes, s.gutters, s.games, s.best, s.turkeys], [10, 1, 1, 1, 150, 1]);
});

test('turkeys: three in a row, and each strike after that is another', () => {
  assert.equal(countTurkeys([10, 10, 10, 5, 5]), 1);
  assert.equal(countTurkeys([10, 10, 10, 10]), 2);
  assert.equal(countTurkeys(Array(12).fill(10)), 10);
  assert.equal(countTurkeys([10, 10, 5, 5, 10, 10]), 0);
});

test('the save round-trips, and a corrupt one is ignored', () => {
  const store = memory();
  const a = createSave(store);
  a.data.stats.pins = 600; a.data.loadout.ballPalette = 'candy'; a.save();
  const b = createSave(store);
  assert.equal(b.data.stats.pins, 600);
  assert.equal(b.data.loadout.ballPalette, 'candy');
  store.setItem('robobowl.v1', '{nope');
  assert.equal(createSave(store).data.stats.pins, 0);
});
