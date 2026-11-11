/**
 * Ten-pin scoring. A game is just the list of rolls (pins knocked down by each ball);
 * everything else is worked out from it.
 */

/** The state of frame `n` (0-9) given every roll so far. */
export function frames(rolls) {
  const out = [];
  let i = 0;
  let running = 0;
  for (let f = 0; f < 10; f++) {
    const frame = { rolls: [], score: null, total: null, strike: false, spare: false, done: false };
    out.push(frame);
    if (i >= rolls.length) continue;
    if (f < 9) {
      const a = rolls[i];
      if (a === 10) {
        frame.rolls = [a]; frame.strike = true; frame.done = true;
        const b = rolls[i + 1], c = rolls[i + 2];
        if (b !== undefined && c !== undefined) frame.score = 10 + b + c;
        i += 1;
      } else {
        const b = rolls[i + 1];
        frame.rolls = b === undefined ? [a] : [a, b];
        if (b !== undefined) {
          frame.done = true;
          if (a + b === 10) {
            frame.spare = true;
            if (rolls[i + 2] !== undefined) frame.score = 10 + rolls[i + 2];
          } else frame.score = a + b;
        }
        i += b === undefined ? 1 : 2;
      }
    } else {
      // The tenth: up to three balls, a third only for a strike or a spare.
      const r = rolls.slice(i, i + 3);
      frame.rolls = r;
      frame.strike = r[0] === 10;
      frame.spare = !frame.strike && r.length > 1 && r[0] + r[1] === 10;
      const bonus = frame.strike || frame.spare;
      frame.done = bonus ? r.length === 3 : r.length === 2;
      if (frame.done) frame.score = r.reduce((s, v) => s + v, 0);
      i += r.length;
    }
    if (frame.score !== null && (out[f - 1]?.total ?? 0) !== null) {
      running = (f === 0 ? 0 : out[f - 1].total) + frame.score;
      frame.total = running;
    } else frame.total = null;
    if (f > 0 && out[f - 1].total === null) frame.total = null;
  }
  return out;
}

/** Where the game is: the frame (0-9), the ball within it (0-2), how many pins stand, and whether it is over. */
export function position(rolls) {
  const fr = frames(rolls);
  const f = fr.findIndex((x) => !x.done);
  if (f === -1) return { frame: 9, ball: fr[9].rolls.length, standing: 0, over: true };
  const r = fr[f].rolls;
  let standing = 10;
  if (f < 9) {
    if (r.length === 1) standing = 10 - r[0];
  } else if (r.length === 1) standing = r[0] === 10 ? 10 : 10 - r[0];
  else if (r.length === 2) standing = r[0] === 10 ? (r[1] === 10 ? 10 : 10 - r[1]) : 10; // a spare re-racks
  return { frame: f, ball: r.length, standing, over: false };
}

/** Whether the next ball starts on a full rack. */
export const freshRack = (rolls) => {
  const p = position(rolls);
  return p.standing === 10;
};

/** The final score so far (every complete frame, plus the pins of a frame still waiting on its bonus balls are not counted). */
export function total(rolls) {
  const fr = frames(rolls);
  let last = 0;
  for (const f of fr) if (f.total !== null) last = f.total;
  return last;
}

/** The score an unfinished game would have if nothing more fell: used for the live display. */
export function provisional(rolls) {
  let s = 0;
  const fr = frames(rolls);
  for (const f of fr) s = f.total ?? s;
  return s;
}

/** Labels for a frame's boxes: X, /, - (a miss) or a digit. */
export function marks(frame, index) {
  const r = frame.rolls;
  const out = [];
  const tenth = index === 9;
  let standing = 10;
  r.forEach((v, k) => {
    let label;
    if (v === 10 && standing === 10) label = 'X';
    else if (k > 0 && standing - v === 0 && standing !== 10) label = '/';
    else if (v === 0) label = '-';
    else label = String(v);
    out.push(label);
    standing -= v;
    if (standing === 0 && tenth) standing = 10;
  });
  return out;
}

/** A perfect game is twelve strikes. */
export const PERFECT = 300;
