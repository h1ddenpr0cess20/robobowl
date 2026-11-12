/**
 * The power meter: a needle sweeps the power range back and forth and you stop it with a second press. A gold mark at the
 * standard power (`SWEET`) is the throw the aiming guide and the auto-aim describe; where you stop the needle is the speed
 * the ball is let go at. (Power is only ever the timing: there is no slider for it.)
 */
import { THROW_LIMITS } from './lane.js';

/** `period`: seconds for one sweep out and back (the default, Easy). `perfect`, `good`: half-widths around the mark, as a fraction of the range. `grace`: presses this soon after the start are ignored (a double click is not a throw). */
export const METER = Object.freeze({ period: 1.8, perfect: 0.05, good: 0.12, grace: 0.2 });

/** The difficulty levels, in the order the menu shows them. Each sets how long the needle takes to sweep out and back. */
export const DIFFICULTIES = Object.freeze([
  { id: 'easy', name: 'Easy', period: METER.period },
  { id: 'normal', name: 'Normal', period: 1.35 },
  { id: 'hard', name: 'Hard', period: 0.95 },
]);

/** The sweep period for a difficulty id; an unknown id is played as Easy. */
export const periodFor = (id) => (DIFFICULTIES.find((d) => d.id === id) ?? DIFFICULTIES[0]).period;

/** The power the gold mark stands for: the aiming guide and the auto-aim are worked out at it. */
export const SWEET = 8.2;

const [LOW, HIGH] = THROW_LIMITS.speed;

/** Meter position (0 to 1) to ball speed, and back. */
export const toSpeed = (v) => LOW + v * (HIGH - LOW);
export const fromSpeed = (s) => (s - LOW) / (HIGH - LOW);

/** The needle `t` seconds after the meter starts: 0 → 1 → 0, at a steady pace (`period` seconds for each sweep out and back). */
export function sweep(t, period = METER.period) {
  const p = (t / period) % 1;
  return p < 0.5 ? p * 2 : 2 - p * 2;
}

/** How a stop at `value` did against the mark at `target`: its grade and the power it gives (dead on the mark if it was perfect). */
export function judge(value, target) {
  const d = value - target, a = Math.abs(d);
  if (a <= METER.perfect) return { grade: 'perfect', value: target };
  return { grade: a <= METER.good ? 'good' : d < 0 ? 'soft' : 'hard', value };
}
