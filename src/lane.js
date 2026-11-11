/**
 * The lane, the ball and the pins: a small rigid-body simulation in meters, laid out as the real thing is.
 *
 * The foul line is z = 0 and the lane runs away down -z to the head pin at z = -18.29. x is across the lane
 * (+x to the bowler's right). The ball rolls on the floor (a circle), curving as it hooks once it is out of the oil;
 * the pins are circles that topple when they are hit, slide, tumble and are hit by each other. A pin that is not
 * standing when everything has stopped counts as down.
 */

export const LANE = Object.freeze({
  width: 1.0668,           // 41.5 in between the gutters
  half: 0.5334,
  gutter: 0.235,           // each gutter's width
  length: 18.29,           // foul line to head pin
  pinSpacing: 0.3048,      // 12 in between pins
  deckEnd: -19.35,         // past this the pins and the ball drop into the pit
  backWall: -20.35,
  approach: 4.6,           // the approach is this long behind the foul line
});
export const BALL = Object.freeze({ r: 0.108, mass: 6.8 });
export const PIN = Object.freeze({ r: 0.06, rDown: 0.085, mass: 1.5, height: 0.381, com: 0.16 });
export const HEAD_Z = -LANE.length;

/** The ten spots of the rack, head pin first, as the numbers on a pin deck go: 1 / 2 3 / 4 5 6 / 7 8 9 10. */
export const SPOTS = (() => {
  const out = [];
  for (let row = 0; row < 4; row++) {
    for (let k = 0; k <= row; k++) out.push({ x: (k - row / 2) * LANE.pinSpacing, z: HEAD_Z - row * LANE.pinSpacing * Math.cos(Math.PI / 6) });
  }
  return out;
})();

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** What a throw is: where on the foul line, which way, how hard, and how much it hooks. */
export const THROW_LIMITS = Object.freeze({ x: [-0.46, 0.46], angle: [-0.07, 0.07], speed: [4.5, 10.5], hook: [-1, 1] });

/** How much the ball curves sideways, in m/s², at lane position `z` for a throw's `hook` and `speed`. */
export function hookAccel(hook, speed, z) {
  // Straight through the oil, then the lane dries out and the ball grips and turns, finishing a little before the pins.
  const grip = smooth(-5, -12.5, z) * (1 - smooth(-16.5, -18.5, z) * 0.6);
  return hook * 2.2 * grip * clamp(8 / speed, 0.6, 1.5);
}

/**
 * Moves a free ball on for `dt`: the hook turns its heading (it does not add speed) and the boards slow it, a little in the oil
 * and more where the lane is dry. `b` has x, z, vx, vz, hook and speed (the speed it was thrown at).
 */
export function advanceBall(b, dt) {
  const before = Math.hypot(b.vx, b.vz);
  b.vx += hookAccel(b.hook, b.speed, b.z) * dt;
  const now = Math.max(1, before - (b.z > -12 ? 0.12 : 0.34) * dt);
  const k = now / (Math.hypot(b.vx, b.vz) || 1);
  b.vx *= k; b.vz *= k;
  b.x += b.vx * dt;
  b.z += b.vz * dt;
}

/** The ball's path from release, ignoring the pins: [x, z] every `dz` meters. Used to draw the aiming guide. */
export function trajectory({ x, angle, speed, hook }, dz = 0.5) {
  const pts = [[x, 0]];
  const b = { x, z: 0, vx: Math.sin(angle) * speed, vz: -Math.cos(angle) * speed, hook, speed };
  let next = -dz;
  for (let i = 0; i < 4000 && b.z > HEAD_Z - 0.6; i++) {
    advanceBall(b, 1 / 120);
    if (Math.abs(b.x) > LANE.half) break;
    if (b.z <= next) { pts.push([b.x, b.z]); next -= dz; }
  }
  return pts;
}

