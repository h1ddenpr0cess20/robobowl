/**
 * Mini-golf physics, top-down, in metres. A hole is a flat course: its fairway polygons, the walls round them and round
 * anything standing on them, round bumpers, windmill arms that turn, pools the ball must not enter, and wormholes that
 * carry it from one place to another. The ball is a disc that rolls and slows, bounces off what it hits and drops into the
 * cup if it is slow enough when it gets there.
 *
 * Everything here is pure (no scene, no clock): `createSim(hole)` is the world, and `sim.advance(ball, dt)` steps a ball in
 * it. The game steps the ball it is showing; the robots work out their shots by playing the same putt ahead of time.
 */

export const BALL_R = 0.025;
/** How thick a rail is: the ball is held half of this (and its own radius) off the rail's centre line. */
export const RAIL = 0.06;
export const CUP_R = 0.055;

export const PHYS = Object.freeze({
  /** A constant slowing from the carpet, m/s². */
  friction: 1.05,
  /** And a little that grows with speed, per second. */
  drag: 0.22,
  /** How much speed a ball keeps off a rail, off a bumper (a bumper kicks back). */
  wall: 0.74,
  bumper: 0.96,
  /** The speed of a putt at full power. */
  vmax: 5.6,
  /** Below this a ball has stopped. */
  stop: 0.035,
  /** A ball over the cup this slow (or slower) goes in; faster it skips across. */
  capture: 1.5,
  step: 1 / 240,
});

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** The point of segment a→b nearest (px, pz). */
export function nearestOnSegment(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, len2 = dx * dx + dz * dz;
  const t = len2 > 0 ? clamp(((px - ax) * dx + (pz - az) * dz) / len2, 0, 1) : 0;
  return [ax + dx * t, az + dz * t];
}

