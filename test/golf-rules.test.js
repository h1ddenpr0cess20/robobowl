import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FIGHT, MAX_STROKES, damageOf, honours, labelFor, nextToPlay, parSoFar, reactionFor, relative, sum, winnerOf } from '../src/golf/rules.js';
import { HOLES } from '../src/golf/holes.js';
import { addBrawl, addHole, addRound, createSave, DEFAULT_LOADOUT, describe, emptyStats, sanitize, SECTIONS, unlockedIds } from '../src/progress.js';
import { PUTTER_HEAD_NAMES } from 'madness-engine/props/putter';

test('a score is named against par', () => {
  assert.equal(labelFor(1, 4), 'Hole in one!');
  assert.equal(labelFor(1, 2), 'Hole in one!');
  assert.deepEqual([2, 3, 4, 5, 6].map((s) => labelFor(s, 4)), ['Eagle!', 'Birdie!', 'Par', 'Bogey', 'Double bogey']);
  assert.equal(labelFor(7, 3), '+4');
  assert.deepEqual([1, 2, 3, 4].map((s) => reactionFor(s, 3)), ['dance', 'cheer', 'bow', 'shrug']);
  assert.deepEqual([relative(3, 3), relative(5, 3), relative(2, 3)], ['E', '+2', '-1']);
  assert.equal(sum([3, null, 4]), 7);
  assert.equal(parSoFar([2, null, 3], HOLES), HOLES[0].par + HOLES[2].par);
  assert.equal(MAX_STROKES, 6);
});

test('the honours: the best score on the last hole goes first, ties keeping their order', () => {
  assert.deepEqual(honours(['a', 'b', 'c', 'd'], { a: 4, b: 2, c: 3, d: 2 }), ['b', 'd', 'c', 'a']);
  assert.deepEqual(honours(['a', 'b'], { a: 3, b: 3 }), ['a', 'b']);
});

test('on the tee they go in order; after that whoever is farthest from the cup plays, and the holed are done', () => {
  const hole = HOLES[0];
  const at = (id, z, strokes, done = false) => ({ id, done, strokes, ball: { x: 0, z } });
  const order = ['b', 'a', 'c'];
  assert.equal(nextToPlay([at('a', 0, 0), at('b', 0, 0), at('c', 0, 0)], hole, order).id, 'b', 'the honours on the tee');
  // b has played; a and c are still on the tee, and go before anyone plays a second shot.
  assert.equal(nextToPlay([at('a', 0, 0), at('b', -3, 1), at('c', 0, 0)], hole, order).id, 'a');
  // All have played: the farthest from the cup (z closest to 0, the tee) goes.
  assert.equal(nextToPlay([at('a', -3, 1), at('b', -6, 1), at('c', -1, 1)], hole, order).id, 'c');
  assert.equal(nextToPlay([at('a', -3, 1), at('b', -6, 1), at('c', -1, 2, true)], hole, order).id, 'a');
  assert.equal(nextToPlay([at('a', -7.8, 1, true), at('b', -7.8, 2, true)], hole, order), null);
});

test('a blow does damage within its range, and a blocked one only a little of it', () => {
  for (const move of Object.keys(FIGHT.damage)) {
    const [lo, hi] = FIGHT.damage[move];
    assert.equal(damageOf(move, 0), lo);
    assert.equal(damageOf(move, 1), hi);
    assert.ok(damageOf(move, 0.5, true) < lo * 0.5);
  }
  assert.ok(FIGHT.damage.uppercut[0] > FIGHT.damage.jab[1] - 1, 'the heavy blows are heavier');
  // About eight to fifteen good blows to knock a robot out: a fight, not a flick.
  assert.ok(FIGHT.hp / FIGHT.damage.cross[1] >= 7 && FIGHT.hp / FIGHT.damage.jab[0] <= 17);
});

test('who has won a fight', () => {
  const a = { hp: 40 }, b = { hp: 0 };
  assert.equal(winnerOf(a, b), a);
  assert.equal(winnerOf(b, a), a);
  assert.equal(winnerOf({ hp: 10 }, { hp: 12 }), null);
  assert.equal(winnerOf({ hp: 0 }, { hp: 0 }).hp, 0, 'two at once: someone is named');
});

test('golf stats add up: holes, holes in one, birdies, rounds, fights', () => {
  let s = addHole(emptyStats(), { strokes: 1, par: 3 });
  s = addHole(s, { strokes: 2, par: 3 });
  s = addHole(s, { strokes: 5, par: 3 });
  assert.deepEqual([s.holes, s.aces, s.birdies, s.putts], [3, 1, 2, 8]);
  s = addRound(s, { total: 31 });
  s = addRound(s, { total: 35 });
  s = addRound(s, { total: 29 });
  assert.deepEqual([s.rounds, s.bestRound], [3, 29], 'the best round is the lowest');
  s = addBrawl(addBrawl(s, { won: true }), { won: false });
  assert.equal(s.brawls, 1);
});

test('the putter is in the locker: free choices from the start, the rest earned on the course', () => {
  const ids = unlockedIds(emptyStats());
  for (const slot of ['putterHead', 'putterMetal', 'putterShaft', 'putterGrip', 'putterGlow', 'golfBall']) assert.ok(ids.has(`${slot}:${DEFAULT_LOADOUT[slot]}`), slot);
  const heads = SECTIONS.find((s) => s.slot === 'putterHead').items;
  assert.deepEqual(heads.map((i) => i.id), PUTTER_HEAD_NAMES, 'a locker head for each head the engine makes');
  assert.equal(sanitize({ putterHead: 'mallet' }, emptyStats()).putterHead, 'blade');
  assert.equal(sanitize({ putterHead: 'mallet' }, { ...emptyStats(), holes: 3 }).putterHead, 'mallet');
  assert.ok(unlockedIds({ ...emptyStats(), aces: 1 }).has('golfBall:#ffffff'));
  assert.equal(describe({ stat: 'brawls', value: 3 }), 'Win 3 fights');
  assert.equal(describe({ stat: 'aces', value: 1 }), 'Make 1 hole in one');
});

test('an old save (no golf in it) loads with golf stats at nothing, in bowling', () => {
  const store = (() => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; })();
  store.setItem('robobowl.v1', JSON.stringify({ stats: { pins: 700, strikes: 5 }, loadout: { ballPalette: 'ember' }, settings: { music: 0.2 } }));
  const save = createSave(store);
  assert.equal(save.data.stats.pins, 700);
  assert.equal(save.data.stats.holes, 0);
  assert.equal(save.data.settings.mode, 'bowling');
  assert.equal(save.data.loadout.putterHead, 'blade');
});
