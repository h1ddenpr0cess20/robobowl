/**
 * The Glow Golf course in the dark: nine holes laid out in three rows, each a patch of black-light felt with neon painted on it,
 * rails that glow, bumpers, windmills, slime pools and wormholes, a flag in every cup and a numbered tee. Nothing here knows the
 * rules: it draws what golf/holes.js describes and moves what the game tells it to.
 */
import { FLOORS, tiled } from 'madness-engine/textures/painters';
import { armsOf, BALL_R, CUP_R, RAIL } from './physics.js';
import { HOLES, boundsOf } from './holes.js';

/** The holes sit three to a row, in the carpeted hall of the same building as the alley. */
export const PITCH_X = 11;
export const PITCH_Z = 17;
export const holeOrigin = (i) => [((i % 3) - 1) * PITCH_X, -Math.floor(i / 3) * PITCH_Z];
/** The hall: half its width, and where its front and back walls are (the alley's own walls and ceiling, the same colours and stuff). */
export const HALL = { half: 17, front: 12, back: -52, height: 6.5 };

const RAIL_H = 0.075;
const FELT_H = 0.03;

const color = (GFX, c) => new GFX.Color(c);

/** Brightens or darkens a #rrggbb by `f`. */
export function shade(hex, f) {
  const v = hex.slice(1);
  return `#${[0, 2, 4].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(v.slice(i, i + 2), 16) * f))).toString(16).padStart(2, '0')).join('')}`;
}

// ———————————————————————————————————————— what is painted on the felt

const rnd = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

/** One painter per pattern: neon on black, 512 px to 4 m. */
const PAINTERS = {
  stripes(g, S, accent, r) {
    for (let x = 0; x < S; x += 64) { g.fillStyle = x % 128 ? accent : shade(accent, 0.4); g.fillRect(x, 0, 10, S); }
  },
  stars(g, S, accent, r) {
    for (let i = 0; i < 14; i++) {
      const x = r() * S, y = r() * S, R = 14 + r() * 22;
      g.beginPath();
      for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2 - Math.PI / 2, rad = k % 2 ? R * 0.42 : R; g.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad); }
      g.closePath(); g.fillStyle = i % 3 ? accent : '#ffffff'; g.fill();
    }
  },
  bubbles(g, S, accent, r) {
    g.lineWidth = 6;
    for (let i = 0; i < 18; i++) { g.strokeStyle = i % 2 ? accent : shade(accent, 0.55); g.beginPath(); g.arc(r() * S, r() * S, 12 + r() * 40, 0, Math.PI * 2); g.stroke(); }
  },
  rings(g, S, accent, r) {
    g.lineWidth = 7;
    for (let i = 0; i < 4; i++) for (let k = 1; k < 5; k++) { g.strokeStyle = k % 2 ? accent : shade(accent, 0.5); g.beginPath(); g.arc(r() * S, r() * S, k * 14, 0, Math.PI * 2); g.stroke(); }
  },
  zigzag(g, S, accent, r) {
    g.lineWidth = 9; g.lineJoin = 'miter';
    for (let row = 0; row < 4; row++) { g.strokeStyle = row % 2 ? accent : shade(accent, 0.55); g.beginPath(); for (let x = 0; x <= S; x += 32) g.lineTo(x, row * 128 + 32 + (x / 32 % 2 ? 46 : 0)); g.stroke(); }
  },
  waves(g, S, accent, r) {
    g.lineWidth = 8;
    for (let row = 0; row < 6; row++) { g.strokeStyle = row % 2 ? accent : shade(accent, 0.5); g.beginPath(); for (let x = 0; x <= S; x += 8) g.lineTo(x, row * 86 + 20 + Math.sin(x / 26 + row) * 14); g.stroke(); }
  },
  dots(g, S, accent, r) {
    for (let i = 0; i < 60; i++) { g.fillStyle = i % 4 ? accent : '#ffffff'; g.beginPath(); g.arc(r() * S, r() * S, 4 + r() * 9, 0, Math.PI * 2); g.fill(); }
  },
  grid(g, S, accent, r) {
    g.lineWidth = 4; g.strokeStyle = accent;
    for (let k = 0; k <= S; k += 64) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, S); g.moveTo(0, k); g.lineTo(S, k); g.stroke(); }
  },
};