/** Whether (x, z) is inside the polygon (even-odd). */
export function inPolygon(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** A polygon's edges as segments `[ax, az, bx, bz]`. */
export function edgesOf(poly) {
  return poly.map((p, i) => { const q = poly[(i + 1) % poly.length]; return [p[0], p[1], q[0], q[1]]; });
}

/** The arms of a windmill at `time`: each `{ seg: [ax, az, bx, bz], cx, cz, omega }`. */
export function armsOf(mill, time) {
  const arms = [];
  const turn = mill.phase + mill.omega * time;
  for (let i = 0; i < mill.arms; i++) {
    const a = turn + (i * Math.PI * 2) / mill.arms;
    arms.push({ seg: [mill.x, mill.z, mill.x + Math.cos(a) * mill.length, mill.z + Math.sin(a) * mill.length], cx: mill.x, cz: mill.z, omega: mill.omega });
  }
  return arms;
}

/** A new ball at `at`, at rest. */
export function newBall(at) {
  return { x: at[0], z: at[1], vx: 0, vz: 0, state: 'rest', lastX: at[0], lastZ: at[1], still: 0, portalCooldown: 0, strokes: 0 };
}

export const speedOf = (b) => Math.hypot(b.vx, b.vz);

/**
 * The world for one hole. `onEvent({ type, speed, at })` hears the ball's collisions: 'wall', 'bumper', 'blade', 'portal',
 * 'water', 'cup' (holed), 'lip' (over the cup too fast), 'rest'.
 */
export function createSim(hole, { onEvent = null } = {}) {
  const walls = [...hole.fairways.flatMap(edgesOf), ...(hole.blocks ?? []).flatMap(edgesOf)];
  const bumpers = hole.bumpers ?? [];
  const mills = hole.windmills ?? [];
  const pools = hole.pools ?? [];
  const portals = hole.portals ?? [];
  const sim = { hole, time: 0, walls, onEvent };
  const say = (type, speed, b) => sim.onEvent?.({ type, speed, at: [b.x, b.z] });

  /** Pushes the ball out of a thing it is overlapping; `v` is the thing's own velocity there. Returns how hard it was hit (0 if not). */
  function bounce(b, cx, cz, radius, rest, vx = 0, vz = 0) {
    let dx = b.x - cx, dz = b.z - cz, d = Math.hypot(dx, dz);
    if (d >= radius) return 0;
    if (d < 1e-9) { dx = 0; dz = 1; d = 1; }
    const nx = dx / d, nz = dz / d;
    b.x = cx + nx * radius;
    b.z = cz + nz * radius;
    const rvx = b.vx - vx, rvz = b.vz - vz, vn = rvx * nx + rvz * nz;
    if (vn >= 0) return 0;
    const k = (1 + rest) * vn;
    b.vx -= k * nx;
    b.vz -= k * nz;
    return -vn;
  }

  function collide(b) {
    let hardest = 0, kind = null;
    const r = BALL_R + RAIL / 2;
    for (const [ax, az, bx, bz] of walls) {
      // (A quick reject: the segment's box, grown by the radius.)
      if (b.x < Math.min(ax, bx) - r || b.x > Math.max(ax, bx) + r || b.z < Math.min(az, bz) - r || b.z > Math.max(az, bz) + r) continue;
      const [cx, cz] = nearestOnSegment(b.x, b.z, ax, az, bx, bz);
      const hit = bounce(b, cx, cz, r, PHYS.wall);
      if (hit > hardest) { hardest = hit; kind = 'wall'; }
    }
    for (const bp of bumpers) {
      const hit = bounce(b, bp.x, bp.z, bp.r + BALL_R, bp.rest ?? PHYS.bumper);
      if (hit > hardest) { hardest = hit; kind = 'bumper'; }
    }
    for (const mill of mills) {
      for (const arm of armsOf(mill, sim.time)) {
        const [ax, az, bx, bz] = arm.seg;
        const [cx, cz] = nearestOnSegment(b.x, b.z, ax, az, bx, bz);
        // The arm's speed where it touches: ω × r about the hub.
        const rx = cx - arm.cx, rz = cz - arm.cz;
        const hit = bounce(b, cx, cz, r, PHYS.wall, -arm.omega * rz, arm.omega * rx);
        if (hit > hardest) { hardest = hit; kind = 'blade'; }
      }
    }
    if (kind && hardest > 0.05) say(kind, hardest, b);
  }

  /** Advances the world's clock (the windmills turn) with no ball in it. */
  sim.tick = (dt) => { sim.time += dt; };

  /** Steps `b` by `dt` (a fraction of a physics step at most `PHYS.step`); the world's clock goes on with it. */
  function stepOnce(b, dt) {
    sim.time += dt;
    if (b.state !== 'rolling') return;
    b.portalCooldown = Math.max(0, b.portalCooldown - dt);
    let v = speedOf(b);
    // Slowing: a constant rub and a little drag.
    const slow = Math.max(0, v - (PHYS.friction + PHYS.drag * v) * dt);
    if (v > 0) { const k = slow / v; b.vx *= k; b.vz *= k; v = slow; }
    b.x += b.vx * dt;
    b.z += b.vz * dt;
    collide(b);

    // Wormholes.
    for (const p of portals) {
      if (b.portalCooldown > 0) break;
      if (Math.hypot(b.x - p.a[0], b.z - p.a[1]) < p.r) {
        const speed = p.speed ?? Math.max(speedOf(b), 1.2);
        const [ex, ez] = p.exit;
        b.x = p.b[0] + ex * 0.18; b.z = p.b[1] + ez * 0.18;
        b.vx = ex * speed; b.vz = ez * speed;
        b.portalCooldown = 0.5;
        say('portal', speed, b);
        return;
      }
    }
    // Pools.
    for (const pool of pools) {
      if (inPolygon(b.x, b.z, pool)) {
        b.state = 'water'; b.vx = b.vz = 0;
        say('water', v, b);
        return;
      }
    }
    // The cup: slow enough over it and the ball drops; a little pull toward its middle helps it in.
    const [cx, cz] = hole.cup;
    const dc = Math.hypot(b.x - cx, b.z - cz);
    if (dc < CUP_R) {
      const sp = speedOf(b);
      if (sp < PHYS.capture) {
        b.state = 'holed'; b.x = cx; b.z = cz; b.vx = b.vz = 0;
        say('cup', sp, b);
        return;
      }
      if (!b.skipped) { b.skipped = true; say('lip', sp, b); }
    } else if (dc > CUP_R * 1.5) b.skipped = false;
    if (dc < CUP_R * 2 && speedOf(b) < 1.0) {
      const pull = 0.9 * dt;
      b.vx += ((cx - b.x) / (dc || 1)) * pull * 6; b.vz += ((cz - b.z) / (dc || 1)) * pull * 6;
    }
    // Stopped?
    if (speedOf(b) < PHYS.stop) {
      b.still += dt;
      if (b.still > 0.12) { b.vx = b.vz = 0; b.state = 'rest'; say('rest', 0, b); }
    } else b.still = 0;
    // (Never out of the course: if a ball ever finds itself outside every fairway it goes back to where it was struck from.)
    if (!hole.fairways.some((f) => inPolygon(b.x, b.z, f))) {
      b.x = b.lastX; b.z = b.lastZ; b.vx = b.vz = 0; b.state = 'rest';
    }
  }

  /** Steps the ball by `dt` seconds in physics steps. */
  sim.advance = (b, dt) => {
    let left = dt;
    while (left > 1e-9) {
      const s = Math.min(PHYS.step, left);
      stepOnce(b, s);
      left -= s;
    }
  };

  /** Strikes the ball: `angle` is the way it goes (radians, 0 along +x, π/2 along +z) and `power` 0..1. */
  sim.putt = (b, angle, power) => {
    const speed = PHYS.vmax * clamp(power, 0, 1);
    b.lastX = b.x; b.lastZ = b.z;
    b.vx = Math.cos(angle) * speed; b.vz = Math.sin(angle) * speed;
    b.state = 'rolling'; b.still = 0; b.skipped = false; b.strokes++;
  };

  /** Puts a ball that went in the water back where it was struck from. */
  sim.drop = (b) => {
    b.x = b.lastX; b.z = b.lastZ; b.vx = b.vz = 0; b.state = 'rest';
  };

  /** The first thing a straight line from (x, z) along `angle` meets, up to `reach` metres: `{ x, z, d, nx, nz }` or null. Used for the aiming guide. */
  sim.ray = (x, z, angle, reach = 30) => {
    const dx = Math.cos(angle), dz = Math.sin(angle), r = BALL_R + RAIL / 2;
    // Marching the ball's centre in small steps (as it would roll) is the same as the physics, and handles everything alike.
    const probe = newBall([x, z]);
    probe.state = 'rolling';
    for (let d = 0; d < reach; d += 0.01) {
      probe.x = x + dx * d; probe.z = z + dz * d;
      for (const [ax, az, bx, bz] of walls) {
        const [cx, cz] = nearestOnSegment(probe.x, probe.z, ax, az, bx, bz);
        const dist = Math.hypot(probe.x - cx, probe.z - cz);
        if (dist < r) {
          const nx = (probe.x - cx) / (dist || 1), nz = (probe.z - cz) / (dist || 1);
          return { x: probe.x, z: probe.z, d, nx, nz };
        }
      }
      for (const bp of bumpers) {
        const dist = Math.hypot(probe.x - bp.x, probe.z - bp.z);
        if (dist < bp.r + BALL_R) return { x: probe.x, z: probe.z, d, nx: (probe.x - bp.x) / dist, nz: (probe.z - bp.z) / dist };
      }
    }
    return null;
  };
  return sim;
}

/**
 * Plays a putt out ahead of time on a copy of the world at the same moment: returns where the ball ends up (`state`:
 * 'holed', 'water' or 'rest'), how many seconds it rolled and how many times it hit things.
 */
export function playOut(sim, from, angle, power, { maxTime = 14 } = {}) {
  const ghost = createSim(sim.hole);
  ghost.time = sim.time;
  const ball = newBall(from);
  let hits = 0;
  ghost.onEvent = (e) => { if (e.type === 'wall' || e.type === 'bumper' || e.type === 'blade') hits++; };
  ghost.putt(ball, angle, power);
  ball.strokes = 0;
  let t = 0;
  while (ball.state === 'rolling' && t < maxTime) { ghost.advance(ball, 1 / 120); t += 1 / 120; }
  if (ball.state === 'rolling') ball.state = 'rest';
  return { x: ball.x, z: ball.z, state: ball.state, time: t, hits };
}
