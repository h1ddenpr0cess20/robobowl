/**
 * A golfer: one of the engine's robots with a putter. It carries the putter at its side, walks to its ball, takes up a
 * putting stance with both hands on the grip, swings the club as a pendulum from the shoulders (the head goes through the ball
 * at the bottom of the swing, and that is the moment the ball is struck), and celebrates or sulks. When there is a fight the
 * putters are dropped on the ground and it boxes: the engine's boxing stance and punches, the clips for being hit and knocked out.
 *
 * Everything is placed in the world's own coordinates (x, z in metres, the robot facing the way `yaw` turns it: yaw 0 faces +z).
 * A shot's direction is the physics' angle: 0 along +x, π/2 along +z. A golfer stands side-on to the line of the putt, the ball
 * in front of its toes and the target on its left, so its yaw is −angle; the club swings along the line, as a pendulum from the shoulders.
 */
import { createRobot } from 'madness-engine/people';
import { plant } from 'madness-engine/people/human/martial';
import { createPutter } from 'madness-engine/props/putter';
import { TEMPO } from '../util.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const mix = (a, b, t) => a + (b - a) * t;
const wrapPi = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** The yaw that faces the way a shot of `angle` goes. */
export const yawFor = (angle) => Math.PI / 2 - angle;
/** The yaw of a golfer putting along `angle`: side-on to it, the target on its left. */
export const stanceYaw = (angle) => -angle;

/** The arms at the address, both hands on the grip (arm x y z, forearm x y z, hand x y z), the spine bent over; and carrying the putter at the side. */
const ADDRESS = { spine: 0.92, knee: 0.24, apart: 0.14, roll: 2.73, R: [-0.84, 0, 0.76, -0.1, 0, 0, 1.25, 0, 0], L: [-1, 0, -0.83, 0.19, 0, 0, 1.33, 0, 0] };
const CARRY = { R: [-0.05, 0, 0.1, -0.12, 0, 0, 1.4, 0, 0] };

/** The boxing moves of each hand, and how long each takes (seconds). */
export const PUNCHES = Object.freeze({
  left: [{ move: 'jab', dur: 0.5 }, { move: 'hook', dur: 0.7 }],
  right: [{ move: 'cross', dur: 0.62 }, { move: 'uppercut', dur: 0.8 }],
});
/** When in a move the fist lands, as a share of its time. */
export const LANDS = 0.32;
export const HIT_TIME = 0.7;
export const KO_TIME = 1.7;

/**
 * @param GFX     the engine's gfx
 * @param options { finish (the robot's look), putter (the putter's options), detail, sound }
 */
