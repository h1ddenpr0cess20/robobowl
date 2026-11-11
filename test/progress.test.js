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

import { BALL_PALETTES, PIN_PALETTES, ballColors, isHex, pinColors, randomBall, randomPin, validCustom } from '../src/palettes.js';

test('there are many palettes, each complete, with its own name and a way to earn it', () => {
  assert.ok(BALL_PALETTES.length >= 24 && PIN_PALETTES.length >= 20);
  for (const [list, keys] of [[BALL_PALETTES, ['base', 'swirl', 'accent', 'holes']], [PIN_PALETTES, ['base', 'swirl', 'accent', 'stripe']]]) {
    assert.equal(new Set(list.map((p) => p.id)).size, list.length, 'unique ids');
    assert.equal(new Set(list.map((p) => p.name)).size, list.length, 'unique names');
    for (const p of list) {
      assert.ok(p.req && typeof p.req.value === 'number', `${p.id} has a requirement`);
      if (!p.custom) for (const k of keys) assert.ok(isHex(p[k]), `${p.id}.${k} is a color`);
    }
    assert.equal(list.at(-1).custom, true, 'the custom option is last');
  }
});

test('custom colors: checked on the way in, and a random harmony is always valid', () => {
  assert.deepEqual(validCustom({ base: 'red', swirl: '#112233' }, { base: '#000000', swirl: '#ffffff' }), { base: '#000000', swirl: '#112233' });
  assert.deepEqual(validCustom(null, { base: '#abcdef' }), { base: '#abcdef' });
  for (let i = 0; i < 200; i++) {
    for (const c of [randomBall(), randomPin()]) for (const v of Object.values(c)) assert.ok(isHex(v), v);
  }
  const lo = { ballPalette: 'custom', ballCustom: { base: '#010203', swirl: '#040506', accent: '#070809', holes: '#0a0b0c' }, pinPalette: 'noir' };
  assert.equal(ballColors(lo).base, '#010203');
  assert.equal(pinColors(lo).stripe, '#d8a93a');
});

test('a saved custom color that is not a color is replaced, and the custom option is locked at first', () => {
  const lo = sanitize({ ballPalette: 'custom', ballCustom: { base: 'nope' } }, emptyStats());
  assert.equal(lo.ballPalette, 'lagoon');
  assert.ok(isHex(lo.ballCustom.base));
  assert.equal(sanitize({ ballPalette: 'custom' }, { ...emptyStats(), strikes: 30 }).ballPalette, 'custom');
});

import { nextUnlock, progressOf, RESIN } from '../src/progress.js';

test('unlock progress: how far along an item is, and which locked item is closest', () => {
  const red = RESIN.find((i) => i.id === 'red');
  assert.deepEqual(progressOf({ pins: 40 }, red), { have: 40, need: 80, fraction: 0.5 });
  assert.equal(progressOf({ pins: 500 }, red).fraction, 1);
  const next = nextUnlock({ pins: 60 }, RESIN);
  assert.equal(next.item.id, 'red', 'grey is open at 60 pins, red (80) is the closest');
  assert.equal(nextUnlock({ pins: 99999 }, RESIN), null);
});
