/**
 * A bowler: one of the engine's robots with a ball, its approach and delivery worked out as an animation over the
 * human's rig, and the dances for when it strikes. The same code drives the player's robot and the ones bowling on the
 * other lanes.
 *
 * The delivery is a function of the time since the throw began (`DELIVERY`): a push-away, a pendulum back-swing, a lunge
 * and the release low over the foul line, then the follow-through. The ball rides the hand's own bone until it is let go.
 */
import { createRobot } from 'madness-engine/people';
import { plant } from 'madness-engine/people/human/martial';
import { BALL } from './lane.js';
import { TEMPO } from './util.js';

const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const mix = (a, b, t) => a + (b - a) * t;

/** A value that moves through `keys` ([time, value]…), eased between each. */
function track(T, keys) {
  if (T <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (T <= keys[i][0]) {
      const [t0, v0] = keys[i - 1], [t1, v1] = keys[i];
      return mix(v0, v1, smooth((T - t0) / (t1 - t0)));
    }
  }
  return keys.at(-1)[1];
}

/** When things happen in a delivery, in seconds from the first step. */
export const DELIVERY = Object.freeze({ release: 1.34, end: 2.9, approach: 1.25 });

/** A leg: thigh forward `c`, knee bent `knee`, the foot kept flat. (`out`: spread.) */
function leg(k, S, { c = 0, knee = 0.1, out = 0 }, w = 1) {
  const m = S === 'L' ? 1 : -1;
  const set = (bone, v) => { const r = k.bone(bone).rot; for (let i = 0; i < 3; i++) r[i] = mix(r[i], v[i], w); };
  set(`thigh${S}`, [-c, 0, m * out]);
  set(`shin${S}`, [knee, 0, 0]);
  set(`foot${S}`, [c - knee, 0, 0]);
}

/**
 * @param GFX     the engine's gfx
 * @param options { finish, ball, detail, x (lane's x), z0 (where the approach starts), line (how far from the foul line the robot ends) }
 */
