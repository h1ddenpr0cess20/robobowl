/**
 * The rules of the round, with no scene in them: how a hole is scored, who plays next, and how a fight between two
 * robots is settled. (golf/game.js plays them out.)
 */
import { toGo } from './holes.js';

/** A hole that is not holed in this many strokes is picked up and scored as this many. */
export const MAX_STROKES = 6;

/** What a score on a hole is called. */
export function labelFor(strokes, par) {
  if (strokes === 1) return 'Hole in one!';
  const d = strokes - par;
  if (d <= -3) return 'Albatross!';
  if (d === -2) return 'Eagle!';
  if (d === -1) return 'Birdie!';
  if (d === 0) return 'Par';
  if (d === 1) return 'Bogey';
  if (d === 2) return 'Double bogey';
  if (d === 3) return 'Triple bogey';
  return `+${d}`;
}

/** How a golfer takes a score: 'dance' (a hole in one), 'cheer' (under par), 'bow' (par), 'shrug' (over). */
export function reactionFor(strokes, par) {
  if (strokes === 1) return 'dance';
  if (strokes < par) return 'cheer';
  if (strokes === par) return 'bow';
  return 'shrug';
}

/** A score against par as a golfer writes it: −2, E, +1. */
export const relative = (strokes, par) => (strokes === par ? 'E' : strokes > par ? `+${strokes - par}` : `${strokes - par}`);

/** The sum of a row of scores, ignoring the holes not yet played (null). */
export const sum = (row) => row.reduce((s, v) => s + (v ?? 0), 0);

/** The par of the holes played (those with a score in `row`). */
export const parSoFar = (row, holes) => row.reduce((s, v, i) => s + (v === null || v === undefined ? 0 : holes[i].par), 0);

/**
 * Who plays first on the next hole: whoever scored lowest on the last one (the honours), ties kept in the order they had.
 * `last` is each player's score on the hole just played.
 */
export function honours(order, last) {
  return [...order].sort((a, b) => last[a] - last[b] || order.indexOf(a) - order.indexOf(b));
}

/**
 * The player to hit next: on the tee, in the order of the honours; after that whoever is farthest from the hole (by the way round it)
 * and has not holed out. `players` are `{ id, done, strokes, ball: { x, z } }`; returns the player or null if all are done.
 */
export function nextToPlay(players, hole, order) {
  const live = players.filter((p) => !p.done);
  if (!live.length) return null;
  const fresh = live.filter((p) => p.strokes === 0);
  if (fresh.length === live.length) return live.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id))[0];
  // (Someone still on the tee has not played yet: the tee goes first for all, in turn.)
  if (fresh.length) return fresh.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id))[0];
  return live.sort((a, b) => toGo(hole, b.ball.x, b.ball.z) - toGo(hole, a.ball.x, a.ball.z) || order.indexOf(a.id) - order.indexOf(b.id))[0];
}

// ——— the fight

export const FIGHT = Object.freeze({
  hp: 100,
  /** The damage of each blow, `[least, most]`. */
  damage: { jab: [6, 9], cross: [9, 13], hook: [11, 15], uppercut: [13, 18] },
  /** A blow that is blocked does this share of its damage. */
  blocked: 0.15,
  /** The least time between a robot's own blows (seconds). */
  cooldown: 0.55,
});

/** The damage of one blow: a `roll` of 0..1 picks within the move's range, `blocked` cuts it. */
export function damageOf(move, roll, blocked = false) {
  const [lo, hi] = FIGHT.damage[move] ?? FIGHT.damage.jab;
  const d = lo + (hi - lo) * roll;
  return blocked ? Math.round(d * FIGHT.blocked) : Math.round(d);
}

/** Who has won a fight: the one still standing when the other's strength is gone, or null. */
export function winnerOf(a, b) {
  if (a.hp <= 0 && b.hp <= 0) return a.hp <= b.hp ? b : a;
  if (a.hp <= 0) return b;
  if (b.hp <= 0) return a;
  return null;
}