export function createPins(standing = Array(10).fill(true)) {
  return SPOTS.map((s, id) => ({
    id, x: s.x, z: s.z, y: 0, vx: 0, vz: 0, vy: 0,
    state: standing[id] ? 'up' : 'gone', // up | fall | down | pit | gone
    tilt: 0, tiltVel: 0, dx: 0, dz: -1, wobble: 0, hit: 0,
  }));
}

/**
 * A throw in flight. `step(dt)` advances it; `events` collects what happened for the game to hear and see
 * (`{ type: 'pin', speed, at }`, `'ball-pin'`, `'gutter'`, `'pit'`, `'wall'`).
 */
export function createRoll(pins, { x, angle, speed, hook, z = 0, y = BALL.r }) {
  const ball = {
    x, z, vx: Math.sin(angle) * speed, vz: -Math.cos(angle) * speed, y, vy: 0, landed: y <= BALL.r + 1e-6,
    hook, speed, gutter: false, pit: false, done: false, traveled: 0,
  };
  const roll = {
    ball, pins, time: 0, events: [], settled: false, hits: 0,
    step(dt) { stepRoll(roll, dt); },
    /** Runs to the end (for tests and a quick result). */
    finish(limit = 20) { while (!roll.settled && roll.time < limit) roll.step(1 / 240); return roll.result(); },
    result() { return pins.map((p) => p.state === 'up'); },
  };
  return roll;
}

function topple(p, nx, nz, speed) {
  if (p.state !== 'up') return;
  p.state = 'fall';
  const m = Math.hypot(nx, nz) || 1;
  p.dx = nx / m; p.dz = nz / m;
  p.tilt = 0.05;
  p.tiltVel = 1.2 + speed * 0.7;
  if (speed > 3) { p.vy = Math.min(3.2, speed * 0.28 * (0.5 + Math.random() * 0.7)); p.y = 0.001; p.tiltVel += speed * 0.9; }
}

function bump(roll, a, b, ra, rb, ma, mb, e) {
  // a and b are movers with x, z, vx, vz. Returns the closing speed if they touched.
  const dx = b.x - a.x, dz = b.z - a.z;
  const d = Math.hypot(dx, dz), min = ra + rb;
  if (d >= min || d < 1e-6) return 0;
  const nx = dx / d, nz = dz / d;
  const rel = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
  const push = min - d;
  const wa = mb / (ma + mb), wb = ma / (ma + mb);
  a.x -= nx * push * wa; a.z -= nz * push * wa;
  b.x += nx * push * wb; b.z += nz * push * wb;
  if (rel <= 0) return 0;
  const j = ((1 + e) * rel) / (1 / ma + 1 / mb);
  a.vx -= (j / ma) * nx; a.vz -= (j / ma) * nz;
  b.vx += (j / mb) * nx; b.vz += (j / mb) * nz;
  return rel;
}