/** The felt's texture for a hole: its pattern in its accent over a deep midnight, tiling every 4 m. */
export function feltTexture(GFX, pattern, accent, seed = 1) {
  const S = 512, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = shade(accent, 0.1);
  g.fillRect(0, 0, S, S);
  g.shadowColor = accent; g.shadowBlur = 10;
  g.globalAlpha = 0.9;
  (PAINTERS[pattern] ?? PAINTERS.dots)(g, S, accent, rnd(seed * 977 + 13));
  const t = new GFX.CanvasTexture(c);
  t.wrapS = t.wrapT = GFX.RepeatWrapping;
  t.colorSpace = GFX.SRGBColorSpace;
  t.repeat.set(0.25, 0.25);
  return t;
}

/** A neon sign, made as the alley's own are: pink letters with a glow on a dark plate, in a cyan frame. */
export function signTexture(GFX, text, { w = 512, h = 128, size = 90, color = '#ff6cc0', glow = '#ff2d95', border = '#2de2ff', bg = ['#120a24', '#07040f'] } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, bg[0]); grad.addColorStop(1, bg[1]);
  g.fillStyle = grad; g.fillRect(0, 0, w, h);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `900 ${size}px "Arial Black", Impact, system-ui, sans-serif`;
  for (const [blur, fill] of [[size * 0.28, color], [size * 0.12, color], [3, '#ffffff']]) {
    g.shadowColor = glow; g.shadowBlur = blur; g.fillStyle = fill;
    g.fillText(text, w / 2, h * 0.54);
  }
  g.shadowBlur = 0;
  g.strokeStyle = border; g.lineWidth = Math.max(3, h * 0.025); g.shadowColor = border; g.shadowBlur = h * 0.06;
  g.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h - h * 0.12);
  const t = new GFX.CanvasTexture(c);
  t.colorSpace = GFX.SRGBColorSpace;
  return t;
}

/** A soft round glow, white in the middle and clear at the edge, for a sprite to be tinted. */
function glowTexture(GFX) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(0.25, 'rgba(255,255,255,0.55)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  const t = new GFX.CanvasTexture(c);
  t.colorSpace = GFX.SRGBColorSpace;
  return t;
}

// ———————————————————————————————————————— geometry

/** A polygon as a flat slab `height` thick standing on y = 0, its texture running in metres. */
function slabGeometry(GFX, poly, height) {
  const shape = new GFX.Shape();
  poly.forEach(([x, z], i) => (i ? shape.lineTo(x, -z) : shape.moveTo(x, -z)));
  const g = new GFX.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  return g;
}

/** Rails: one geometry for every wall, each a long box along its segment, a little longer than it is so the corners close. */
export function railsGeometry(GFX, segments, { height = RAIL_H, thick = RAIL } = {}) {
  const pos = [], nor = [], idx = [];
  const h = thick / 2;
  for (const [ax, az, bx, bz] of segments) {
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
    if (len < 1e-6) continue;
    const ux = dx / len, uz = dz / len, nx = -uz, nz = ux;
    const ex = ux * h, ez = uz * h;
    // Eight corners: the segment's two ends (extended), left and right, bottom and top.
    const c = (px, pz, s, y) => [px + nx * h * s, y, pz + nz * h * s];
    const P = [
      c(ax - ex, az - ez, 1, 0), c(bx + ex, bz + ez, 1, 0), c(bx + ex, bz + ez, -1, 0), c(ax - ex, az - ez, -1, 0),
      c(ax - ex, az - ez, 1, height), c(bx + ex, bz + ez, 1, height), c(bx + ex, bz + ez, -1, height), c(ax - ex, az - ez, -1, height),
    ];
    const face = (a, b, cc, d, n) => {
      const k = pos.length / 3;
      for (const i of [a, b, cc, d]) { pos.push(...P[i]); nor.push(...n); }
      idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
    };
    face(4, 5, 1, 0, [nx, 0, nz]);        // the left side
    face(7, 3, 2, 6, [-nx, 0, -nz]);      // the right side
    face(7, 6, 5, 4, [0, 1, 0]);          // the top
    face(5, 6, 2, 1, [ux, 0, uz]);        // the far end
    face(4, 0, 3, 7, [-ux, 0, -uz]);      // the near end
  }
  const g = new GFX.BufferGeometry();
  g.setAttribute('position', new GFX.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new GFX.BufferAttribute(new Float32Array(nor), 3));
  g.setIndex(idx);
  return g;
}

