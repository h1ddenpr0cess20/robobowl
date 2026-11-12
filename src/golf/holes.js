/**
 * The nine holes of the Glow Golf course, in metres. Every hole is drawn in its own coordinates: the tee at (0, 0) and the cup
 * away down −z. A hole is its fairways (polygons: their edges are the walls), what stands on them (blocks, round bumpers,
 * windmills that turn), what the ball must not enter (pools), the wormholes that carry it, and the `path` a good ball takes from
 * tee to cup, which the robots and the "distance to go" are measured along.
 */
import { edgesOf, inPolygon, nearestOnSegment } from './physics.js';

/**
 * A corridor of the given width along a polyline: the polygon of its two sides, the corners mitred. (Closed at both ends.)
 */
export function corridor(points, width) {
  const h = width / 2, n = points.length;
  const dirs = [];
  for (let i = 0; i < n - 1; i++) {
    const dx = points[i + 1][0] - points[i][0], dz = points[i + 1][1] - points[i][1], l = Math.hypot(dx, dz);
    dirs.push([dx / l, dz / l]);
  }
  const left = [], right = [];
  for (let i = 0; i < n; i++) {
    const a = dirs[Math.max(0, i - 1)], b = dirs[Math.min(n - 2, i)];
    // The left-hand normals of the two segments meeting here, and the mitre between them.
    const na = [-a[1], a[0]], nb = [-b[1], b[0]];
    let mx = na[0] + nb[0], mz = na[1] + nb[1];
    const ml = Math.hypot(mx, mz);
    mx /= ml; mz /= ml;
    const k = h / Math.max(0.3, mx * na[0] + mz * na[1]);
    left.push([points[i][0] + mx * k, points[i][1] + mz * k]);
    right.push([points[i][0] - mx * k, points[i][1] - mz * k]);
  }
  return [...left, ...right.reverse()];
}

/** An axis-aligned rectangle from corner (x0, z0) to (x1, z1) as a polygon. */
export const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

const mill = (x, z, { arms = 3, length = 0.9, omega = 1.2, phase = 0 } = {}) => ({ x, z, arms, length, omega, phase });

/**
 * The course. `accent` is the hole's neon colour; `pattern` is what is painted on its glowing felt.
 */