export function createGolfer(GFX, { finish = {}, putter: putterOptions = {}, detail = 1, ground = 0.03 } = {}) {
  const bot = createRobot(GFX, { detail, ...finish });
  const group = bot.group;
  // (A robot stands 1.76 m tall: it putts with a longer club than a person's, so that it need not crouch.)
  const putter = createPutter(GFX, { length: 0.93, ...putterOptions });
  const me = {
    bot, group, putter, state: 'idle', time: 0, face: 0, sound: null, dance: 'disco', celebrate: null,
    target: null, onArrive: null, walkT: 0, stepDist: 0, lookAt: null,
    /** Where the ball sits in the robot's own frame at the address (x right, z ahead). */
    ballAt: [0, 0.6], strokeAt: null, fight: null, dropped: null,
  };
  const fx = { a: 0, phi: 0, reach: 0, free: false, hit: 0 };
  const dummy = { group: new GFX.Group(), gripBounds: { bottom: 0, top: 0.1 }, handling: { hands: 'one-handed' } };
  // What the hand holds is a holder with the putter in it, so the putter can be turned about its own shaft in the grip.
  const held = { group: new GFX.Group(), gripBounds: putter.gripBounds, handling: { hands: 'one-handed' } };
  held.group.name = 'putter holder';
  held.group.add(putter.group);
  const rollTo = (a) => { me.roll = a; putter.group.rotation.set(0, a, 0); };
  let solving = true;
  let leftOn = false;

  const lerpArr = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
  function setArm(k, S, v) {
    k.bone(`arm${S}`).rot.splice(0, 3, v[0], v[1], v[2]);
    k.bone(`fore${S}`).rot.splice(0, 3, v[3], v[4], v[5]);
    k.bone(`hand${S}`).rot.splice(0, 3, v[6], v[7], v[8]);
  }
  const pivotOf = (k, n) => k.pivots[k.index.get(n)];
  const handPos = (k, S) => k.point(`hand${S}`, pivotOf(k, `hand${S}`));
  /** Bends the left arm (shoulder swing and turn in, elbow) until the left wrist is at `target`: the hand follows the grip as the club swings. */
  function solveLeft(k, target) {
    const dof = [['armL', 0], ['armL', 2], ['foreL', 0]];
    for (let it = 0; it < 4; it++) {
      k.compute();
      const p = handPos(k, 'L');
      const r = [p[0] - target[0], p[1] - target[1], p[2] - target[2]];
      if (Math.hypot(...r) < 0.003) break;
      const J = dof.map(([n, i]) => {
        const rot = k.bone(n).rot; rot[i] += 0.02; k.compute();
        const q = handPos(k, 'L'); rot[i] -= 0.02;
        return [(q[0] - p[0]) / 0.02, (q[1] - p[1]) / 0.02, (q[2] - p[2]) / 0.02];
      });
      // Damped least squares: (JᵀJ + λI) d = −Jᵀ r, a 3×3 solved by Cramer's rule.
      const A = J.map((a, i) => J.map((b, j) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + (i === j ? 0.02 : 0)));
      const b = J.map((a) => -(a[0] * r[0] + a[1] * r[1] + a[2] * r[2]));
      const det3 = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
      const D = det3(A);
      if (Math.abs(D) < 1e-12) break;
      const d = [0, 1, 2].map((c) => det3(A.map((row, i) => row.map((v, j) => (j === c ? b[i] : v)))) / D);
      dof.forEach(([n, i], j) => { k.bone(n).rot[i] += clamp(d[j], -0.3, 0.3); });
    }
    k.compute();
  }
  bot.setStyle({
    dance: 'disco', stance: 'boxing',
    after(k) {
      if (fx.free) return;
      const a = fx.a, phi = fx.phi;
      // The right hand always has the club: at the side, or at the address (and through the swing).
      // (Side-on, the swing is the arms rocking across in front of the body, toward the target and back, both together.)
      const addr = [...ADDRESS.R];
      addr[0] += fx.reach; addr[2] += phi;
      setArm(k, 'R', lerpArr(CARRY.R, addr, a));
      if (a > 0.02) {
        const l = [...ADDRESS.L];
        l[0] += fx.reach; l[2] += phi;
        const now = ['armL', 'foreL', 'handL'].flatMap((n) => Array.from(k.bone(n).rot));
        setArm(k, 'L', lerpArr(now, l, a));
      }
      if (a > 0) {
        k.turn('spine', ADDRESS.spine * a, 0, 0);
        // Knees bent, the feet kept on the floor.
        const c = ADDRESS.knee * a;
        // Feet shoulder-width apart, flat.
        const apart = ADDRESS.apart * a;
        for (const [S, m] of [['L', 1], ['R', -1]]) {
          k.bone(`thigh${S}`).rot[0] = -c; k.bone(`shin${S}`).rot[0] = 2 * c; k.bone(`foot${S}`).rot[0] = -c;
          k.bone(`thigh${S}`).rot[2] = m * apart; k.bone(`foot${S}`).rot[2] = -m * apart;
        }
        plant(k);
        // The left hand stays on the grip below the right whatever the arms are doing.
        if (a > 0.9 && me.leftOffset && solving) {
          k.compute();
          const r = handPos(k, 'R');
          solveLeft(k, [r[0] + me.leftOffset[0], r[1] + me.leftOffset[1], r[2] + me.leftOffset[2]]);
        }
      }
    },
  });
  // The putter is in the right hand to start with.
  bot.hold(held, { hand: 'R', how: 'grip', grip: 0.2 });

  const setLeft = (on) => {
    if (on === leftOn) return;
    leftOn = on;
    if (on) bot.hold(dummy, { hand: 'L', how: 'grip', grip: 0.05 });
    else bot.release('L');
  };

  // ——— where the ball sits, and how the robot must be placed so the club's face is on it.
  function measure() {
    const prior = { x: group.position.x, y: group.position.y, z: group.position.z, ry: group.rotation.y, a: fx.a, phi: fx.phi, reach: fx.reach };
    group.position.set(0, 0, 0); group.rotation.y = 0;
    fx.a = 1; fx.phi = 0;
    solving = false; me.leftOffset = null;
    setLeft(true);
    const normalOf = () => {
      const n = new GFX.Vector3(0, 0, 1).transformDirection(putter.face.matrixWorld);
      return n;
    };
    const probe = () => {
      bot.pose({ clip: 'idle', t: 0, time: 0 });
      group.updateMatrixWorld(true);
      putter.group.updateMatrixWorld(true);
      return new GFX.Vector3(...putter.sole).applyMatrix4(putter.group.matrixWorld);
    };
    // The roll that turns the face to look to the robot's left (+x), along the line of the putt; then the reach that puts the sole of the head on the floor; each again, as they affect one another.
    const headingAt = (roll) => { rollTo(roll); probe(); const n = normalOf(); return Math.abs(wrapPi(Math.atan2(n.x, n.z) - Math.PI / 2)); };
    const bestOf = (from, to, step, score) => {
      let best = { v: from, e: Infinity };
      for (let v = from; v <= to; v += step) { const e = score(v); if (e < best.e) best = { v, e }; }
      return best.v;
    };
    const reachScore = (r) => { fx.reach = r; return Math.abs(probe().y - ground); };
    for (let pass = 0; pass < 2; pass++) {
      const roll = bestOf(-Math.PI, Math.PI, 0.1, headingAt);
      rollTo(bestOf(roll - 0.1, roll + 0.1, 0.005, headingAt));
      const reach = bestOf(-0.2, 0.2, 0.01, reachScore);
      fx.reach = bestOf(reach - 0.01, reach + 0.01, 0.001, reachScore);
    }
    const sole = probe();
    const face = new GFX.Box3().setFromObject(putter.face).getCenter(new GFX.Vector3());
    const normal = normalOf();
    // The ball's centre is a ball's radius off the face, along the face's own way (flat).
    const n = Math.hypot(normal.x, normal.z) || 1;
    me.ballAt = [face.x + (normal.x / n) * 0.027, face.z + (normal.z / n) * 0.027];
    me.faceTurn = Math.atan2(normal.x, normal.z);
    me.sole = [sole.x, sole.y, sole.z];
    // Where the left wrist is, from the right, with the arms as written: the hand to keep there.
    const pr = bot.point('handR', bot.skeleton.pivots[bot.skeleton.index.get('handR')]);
    const pl = bot.point('handL', bot.skeleton.pivots[bot.skeleton.index.get('handL')]);
    me.leftOffset = [pl[0] - pr[0], pl[1] - pr[1], pl[2] - pr[2]];
    // Put everything back as it was.
    solving = true;
    setLeft(false);
    group.position.set(prior.x, prior.y, prior.z); group.rotation.y = prior.ry;
    fx.a = prior.a; fx.phi = prior.phi;
  }
  measure();

  // ——— moving about
  const WALK_SPEED = 2.0, RUN_SPEED = 4.2;
  function turnToward(yaw, dt, rate = 7) {
    const d = wrapPi(yaw - me.face);
    me.face += d * Math.min(1, dt * rate);
    group.rotation.y = me.face;
    return Math.abs(d);
  }
  /** Stands at (x, z) facing `yaw`. */
  me.place = (x, z, yaw = me.face) => {
    group.position.set(x, 0, z);
    me.face = yaw; group.rotation.y = yaw;
    me.state = 'idle'; me.target = null; fx.a = 0; fx.phi = 0; setLeft(false);
  };
  /** Walks (or runs) to (x, z), then turns to face `yaw` (or keeps the way it was going), and calls `onArrive`. */
  me.walkTo = (x, z, { yaw = null, run = false, onArrive = null } = {}) => {
    me.target = { x, z, yaw, run };
    me.onArrive = onArrive;
    me.state = 'walk';
    me.walkT = 0;
    fx.a = 0; setLeft(false);
  };
  me.facing = (x, z) => { me.lookAt = { x, z }; };

  /** The robot's position for the ball at (bx, bz) to be on the club's face, the shot going along `angle`. */
  me.addressSpot = (bx, bz, angle) => {
    const yaw = stanceYaw(angle), c = Math.cos(yaw), s = Math.sin(yaw);
    // A point (px, pz) of the robot's frame is at root + (px c + pz s, −px s + pz c) in the world.
    const [px, pz] = me.ballAt;
    return { x: bx - (px * c + pz * s), z: bz - (-px * s + pz * c), yaw };
  };
  /** Takes up the putting stance at the ball (the robot is already close). `onReady` is called when it is set. */
  me.takeAddress = (bx, bz, angle, onReady = null) => {
    const spot = me.addressSpot(bx, bz, angle);
    const far = Math.hypot(spot.x - group.position.x, spot.z - group.position.z) > 3.2;
    me.target = { x: spot.x, z: spot.z, yaw: spot.yaw, run: far, address: true, angle, ball: [bx, bz] };
    me.onArrive = onReady;
    me.state = 'walk';
    me.walkT = 0;
  };
  /** Turns the putting robot to a new aim, keeping the ball on the face. */
  me.aim = (bx, bz, angle) => {
    if (me.state !== 'address') return;
    const spot = me.addressSpot(bx, bz, angle);
    group.position.x = spot.x; group.position.z = spot.z;
    me.face = spot.yaw; group.rotation.y = spot.yaw;
  };

  // ——— the stroke
  /**
   * Swings at `power` (0..1). The head is back by `amp`, comes through, and `onImpact` is called as it passes the ball.
   */
  me.putt = (power, { onImpact = null, onDone = null } = {}) => {
    if (me.state !== 'address') return false;
    const amp = 0.1 + 0.5 * power;
    const back = 0.4 + 0.45 * power, pause = 0.06, fwd = 0.2 + 0.14 * (1 - power);
    // The forward swing runs from −amp to +0.55 amp (smoothly): it crosses zero at the share u* of its time.
    const end = 0.55 * amp, span = amp + end;
    let lo = 0, hi = 1;
    for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (-amp + span * smooth(m) < 0) lo = m; else hi = m; }
    me.strokeAt = { T: 0, amp, end, back, pause, fwd, cross: back + pause + fwd * ((lo + hi) / 2), hold: 0.3, ease: 0.3, fired: false, onImpact, onDone };
    me.state = 'stroke';
    me.sound?.('servo');
    return true;
  };

  // ——— the fight
  /** Puts the putter down on the ground by the robot's feet, to fight; `onDropped` is not needed: it is done at once. */
  me.dropPutter = (scene) => {
    if (me.dropped) return;
    bot.release('R'); bot.release('L'); leftOn = false;
    const yaw = me.face + (Math.random() - 0.5) * 1.6;
    putter.group.matrixAutoUpdate = true;
    putter.group.scale.set(1, 1, 1);
    const side = Math.random() < 0.5 ? -1 : 1;
    putter.group.position.set(group.position.x + Math.cos(me.face) * 0.5 * side + Math.sin(me.face) * 0.3, ground + 0.018, group.position.z - Math.sin(me.face) * 0.5 * side + Math.cos(me.face) * 0.3);
    putter.group.rotation.set(0, yaw, -Math.PI / 2);
    scene.add(putter.group);
    me.dropped = scene;
    me.sound?.('drop');
  };
  me.pickUpPutter = () => {
    if (!me.dropped) return;
    me.dropped.remove(putter.group);
    me.dropped = null;
    held.group.add(putter.group);
    putter.group.position.set(0, 0, 0);
    rollTo(me.roll);
    bot.hold(held, { hand: 'R', how: 'grip', grip: 0.2 });
  };
  /** Squares up to a fight, a fist-fight's distance from `at`. `style.lead` is the hand forward. */
  me.stance = () => {
    fx.free = true; fx.a = 0; fx.phi = 0;
    me.state = 'fight';
    me.fight = { clip: 'stance', t: 0, dur: 1, move: null, hold: true };
  };
  /** Throws a punch (a move name and its time). Returns the time at which it lands. */
  me.punch = (move, dur) => {
    if (me.state !== 'fight' || (me.fight.clip === 'ko')) return null;
    me.fight = { clip: 'attack', t: 0, dur, move, landed: false };
    bot.setStyle({ attack: move });
    me.sound?.('swing');
    return dur * LANDS;
  };
  /** Staggers from a blow. */
  me.flinch = () => {
    if (me.state !== 'fight' || me.fight.clip === 'ko') return;
    me.fight = { clip: 'hit', t: 0, dur: HIT_TIME, move: null };
  };
  /** Knocked out: down on the knees and over onto the back. */
  me.knockOut = () => {
    me.state = 'fight';
    me.fight = { clip: 'ko', t: 0, dur: KO_TIME, move: null, rising: false };
  };
  /** Up again from a knockout (the fall run backward). */
  me.getUp = (onUp = null) => {
    if (me.fight?.clip !== 'ko') return;
    me.fight = { clip: 'ko', t: 1, dur: KO_TIME, move: null, rising: true, onUp };
  };
  /** Back to standing with the putter. */
  me.endFight = () => {
    fx.free = false; me.fight = null; me.state = 'idle';
  };

  // ——— reactions
  /** `kind`: 'dance' (a hole in one), 'cheer' (a birdie), 'bow' (par), 'shrug' (worse). */
  me.react = (kind, dance) => {
    me.state = 'react';
    me.celebrate = { kind, t: 0 };
    if (dance) me.dance = dance;
    fx.a = 0; setLeft(false); fx.free = false;
  };

  function update(dt, time) {
    me.time += dt;
    const t = me.time;
    me.sound && (me.stepSound ??= 0);
    switch (me.state) {
      case 'walk': {
        const { x, z } = me.target;
        const dx = x - group.position.x, dz = z - group.position.z, dist = Math.hypot(dx, dz);
        const run = me.target.run;
        if (dist > 0.04) {
          const step = Math.min(dist, (run ? RUN_SPEED : WALK_SPEED) * dt);
          group.position.x += (dx / dist) * step;
          group.position.z += (dz / dist) * step;
          me.stepDist += step;
          if (me.stepDist >= (run ? 1.5 : 0.8)) { me.stepDist = 0; me.sound?.('step'); }
          turnToward(Math.atan2(dx, dz), dt, 8);
          me.walkT += dt;
          fx.a = Math.max(0, fx.a - dt * 3);
          bot.pose({ clip: run ? 'run' : 'walk', t: me.walkT, time: t, speed: 1 });
          break;
        }
        const left = me.target.yaw === null ? 0 : turnToward(me.target.yaw, dt, 6);
        bot.pose({ clip: 'idle', t, time: t });
        if (left < 0.04) {
          const tg = me.target;
          if (tg.yaw !== null) { me.face = tg.yaw; group.rotation.y = tg.yaw; }
          me.target = null;
          if (tg.address) { me.state = 'settle'; me.settleT = 0; setLeft(true); } else me.state = 'idle';
          const done = me.onArrive; me.onArrive = null; done?.();
        }
        break;
      }
      case 'settle': {
        // Bending to the ball and bringing the other hand to the grip.
        me.settleT += dt;
        fx.a = smooth(me.settleT / 0.55);
        bot.pose({ clip: 'idle', t, time: t });
        if (me.settleT >= 0.55) { me.state = 'address'; me.sound?.('servo'); }
        break;
      }
      case 'address': {
        fx.a = 1; fx.phi = 0;
        bot.pose({ clip: 'idle', t, time: t });
        break;
      }
      case 'stroke': {
        const s = me.strokeAt;
        s.T += dt;
        const T = s.T;
        if (T < s.back) fx.phi = -s.amp * smooth(T / s.back);
        else if (T < s.back + s.pause) fx.phi = -s.amp;
        else if (T < s.back + s.pause + s.fwd) fx.phi = -s.amp + (s.amp + s.end) * smooth((T - s.back - s.pause) / s.fwd);
        else {
          const after = T - (s.back + s.pause + s.fwd);
          fx.phi = s.end * (1 - smooth((after - s.hold) / s.ease));
        }
        if (!s.fired && T >= s.cross) { s.fired = true; s.onImpact?.(); }
        bot.pose({ clip: 'idle', t, time: t });
        if (T >= s.back + s.pause + s.fwd + s.hold + s.ease) {
          fx.phi = 0;
          const done = s.onDone;
          me.strokeAt = null; me.state = 'address';
          done?.();
        }
        break;
      }
      case 'fight': {
        const f = me.fight;
        if (f.hold) { bot.pose({ clip: 'stance', t: 0, time: t }); break; }
        if (f.clip === 'ko' && f.rising) {
          f.t -= dt / f.dur;
          if (f.t <= 0) { f.t = 0; const up = f.onUp; me.fight = { clip: 'stance', t: 0, dur: 1, hold: true }; up?.(); break; }
        } else if (f.clip === 'ko') f.t = Math.min(1, f.t + dt / f.dur);
        else {
          f.t += dt / f.dur;
          if (f.t >= 1) { me.fight = { clip: 'stance', t: 0, dur: 1, hold: true }; bot.pose({ clip: 'stance', t: 0, time: t }); break; }
        }
        bot.pose({ clip: f.clip, t: f.t, time: t });
        break;
      }
      case 'react': {
        const c = me.celebrate;
        c.t += dt;
        const want = c.kind === 'dance' || c.kind === 'cheer' ? me.face + 0 : me.face;
        turnToward(want, dt, 4);
        if (c.kind === 'dance') bot.pose({ clip: 'dance', t: c.t, time: t, speed: TEMPO / 120, dance: me.dance });
        else if (c.kind === 'cheer') bot.pose({ clip: 'win', t: c.t, time: t });
        else if (c.kind === 'bow') bot.pose({ clip: 'bow', t: Math.min(c.t / 1.6, 1), time: t, bow: 'rei' });
        else bot.pose({ clip: 'talk', time: t, talk: 0.6, think: 0.8, listen: 0 });
        break;
      }
      default: {
        // Standing about with the putter at its side, turned to watch what is going on.
        if (me.lookAt) turnToward(Math.atan2(me.lookAt.x - group.position.x, me.lookAt.z - group.position.z), dt, 2.5);
        fx.a = Math.max(0, fx.a - dt * 3);
        bot.pose({ clip: 'idle', t, time: t });
      }
    }
  }

  /** Stops celebrating and stands with the putter again. */
  me.settle = () => {
    if (me.state === 'react') { me.state = 'idle'; me.celebrate = null; }
    fx.free = false; fx.a = 0; setLeft(false);
    if (!me.dropped) { bot.hold(held, { hand: 'R', how: 'grip', grip: 0.2 }); }
  };

  /** Applies a look (the robot's finish) as the locker gives it. */
  me.dress = (lo) => {
    bot.setBuild(lo.build);
    if (lo.shell === 'metal') bot.setShell('metal', { metal: lo.metal });
    else if (lo.shell === 'wood') bot.setShell('wood', { wood: lo.wood });
    else bot.setShell('resin', { color: lo.resin });
    bot.setTrim(lo.trim); bot.setFrame(lo.frame); bot.setAccent(lo.accent);
  };

  Object.assign(me, { update, fx, measure, refit: measure });
  group.position.set(0, 0, 0);
  return me;
}
