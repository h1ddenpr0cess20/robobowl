/**
 * Working out a putt. The robots (and the player's auto-aim) do it the way a person reads a green: pick where to aim, pick how
 * hard, and play the putt out in their head first. Here that is exact: every candidate is rolled out on a copy of the world at
 * this very moment (so a windmill's turn is read too), and the best is kept: the one that holes out, or ends nearest the cup
 * along the way round. A player's skill is then how well they carry it out: the angle and the power come out a little off.
 */
import { CUP_R, PHYS, createSim, newBall, playOut } from './physics.js';
import { toGo } from './holes.js';

const gauss = (rng) => { let s = 0; for (let i = 0; i < 4; i++) s += rng(); return (s - 2) * 1.7; };

/** The distance a ball struck at `v` rolls before it stops (constant rub plus drag): the integral of v / (f + k v). */
export function rollDistance(v) {
  const f = PHYS.friction, k = PHYS.drag;
  return v / k - (f / (k * k)) * Math.log(1 + (k * v) / f);
}

/** The speed that rolls exactly `d` metres. */
export function speedFor(d) {
  let lo = 0, hi = PHYS.vmax * 1.5;
  for (let i = 0; i < 30; i++) { const mid = (lo + hi) / 2; if (rollDistance(mid) < d) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}

/**
 * The best putt from `ball` in `sim` as it is now: `{ angle, power, result }`, where `result` is what the ball does if struck exactly so.
 */
export function bestPutt(sim, ball) {
  const { hole } = sim;
  const from = [ball.x, ball.z];
  // Where to aim: the cup, and each corner of the way to it that is still ahead.
  const targets = [hole.cup, ...hole.path.slice(1, -1).reverse(), ...(hole.portals ?? []).map((p) => p.a)];
  const seen = [];
  let best = null;
  for (const t of targets) {
    const dx = t[0] - from[0], dz = t[1] - from[1], d = Math.hypot(dx, dz);
    if (d < 0.15) continue;
    const base = Math.atan2(dz, dx);
    for (const da of [0, 0.02, -0.02, 0.05, -0.05]) {
      for (const over of [0.12, 0.4, 0.8, 1.5, 3]) {
        const power = Math.min(1, speedFor(d + over) / PHYS.vmax);
        const key = `${(base + da).toFixed(3)}:${power.toFixed(2)}`;
        if (seen.includes(key)) continue;
        seen.push(key);
        const r = playOut(sim, from, base + da, power);
        const holed = r.state === 'holed';
        const score = holed ? 1000 - r.time * 2 - r.hits : -toGo(hole, r.x, r.z) - (r.state === 'water' ? 6 : 0) - r.hits * 0.03;
        if (!best || score > best.score) best = { angle: base + da, power, score, result: r };
      }
    }
  }
  if (!best) best = { angle: Math.atan2(hole.cup[1] - from[1], hole.cup[0] - from[0]), power: 0.3, score: 0, result: null };
  return best;
}

/**
 * A putt as a player of `skill` (0 to 1) carries out the best one: the angle off by a little and the power off by a little,
 * more the lower the skill. `rng` is a 0..1 source.
 */
export function plan(sim, ball, { skill = 0.6, rng = Math.random } = {}) {
  const best = bestPutt(sim, ball);
  const aim = 0.012 + 0.055 * (1 - skill), force = 0.012 + 0.08 * (1 - skill);
  return {
    angle: best.angle + gauss(rng) * aim,
    power: Math.max(0.05, Math.min(1, best.power * (1 + gauss(rng) * force))),
    exact: best,
  };
}

export { CUP_R, createSim, newBall };