export const HOLES = [
  {
    name: 'Neon Runway', par: 2, accent: '#39d0ff', pattern: 'stripes',
    fairways: [corridor([[0, 0.7], [0, -8.4]], 1.1)],
    cup: [0, -7.8],
    path: [[0, 0], [0, -7.8]],
  },
  {
    name: 'Dogleg Left', par: 3, accent: '#ff3fa4', pattern: 'stars',
    fairways: [corridor([[0, 0.7], [0, -5], [-6.1, -5]], 1.2)],
    cup: [-5.5, -5],
    path: [[0, 0], [0, -5], [-5.5, -5]],
  },
  {
    name: 'Bumper Bay', par: 3, accent: '#a46bff', pattern: 'bubbles',
    fairways: [rect(-2.2, 0.7, 2.2, -9.3)],
    bumpers: [{ x: 0.1, z: -3.3, r: 0.32 }, { x: -1.25, z: -5.0, r: 0.3 }, { x: 1.15, z: -5.4, r: 0.3 }, { x: -0.1, z: -7.2, r: 0.32 }],
    cup: [0, -8.5],
    path: [[0, 0], [0, -8.5]],
  },
  {
    name: 'Cosmic Windmill', par: 3, accent: '#4dff88', pattern: 'rings',
    fairways: [[[-0.55, 0.7], [0.55, 0.7], [0.55, -2.4], [1.55, -2.4], [1.55, -6.2], [0.55, -6.2], [0.55, -10.4], [-0.55, -10.4], [-0.55, -6.2], [-1.55, -6.2], [-1.55, -2.4], [-0.55, -2.4]]],
    windmills: [mill(0, -4.3, { arms: 3, length: 0.92, omega: 1.15 })],
    cup: [0, -9.7],
    path: [[0, 0], [0, -4.3], [0, -9.7]],
  },
  {
    name: 'Zig Zag', par: 4, accent: '#ffb02e', pattern: 'zigzag',
    fairways: [corridor([[0, 0.7], [0, -3.2], [-2.9, -3.2], [-2.9, -5.9], [0.3, -5.9]], 1.1)],
    cup: [-0.1, -5.9],
    path: [[0, 0], [0, -3.2], [-2.9, -3.2], [-2.9, -5.9], [-0.1, -5.9]],
  },
  {
    name: 'Slime Moat', par: 3, accent: '#c8ff2e', pattern: 'waves',
    fairways: [rect(-1.3, 0.7, 1.3, -9.7)],
    pools: [rect(-1.3, -4.4, -0.3, -5.7), rect(0.3, -4.4, 1.3, -5.7)],
    cup: [0, -8.9],
    path: [[0, 0], [0, -4.0], [0, -6.1], [0, -8.9]],
  },
  {
    name: 'Wormhole', par: 3, accent: '#ff4040', pattern: 'rings',
    fairways: [rect(-1.5, 0.7, 1.5, -4.4), rect(-1.5, -6.6, 1.5, -11.2)],
    bumpers: [{ x: -0.8, z: -1.9, r: 0.25 }, { x: 0.8, z: -2.6, r: 0.25 }, { x: -0.7, z: -9.0, r: 0.25 }, { x: 0.75, z: -8.2, r: 0.25 }],
    portals: [{ a: [0, -3.8], b: [-0.9, -7.1], r: 0.2, exit: [0.3, -0.954], speed: 2.5 }],
    cup: [0, -10.4],
    path: [[0, 0], [0, -3.8], [-0.9, -7.1], [0, -10.4]],
  },
  {
    name: 'Pinball Pit', par: 4, accent: '#ffd264', pattern: 'dots',
    fairways: [[[-1.1, 0.7], [1.1, 0.7], [2.6, -0.6], [2.6, -7.6], [1.3, -9.2], [-1.3, -9.2], [-2.6, -7.6], [-2.6, -0.6]]],
    bumpers: [{ x: -1.4, z: -2.5, r: 0.28 }, { x: 1.4, z: -2.3, r: 0.28 }, { x: 0, z: -3.5, r: 0.28 }, { x: -1.7, z: -5.3, r: 0.26 }, { x: 1.7, z: -5.4, r: 0.26 }, { x: -0.5, z: -7.0, r: 0.26 }, { x: 0.9, z: -7.4, r: 0.26 }],
    windmills: [mill(0, -5.2, { arms: 2, length: 0.65, omega: -1.7, phase: 0.6 })],
    cup: [0, -8.4],
    path: [[0, 0], [0, -8.4]],
  },
  {
    name: 'Robot Finale', par: 5, accent: '#2de2ff', pattern: 'grid',
    fairways: [[[-0.8, 0.7], [0.8, 0.7], [0.8, -2.9], [1.75, -2.9], [1.75, -5.3], [0.8, -5.3], [0.8, -14.6], [-0.8, -14.6], [-0.8, -5.3], [-1.75, -5.3], [-1.75, -2.9], [-0.8, -2.9]]],
    windmills: [mill(0, -4.1, { arms: 3, length: 0.95, omega: 1.3, phase: 1.0 })],
    pools: [rect(-0.8, -8.6, -0.28, -9.9), rect(0.28, -8.6, 0.8, -9.9)],
    bumpers: [{ x: -0.42, z: -12.4, r: 0.18 }, { x: 0.42, z: -12.4, r: 0.18 }],
    cup: [0, -13.8],
    path: [[0, 0], [0, -4.1], [0, -9.2], [0, -13.8]],
  },
];

export const TOTAL_PAR = HOLES.reduce((s, h) => s + h.par, 0);

/** Where the ball starts: the tee. */
export const TEE = Object.freeze([0, 0]);

/** The hole's fairways' box: { x0, z0, x1, z1 }. */
export function boundsOf(hole) {
  const b = { x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity };
  for (const f of hole.fairways) for (const [x, z] of f) {
    b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.z0 = Math.min(b.z0, z); b.z1 = Math.max(b.z1, z);
  }
  return b;
}

/** Whether (x, z) is on a fairway of the hole. */
export const onCourse = (hole, x, z) => hole.fairways.some((f) => inPolygon(x, z, f));

/** The distance (metres) a ball at (x, z) has still to go to the cup, along the hole's path (and how far it is off it, added on). */
export function toGo(hole, x, z) {
  const path = [...hole.path];
  let best = Infinity, remaining = 0;
  let toEnd = 0;
  const tails = new Array(path.length).fill(0);
  for (let i = path.length - 2; i >= 0; i--) {
    toEnd += Math.hypot(path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1]);
    tails[i] = toEnd;
  }
  for (let i = 0; i < path.length - 1; i++) {
    const [ax, az] = path[i], [bx, bz] = path[i + 1];
    const [cx, cz] = nearestOnSegment(x, z, ax, az, bx, bz);
    const off = Math.hypot(x - cx, z - cz);
    const left = Math.hypot(bx - cx, bz - cz) + tails[i + 1];
    if (off < best) { best = off; remaining = left; }
  }
  return remaining + best;
}

/** Where the waiting players stand: to the left of the tee, outside the fairway. */
export function benchOf(hole) {
  let x = Infinity;
  for (const f of hole.fairways) for (const [px, pz] of f) if (pz > -1.5) x = Math.min(x, px);
  return [x - 1.5, 0.4];
}

export { edgesOf };