export function createBowler(GFX, { finish = {}, ball, detail = 1, x = 0, z0 = 3.0, zEnd = 0.42 } = {}) {
  const bot = createRobot(GFX, { detail, ...finish });
  const group = bot.group;
  const me = {
    bot, group, ball, state: 'ready', time: 0, T: 0, x, z0, zEnd, laneX: x, offset: 0, // offset: the robot's place across the lane
    facing: Math.PI, face: Math.PI,
    dance: 'disco', moveClip: null, celebrate: null,
    release: null, onRelease: null, onDone: null,
    /** Called with the name of a sound as the robot makes it ('step', 'servo', 'swing', 'slide', 'release', 'pickup'): the game plays it. */
    sound: null, stepDist: 0, stepsDone: 0,
    start: { arm: [0, 0, 0], fore: [0, 0, 0] }, drops: null,
    /** The release pose's two numbers: the arm's swing (x) and the lean of the trunk, in radians. */
    tune: { arm: -1.2, lean: 1.1, c: 0.95, knee: 1.7, rear: 0.8 },
  };
  const fx = { T: -1, w: 0 };
  const rest = bot.skeleton.pivots[bot.skeleton.index.get('handR')];
  const BALL_AT = [rest[0] - 0.012, rest[1] - 0.12, rest[2] + 0.03];

  bot.setStyle({
    dance: 'disco',
    after(k, state) {
      const T = fx.T;
      if (T < 0) return;
      const R = (n) => k.bone(n).rot;
      const set = (n, v) => { const r = R(n); for (let i = 0; i < 3; i++) r[i] = v[i]; };
      const arm = track(T, [[0, me.start.arm[0]], [0.5, -0.75], [1.04, 1.28], [1.34, me.tune.arm], [1.8, -2.35], [2.9, -2.35]]);
      const armZ = track(T, [[0, me.start.arm[2]], [0.5, -0.1], [1.04, -0.12], [1.34, -0.06], [1.8, -0.2], [2.9, -0.2]]);
      const fore = track(T, [[0, me.start.fore[0]], [0.5, -0.5], [1.04, -0.12], [1.34, 0.0], [1.8, -0.9], [2.9, -0.9]]);
      const lean = track(T, [[0, 0], [0.5, 0.12], [1.04, 0.5], [1.34, me.tune.lean], [1.9, 0.3], [2.9, 0.08]]);
      const lunge = track(T, [[0, 0], [0.5, 0.3], [0.95, 1], [2.3, 1], [2.9, 0.4]]);
      set('armR', [arm, mix(me.start.arm[1], 0, smooth(T / 0.5)), armZ]);
      set('foreR', [fore, 0, 0]);
      // The off hand out for balance, then up with the follow-through.
      const balance = track(T, [[0, 0.1], [1.04, 0.85], [1.34, 0.95], [2.0, 0.5], [2.9, 0.3]]);
      set('armL', [track(T, [[0, 0], [1.34, 0.2], [2.9, -0.4]]), 0, balance]);
      set('foreL', [-0.25, 0, 0]);
      // Down into the lunge: the lead (left) leg forward and bent, the right trailing behind.
      leg(k, 'L', { c: me.tune.c, knee: me.tune.knee, out: 0.04 }, lunge);
      leg(k, 'R', { c: -me.tune.c * 0.8, knee: me.tune.rear, out: 0.04 }, lunge);
      k.turn('hips', 0, 0.12 * lunge, 0);
      k.turn('spine', lean * 0.55, 0.1 * lunge, 0);
      k.turn('chest', lean * 0.45, 0.1 * lunge, 0);
      k.turn('head', -lean * 0.8 - 0.04, -0.1 * lunge, 0);
      plant(k);
    },
  });

  /** Where the ball is: on the hand, in the world. */
  function ballAtHand() {
    const p = bot.point('handR', BALL_AT);
    const c = Math.cos(group.rotation.y), s = Math.sin(group.rotation.y);
    return [group.position.x + p[0] * c + p[2] * s, group.position.y + p[1], group.position.z - p[0] * s + p[2] * c];
  }

  let held = false;
  function take() {
    if (held) return;
    bot.hold(ball, { how: 'bowl' });
    held = true;
  }
  function let_go(scene) {
    if (!held) return;
    bot.release('R');
    held = false;
    if (!ball.group.parent || ball.group.parent === group) scene.add(ball.group);
  }
  take();

  /** Put the robot on the approach at `offset` across its lane, facing the pins. */
  function stand(offset = me.offset) {
    me.offset = offset;
    group.position.set(me.laneX + offset, 0, me.z0);
    group.rotation.y = Math.PI;
    me.face = Math.PI;
    me.state = 'ready';
    fx.T = -1;
    take();
  }

  /** The delivery: `params` is the lane's `{ x, angle, speed, hook }`, `onRelease(throw)` is called as the ball leaves the hand. */
  function bowl(scene, onRelease, onDone) {
    me.state = 'swing';
    me.T = 0;
    me.onRelease = onRelease; me.onDone = onDone;
    me.released = false;
    me.scene = scene;
    me.stepsDone = 0; me.slid = false; me.swung = false;
    me.sound?.('servo');
    // Where the held arm is now is where the push-away begins.
    bot.pose({ clip: 'idle', t: me.time, time: me.time });
    const rot = (n) => Array.from(bot.skeleton.bone(n).rot);
    me.start = { arm: rot('armR'), fore: rot('foreR') };
    let_go(scene);
  }

  /** Celebrate: `kind` is 'dance' (a strike), 'cheer' (a spare), 'bow' (a miss), or 'shrug' (a gutter ball). */
  function react(kind, dance) {
    me.state = 'react';
    me.celebrate = { kind, t: 0 };
    if (dance) me.dance = dance;
    fx.T = -1;
  }

  function update(dt, time) {
    me.time += dt;
    const t = me.time;
    if (me.state === 'swing') {
      me.T += dt;
      const T = me.T;
      fx.T = T;
      const u = smooth(T / DELIVERY.approach);
      group.position.z = mix(me.z0, me.zEnd, u);
      // Three steps in, a slide into the lunge, the swing and the release.
      if (me.stepsDone < 3 && T >= 0.2 + me.stepsDone * 0.32) { me.stepsDone++; me.sound?.('step'); }
      if (!me.slid && T >= 0.95) { me.slid = true; me.sound?.('slide'); }
      if (!me.swung && T >= 1.0) { me.swung = true; me.sound?.('swing'); }
      // Walking in, then standing in the lunge: the pose at the release is the same every time.
      if (T < 0.95) bot.pose({ clip: 'walk', t: T, time: t, speed: 0.55 }); else bot.pose({ clip: 'idle', t: 0, time: 0 });
      const at = ballAtHand();
      if (!me.released) {
        ball.group.position.set(...at);
        if (T >= DELIVERY.release) {
          me.released = true;
          me.releaseAt = at;
          me.sound?.('release');
          me.onRelease?.(at);
        }
      }
      if (T >= DELIVERY.end) { fx.T = -1; me.state = 'follow'; me.T = 0; me.onDone?.(); }
    } else if (me.state === 'follow') {
      // Holding the pose a moment, then easing back upright.
      me.T += dt;
      fx.T = DELIVERY.end;
      bot.pose({ clip: 'idle', t, time: t });
    } else if (me.state === 'react') {
      const c = me.celebrate;
      c.t += dt;
      // Turn to face the house.
      const want = c.kind === 'dance' || c.kind === 'cheer' ? 0.35 : Math.PI;
      me.face += (want - me.face) * Math.min(1, dt * 4);
      group.rotation.y = me.face;
      if (c.kind === 'dance') bot.pose({ clip: 'dance', t: c.t, time: c.t, speed: TEMPO / 120, dance: me.dance });
      else if (c.kind === 'cheer') bot.pose({ clip: 'win', t: c.t, time: t });
      else if (c.kind === 'bow') bot.pose({ clip: 'bow', t: Math.min(c.t / 1.6, 1), time: t, bow: 'rei' });
      else bot.pose({ clip: 'talk', time: t, talk: 0.6, think: 0.8, listen: 0 });
    } else if (me.state === 'return' || me.state === 'turn') {
      walkBack(dt, t);
    } else {
      bot.pose({ clip: 'idle', t, time: t });
    }
  }

  const WALK_SPEED = 1.4; // m/s, at the walk clip's own cadence
  const turnToward = (yaw, dt, rate = 7) => {
    let d = yaw - me.face;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    me.face += d * Math.min(1, dt * rate);
    group.rotation.y = me.face;
    return Math.abs(d);
  };
  function walkBack(dt, t) {
    const { x, z } = me.target;
    const dx = x - group.position.x, dz = z - group.position.z, dist = Math.hypot(dx, dz);
    if (me.state === 'return') {
      if (dist > 0.05) {
        const step = Math.min(dist, WALK_SPEED * dt);
        group.position.x += (dx / dist) * step;
        group.position.z += (dz / dist) * step;
        me.stepDist += step;
        if (me.stepDist >= 0.62) { me.stepDist -= 0.62; me.sound?.('step'); }
        turnToward(Math.atan2(dx, dz), dt);
        me.walkT += dt;
        bot.pose({ clip: 'walk', t: me.walkT, time: t, speed: 1 });
        return;
      }
      me.state = 'turn';
    }
    // There: turn to face the pins, and pick the ball up.
    const left = turnToward(Math.PI, dt, 6);
    bot.pose({ clip: 'idle', t, time: t });
    if (left < 0.04) {
      me.face = Math.PI;
      group.rotation.y = Math.PI;
      me.ball.group.visible = true;
      take();
      me.sound?.('pickup');
      me.state = 'ready';
      const done = me.onReady;
      me.onReady = null;
      done?.();
    }
  }

  /** Straight back on the mark, with no walk: for the first ball of a game. */
  function reset(offset = me.offset) {
    me.celebrate = null;
    stand(offset);
  }

  /**
   * Walks back to the start of the approach at `offset` across the lane, turns to face the pins and takes up the ball:
   * what a bowler does after a throw. `onReady` is called when it is set.
   */
  function returnTo(offset, onReady = null) {
    me.celebrate = null;
    me.offset = offset;
    me.target = { x: me.laneX + offset, z: me.z0 };
    me.state = 'return';
    me.onReady = onReady;
    me.walkT = 0;
    fx.T = -1;
  }

  /** Poses the delivery at the release, to learn where the hand is then (and set the robot's last step to put it on the foul line). */
  function measure() {
    me.zEnd = zEnd;
    group.position.set(me.laneX, 0, me.zEnd);
    group.rotation.y = Math.PI;
    fx.T = DELIVERY.release;
    // (The hand is free at the release: with the ball held the arm would be put where it carries it.)
    const wasHeld = held;
    if (held) { bot.release('R'); held = false; }
    bot.pose({ clip: 'idle', t: 0, time: 0 });
    const at = ballAtHand();
    if (wasHeld) { bot.hold(ball, { how: 'bowl' }); held = true; }
    me.zEnd += -0.04 - at[2];
    me.releaseDx = at[0] - me.laneX;
    me.releaseY = at[1];
    fx.T = -1;
  }

  Object.assign(me, { measure, update, bowl, react, stand, reset, returnTo, take, ballAtHand, track, setOffset(o) { me.offset = o; group.position.x = me.laneX + o; } });
  me.fx = fx;
  measure();
  stand(0);
  return me;
}