const neon = (GFX, c, intensity = 1.4, extra = {}) => new GFX.MeshStandardMaterial({ color: color(GFX, shade(c, 0.35)), emissive: color(GFX, c), emissiveIntensity: intensity, roughness: 0.4, metalness: 0.1, ...extra });

// ———————————————————————————————————————— the course

export function createCourse(GFX, scene) {
  const group = new GFX.Group();
  group.name = 'glow course';
  scene.add(group);
  const glowMap = glowTexture(GFX);
  const glowSprite = (c, size, opacity = 0.9) => {
    const s = new GFX.Sprite(new GFX.SpriteMaterial({ map: glowMap, color: color(GFX, c), transparent: true, blending: GFX.AdditiveBlending, depthWrite: false, opacity }));
    s.scale.set(size, size, size);
    return s;
  };

  // ——— the building: the alley's carpet, its dark walls and ceiling, and its sign.
  const carpet = FLOORS.carpet(GFX);
  const floorMat = new GFX.MeshStandardMaterial({ color: '#4a3a7a', roughness: 0.9, map: tiled(GFX, carpet.map, 1, 1), bumpMap: tiled(GFX, carpet.bump, 1, 1), bumpScale: 0.2 });
  const depth = HALL.front - HALL.back, width = HALL.half * 2 + 0.6;
  const floorGeo = new GFX.PlaneGeometry(width, depth);
  const uv = floorGeo.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * width * 0.5, uv.getY(i) * depth * 0.5);
  const floor = new GFX.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, -0.01, (HALL.front + HALL.back) / 2);
  floor.receiveShadow = true;
  const wallMat = new GFX.MeshStandardMaterial({ color: '#0a0812', roughness: 0.7, metalness: 0.2 });
  const dark = new GFX.MeshStandardMaterial({ color: '#07060d', roughness: 0.9, metalness: 0.1 });
  const back = new GFX.Mesh(new GFX.BoxGeometry(width, HALL.height, 0.3), wallMat);
  back.position.set(0, HALL.height / 2, HALL.back - 0.15);
  const front = new GFX.Mesh(new GFX.BoxGeometry(width, HALL.height, 0.3), wallMat);
  front.position.set(0, HALL.height / 2, HALL.front + 0.15);
  group.add(floor, back, front);
  for (const side of [-1, 1]) {
    const w = new GFX.Mesh(new GFX.BoxGeometry(0.3, HALL.height, depth), wallMat);
    w.position.set(side * (HALL.half + 0.3), HALL.height / 2, (HALL.front + HALL.back) / 2);
    group.add(w);
  }
  const ceiling = new GFX.Mesh(new GFX.BoxGeometry(width, 0.3, depth), dark);
  ceiling.position.set(0, HALL.height + 0.1, (HALL.front + HALL.back) / 2);
  group.add(ceiling);
  const board = new GFX.Mesh(new GFX.PlaneGeometry(7, 1.5), new GFX.MeshBasicMaterial({ map: signTexture(GFX, 'ROBOBOWL', { w: 1024, h: 220, size: 150 }), toneMapped: false }));
  board.position.set(0, 4.6, HALL.back + 0.02);
  const board2 = new GFX.Mesh(new GFX.PlaneGeometry(5.6, 1.1), new GFX.MeshBasicMaterial({ map: signTexture(GFX, 'GLOW GOLF', { w: 1024, h: 200, size: 130, color: '#8dff9a', glow: '#16e08c' }), toneMapped: false }));
  board2.position.set(0, 3.0, HALL.back + 0.02);
  group.add(board, board2);

  const holes = HOLES.map((hole, index) => {
    const [ox, oz] = holeOrigin(index);
    const g = new GFX.Group();
    g.name = `hole ${index + 1}`;
    g.position.set(ox, 0, oz);
    group.add(g);
    const b = boundsOf(hole);
    const parts = { mills: [], pools: [], portals: [], glows: [] };

    // The felt: the pattern in the hole's colour.
    const felt = new GFX.MeshBasicMaterial({ map: feltTexture(GFX, hole.pattern, hole.accent, index + 1), toneMapped: false });
    for (const poly of hole.fairways) g.add(new GFX.Mesh(slabGeometry(GFX, poly, FELT_H), felt));

    // The rails.
    const wallSegs = [...hole.fairways, ...(hole.blocks ?? [])].flatMap((poly) => poly.map((p, i) => { const q = poly[(i + 1) % poly.length]; return [p[0], p[1], q[0], q[1]]; }));
    const rails = new GFX.Mesh(railsGeometry(GFX, wallSegs), neon(GFX, hole.accent, 1.5));
    rails.castShadow = false;
    g.add(rails);
    for (const poly of hole.blocks ?? []) g.add(new GFX.Mesh(slabGeometry(GFX, poly, RAIL_H), neon(GFX, hole.accent, 1.1)));

    // Bumpers: a dark drum with a glowing ring.
    for (const bp of hole.bumpers ?? []) {
      const drum = new GFX.Mesh(new GFX.CylinderGeometry(bp.r, bp.r, 0.2, 28), new GFX.MeshStandardMaterial({ color: '#150b2b', roughness: 0.3, metalness: 0.3 }));
      drum.position.set(bp.x, 0.1, bp.z);
      const ring = new GFX.Mesh(new GFX.TorusGeometry(bp.r, 0.018, 8, 36), neon(GFX, '#ff2d95', 2));
      ring.rotation.x = Math.PI / 2; ring.position.set(bp.x, 0.2, bp.z);
      const top = new GFX.Mesh(new GFX.CircleGeometry(bp.r * 0.8, 24), neon(GFX, '#ff2d95', 0.9));
      top.rotation.x = -Math.PI / 2; top.position.set(bp.x, 0.201, bp.z);
      g.add(drum, ring, top);
    }

    // Windmills: a hub and its arms, turned every frame by the game's clock.
    for (const mill of hole.windmills ?? []) {
      const m = new GFX.Group();
      m.position.set(mill.x, 0, mill.z);
      const hub = new GFX.Mesh(new GFX.CylinderGeometry(0.1, 0.1, 0.2, 20), neon(GFX, '#ffd264', 1.6));
      hub.position.y = 0.1;
      m.add(hub);
      const arms = [];
      for (let k = 0; k < mill.arms; k++) {
        const arm = new GFX.Mesh(new GFX.BoxGeometry(mill.length, 0.1, RAIL), neon(GFX, k % 2 ? '#ff2d95' : '#ffd264', 1.5));
        arm.position.y = 0.055;
        const pivot = new GFX.Group();
        arm.position.x = mill.length / 2;
        pivot.add(arm);
        m.add(pivot);
        arms.push(pivot);
      }
      g.add(m);
      parts.mills.push({ mill, arms });
    }

    // Slime pools.
    for (const pool of hole.pools ?? []) {
      const mat = new GFX.MeshBasicMaterial({ color: color(GFX, '#39ff5a'), transparent: true, opacity: 0.85, toneMapped: false });
      const mesh = new GFX.Mesh(slabGeometry(GFX, pool, 0.004), mat);
      mesh.position.y = FELT_H + 0.004;
      g.add(mesh);
      parts.pools.push(mat);
    }

    // Wormholes: a ring and a swirling disc at each end.
    for (const p of hole.portals ?? []) {
      for (const [at, c] of [[p.a, '#2de2ff'], [p.b, '#ff2d95']]) {
        const ring = new GFX.Mesh(new GFX.TorusGeometry(p.r, 0.025, 10, 32), neon(GFX, c, 2.2));
        ring.rotation.x = Math.PI / 2; ring.position.set(at[0], FELT_H + 0.03, at[1]);
        const disc = new GFX.Mesh(new GFX.CircleGeometry(p.r * 0.95, 28), new GFX.MeshBasicMaterial({ color: color(GFX, shade(c, 0.5)), toneMapped: false }));
        disc.rotation.x = -Math.PI / 2; disc.position.set(at[0], FELT_H + 0.006, at[1]);
        const halo = glowSprite(c, p.r * 5, 0.5); halo.position.set(at[0], 0.15, at[1]);
        g.add(ring, disc, halo);
        parts.portals.push(halo);
      }
    }

    // The cup, with its flag.
    const [cx, cz] = hole.cup;
    const cup = new GFX.Mesh(new GFX.CircleGeometry(CUP_R, 28), new GFX.MeshBasicMaterial({ color: color(GFX, '#000000') }));
    cup.rotation.x = -Math.PI / 2; cup.position.set(cx, FELT_H + 0.003, cz);
    const lip = new GFX.Mesh(new GFX.TorusGeometry(CUP_R, 0.008, 8, 28), neon(GFX, '#ffffff', 1.8));
    lip.rotation.x = Math.PI / 2; lip.position.set(cx, FELT_H + 0.006, cz);
    const pole = new GFX.Mesh(new GFX.CylinderGeometry(0.008, 0.008, 1.0, 8), neon(GFX, '#ffffff', 1.2));
    pole.position.set(cx, 0.5, cz);
    const flag = new GFX.Mesh(new GFX.PlaneGeometry(0.32, 0.2), new GFX.MeshBasicMaterial({ map: signTexture(GFX, String(index + 1), { w: 128, h: 80, size: 60, glow: hole.accent, border: hole.accent }), side: GFX.DoubleSide, toneMapped: false }));
    flag.position.set(cx + 0.17, 0.9, cz);
    const cupGlow = glowSprite(hole.accent, 0.5, 0.5); cupGlow.position.set(cx, 0.08, cz);
    g.add(cup, lip, pole, flag, cupGlow);

    // The tee: a glowing pad with the hole's number and par.
    const tee = new GFX.Mesh(new GFX.PlaneGeometry(0.9, 0.5), new GFX.MeshBasicMaterial({ map: signTexture(GFX, `${index + 1}  ·  PAR ${hole.par}`, { w: 512, h: 280, size: 76, glow: hole.accent, border: hole.accent }), transparent: true, opacity: 0.95, toneMapped: false }));
    tee.rotation.x = -Math.PI / 2; tee.position.set(0, FELT_H + 0.004, 0.42);
    g.add(tee);

    // Its name on a little sign behind the cup, facing the tee.
    const name = new GFX.Mesh(new GFX.PlaneGeometry(2.4, 0.5), new GFX.MeshBasicMaterial({ map: signTexture(GFX, hole.name.toUpperCase(), { w: 768, h: 160, size: 70, glow: hole.accent, border: hole.accent }), toneMapped: false }));
    name.position.set(cx, 0.95, cz - 1.5);
    g.add(name);

    return { index, hole, origin: [ox, oz], group: g, parts };
  });

  return {
    group, holes, ceiling,
    /** A world position for a point (x, z) on hole `i`, `y` up. */
    at(i, [x, z], y = 0) { const [ox, oz] = holeOrigin(i); return new GFX.Vector3(ox + x, y, oz + z); },
    /** Once a frame, at the course's clock: the windmills turn and the pools and wormholes pulse. */
    update(time) {
      for (const h of holes) {
        for (const { mill, arms } of h.parts.mills) {
          const live = armsOf(mill, time);
          arms.forEach((p, k) => { p.rotation.y = -Math.atan2(live[k].seg[3] - live[k].seg[1], live[k].seg[2] - live[k].seg[0]); });
        }
        for (const m of h.parts.pools) m.opacity = 0.7 + 0.15 * Math.sin(time * 2 + h.index);
        for (const s of h.parts.portals) s.material.opacity = 0.4 + 0.2 * Math.sin(time * 5);
      }
    },
    /** A ball: a small bright sphere in a halo of its colour. */
    makeBall(colour) {
      const bg = new GFX.Group();
      const mat = new GFX.MeshStandardMaterial({ color: color(GFX, '#ffffff'), emissive: color(GFX, colour), emissiveIntensity: 1.6, roughness: 0.25, metalness: 0 });
      const sphere = new GFX.Mesh(new GFX.SphereGeometry(BALL_R, 24, 16), mat);
      sphere.position.y = BALL_R + FELT_H;
      const halo = glowSprite(colour, 0.24, 0.85);
      halo.position.y = BALL_R + FELT_H;
      bg.add(sphere, halo);
      return {
        group: bg, sphere, halo,
        setColor(c) { mat.emissive.set(c); halo.material.color.set(c); },
        setAt(v) { bg.position.set(v.x, 0, v.z); },
      };
    },
    glowSprite,
  };
}