function stepRoll(roll, dt) {
  const { ball, pins } = roll;
  roll.time += dt;
  // ——— the ball
  if (!ball.done) {
    // Let go above the boards, it drops onto them first.
    if (!ball.landed) {
      ball.vy -= 9.8 * dt; ball.y += ball.vy * dt;
      if (ball.y <= BALL.r) { ball.y = BALL.r; roll.events.push({ type: 'land', speed: -ball.vy, at: [ball.x, ball.z] }); ball.vy = 0; ball.landed = true; }
    }
    if (!ball.gutter && !ball.pit) {
      advanceBall(ball, dt);
      ball.traveled += Math.hypot(ball.vx, ball.vz) * dt;
      if (ball.z < HEAD_Z + 0.9 && Math.abs(ball.x) > LANE.half) {
        // Past the lane's edge before the pins: it is in the gutter for good.
        ball.gutter = true;
        ball.gx = Math.sign(ball.x) * (LANE.half + LANE.gutter / 2);
        roll.events.push({ type: 'gutter', at: [ball.x, ball.z] });
      } else if (ball.z < HEAD_Z - 0.2 && Math.abs(ball.x) > LANE.half + 0.1) {
        // Out in the gutter past the head pin: a ball here (after a hit) runs on into the pit.
        ball.gutter = true; ball.gx = Math.sign(ball.x) * (LANE.half + LANE.gutter / 2);
      }
      if (ball.z < LANE.deckEnd) { ball.pit = true; roll.events.push({ type: 'pit', at: [ball.x, ball.z], what: 'ball' }); }
    } else if (ball.gutter && !ball.pit) {
      ball.x += (ball.gx - ball.x) * Math.min(1, dt * 14);
      ball.vx = 0;
      ball.z += ball.vz * dt;
      ball.y = Math.max(BALL.r - 0.07, ball.y - dt * 1.5);
      if (ball.z < LANE.deckEnd) { ball.pit = true; roll.events.push({ type: 'pit', at: [ball.x, ball.z], what: 'ball' }); }
    } else {
      ball.vz = Math.min(ball.vz, -1.5) * (1 - 0.5 * dt);
      ball.z += ball.vz * dt;
      ball.y -= dt * 2.5;
      if (ball.z < LANE.backWall + 0.15 || ball.y < -0.5) ball.done = true;
    }
  }
  // ——— the pins: free movement
  for (const p of pins) {
    if (p.state === 'gone' || p.state === 'pit') {
      if (p.state === 'pit') { p.y -= dt * 2; p.x += p.vx * dt; p.z += p.vz * dt; p.vx *= 0.97; p.vz *= 0.97; p.tilt += p.tiltVel * dt; }
      continue;
    }
    if (p.state === 'up') { p.wobble *= Math.exp(-4 * dt); continue; }
    p.x += p.vx * dt; p.z += p.vz * dt;
    if (p.y > 0 || p.vy > 0) {
      p.vy -= 9.8 * dt;
      p.y += p.vy * dt;
      p.tilt += p.tiltVel * dt;
      if (p.y <= 0) {
        p.y = 0;
        if (p.vy < -1.2) { p.vy = -p.vy * 0.3; p.tiltVel *= 0.6; roll.events.push({ type: 'pin-floor', speed: -p.vy, at: [p.x, p.z] }); } else p.vy = 0;
        if (p.vy === 0) { p.tilt = Math.PI / 2; p.tiltVel = 0; p.state = 'down'; }
      }
    } else if (p.state === 'fall') {
      p.tilt += p.tiltVel * dt;
      p.tiltVel += 9 * Math.sin(Math.max(0.1, p.tilt)) * dt;
      if (p.tilt >= Math.PI / 2) { roll.events.push({ type: 'pin-floor', speed: Math.min(3, 0.6 + p.tiltVel * 0.35), at: [p.x, p.z] }); p.tilt = Math.PI / 2; p.tiltVel = 0; p.state = 'down'; }
    }
    // Sliding friction.
    const sp = Math.hypot(p.vx, p.vz);
    if (sp > 0) {
      const f = Math.min(sp, (p.y > 0 ? 0.3 : 2.6) * dt);
      p.vx -= (p.vx / sp) * f; p.vz -= (p.vz / sp) * f;
    }
    // Side boards and the back wall.
    const side = LANE.half + LANE.gutter + 0.16;
    if (Math.abs(p.x) > side) { if (Math.abs(p.vx) > 0.4) roll.events.push({ type: 'wall', speed: Math.abs(p.vx), at: [p.x, p.z] }); p.x = Math.sign(p.x) * side; p.vx *= -0.35; }
    if (p.z < LANE.backWall + 0.2) { if (Math.abs(p.vz) > 0.4) roll.events.push({ type: 'wall', speed: Math.abs(p.vz), at: [p.x, p.z] }); p.z = LANE.backWall + 0.2; p.vz *= -0.2; }
    if (p.z < LANE.deckEnd && p.state !== 'pit') {
      p.state = 'pit';
      p.vy = 0; p.vx *= 0.5; p.vz = Math.min(p.vz, -0.4);
      p.tiltVel = (Math.random() - 0.5) * 6;
      roll.events.push({ type: 'pit', at: [p.x, p.z], what: 'pin' });
    }
  }
  // ——— collisions
  const live = pins.filter((p) => p.state === 'up' || p.state === 'fall' || p.state === 'down');
  const bm = BALL.mass;
  if (!ball.gutter && !ball.pit && !ball.done) {
    for (const p of live) {
      if (p.y > 0.3) continue;
      const wasUp = p.state === 'up';
      const mover = { x: p.x, z: p.z, vx: p.vx, vz: p.vz };
      const r = wasUp ? PIN.r : PIN.rDown;
      const hit = bump(roll, ball, mover, BALL.r, r, bm, PIN.mass, 0.55);
      if (hit > 0.02 || (mover.x !== p.x || mover.z !== p.z)) {
        p.x = mover.x; p.z = mover.z; p.vx = mover.vx; p.vz = mover.vz;
      }
      if (hit > 0.05) {
        roll.hits++;
        roll.events.push({ type: 'ball-pin', speed: hit, at: [p.x, p.z] });
        if (wasUp) topple(p, p.vx, p.vz, Math.hypot(p.vx, p.vz));
      }
    }
  }
  for (let i = 0; i < live.length; i++) {
    const a = live[i];
    for (let j = i + 1; j < live.length; j++) {
      const b = live[j];
      if (a.state === 'up' && b.state === 'up') continue;
      if (Math.abs(a.y - b.y) > 0.3) continue;
      const aUp = a.state === 'up', bUp = b.state === 'up';
      const ra = aUp ? PIN.r : PIN.rDown, rb = bUp ? PIN.r : PIN.rDown;
      const dx = b.x - a.x, dz = b.z - a.z;
      if (dx * dx + dz * dz > (ra + rb) ** 2) continue;
      // A standing pin only goes over for a firm enough knock.
      const nrm = Math.hypot(dx, dz) || 1;
      const rel = ((a.vx - b.vx) * dx + (a.vz - b.vz) * dz) / nrm;
      if (rel <= 0) continue;
      if ((aUp || bUp) && rel < 0.45) {
        // Not enough: separate them, a small wobble.
        const mover = aUp ? a : b;
        mover.wobble = Math.max(mover.wobble, 0.04 + rel * 0.1);
        continue;
      }
      const hit = bump(roll, a, b, ra, rb, PIN.mass, PIN.mass, 0.78);
      if (hit > 0) {
        if (aUp) topple(a, a.vx || (a.x - b.x), a.vz || (a.z - b.z), Math.hypot(a.vx, a.vz));
        if (bUp) topple(b, b.vx || (b.x - a.x), b.vz || (b.z - a.z), Math.hypot(b.vx, b.vz));
        if (hit > 0.2) roll.events.push({ type: 'pin', speed: hit, at: [(a.x + b.x) / 2, (a.z + b.z) / 2] });
      }
    }
  }
  // ——— is everything still?
  if (ball.done || roll.time > 14) {
    const moving = pins.some((p) => (p.state === 'fall') || ((p.state === 'down') && (Math.hypot(p.vx, p.vz) > 0.03 || p.y > 0)) || (p.state === 'pit' && p.y > -0.4));
    if (!moving || roll.time > 14) roll.settled = true;
  }
}

/** Where a throw's path crosses the head pin's line: its x. */
export function arrivalX(t) {
  const pts = trajectory(t, 0.25);
  // Walk to the point where it passes the head pin's line (or the last it reaches).
  for (let i = 1; i < pts.length; i++) if (pts[i][1] <= HEAD_Z) return pts[i][0];
  return pts.at(-1)[0] + (pts.length > 1 ? 99 * Math.sign(pts.at(-1)[0]) : 0);
}

/** The angle that sends a ball from `x` with `hook` and `speed` to cross the head pin's line at `target`. */
export function aimAngle(x, target, hook, speed) {
  let lo = THROW_LIMITS.angle[0] * 1.6, hi = THROW_LIMITS.angle[1] * 1.6;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    // A larger angle sends the ball to the right (+x).
    if (arrivalX({ x, angle: mid, speed, hook }) < target) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}
