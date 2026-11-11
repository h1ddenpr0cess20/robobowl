/**
 * What the alley sounds like from where the camera is: the simulation's events and the robots' movements, placed in the
 * world and heard from the listener (alley-sound.js does the acoustics). The player's lane and every other lane go through
 * the same path, so the other bowlers are as loud as they would be at that distance, and no louder.
 */
/** How far away, in meters, each robot sound is at full level (a louder thing carries further). */
const ROBOT_REF = { step: 2.6, servo: 1.8, swing: 2.4, slide: 2.6, release: 2.4, pickup: 3 };
const DECK = -18.6; // the pin deck, for the machinery

/** How much the pins are doing: those toppling count most, those sliding or flying by how fast; those down in the pit do not. */
export function pinActivity(pins) {
  let a = 0;
  for (const p of pins) {
    if (p.state === 'pit' && p.y < -0.3) continue;
    if (p.state === 'fall') a += 2;
    else if (p.state === 'down' || p.state === 'pit') { const v = Math.hypot(p.vx, p.vz); if (v > 0.05) a += Math.min(3, v); }
    if (p.y > 0.01) a += 1;
  }
  return a;
}

export function createHearing(ctx) {
  const { sfx, me } = ctx;
  const voices = new Map(), piles = new Map();

  const hearing = {
    /** Once a frame: the listener is the camera. */
    listen() { const { cam } = ctx.director; sfx.listen(cam.pos, cam.look); },

    /** An event from a lane's simulation. Events carry where on the lane they happened. */
    event(e, lane = me) {
      const at = e.type === 'rack' ? [e.at[0], 0.3, e.at[1]] : e.at ? [lane.x + e.at[0], 0.2, e.at[1]] : [lane.x, 0.3, DECK];
      const here = { at };
      switch (e.type) {
        case 'ball-pin': sfx.ballPin(e.speed, here); if (lane === me) ctx.stage.shake = Math.max(ctx.stage.shake, Math.min(0.05, e.speed * 0.006)); break;
        case 'pin': sfx.pin(e.speed, here); break;
        case 'pin-floor': sfx.pinFloor(e.speed, here); break;
        case 'wall': sfx.wall(e.speed, here); break;
        case 'gutter': sfx.gutter(here); if (lane === me) ctx.game.gutter = true; break;
        case 'pit': sfx.pit(e.what, here); break;
        case 'land': sfx.land(e.speed, here); break;
        case 'rack': sfx.rack(sfx.gainAt(at, 3)); break;
        case 'racking': sfx.pinsetter(sfx.gainAt([lane.x, 0.5, DECK], 5)); break;
        default:
      }
    },

    /** The rolling of every ball that is on its way, each from where it is. */
    rolls(runners) {
      for (const r of runners) {
        const b = r.state === 'rolling' ? r.roll?.ball : null;
        const rolling = b && b.landed && !b.pit && !b.done;
        let voice = voices.get(r.lane.index);
        if (!voice) { if (!rolling) continue; voice = sfx.rollVoice(); voices.set(r.lane.index, voice); }
        voice.set(rolling ? { speed: Math.hypot(b.vx, b.vz), at: [r.lane.x + b.x, b.y, b.z], gutter: b.gutter } : null);
      }
    },

    /** The roar of the pins on every lane that has any going over: how much is going on, and where. */
    piles(runners) {
      for (const r of runners) {
        const a = pinActivity(r.roll && r.state === 'rolling' ? r.roll.pins : r.pins);
        let voice = piles.get(r.lane.index);
        if (!voice) { if (a < 0.5) continue; voice = sfx.pileVoice(); piles.set(r.lane.index, voice); }
        voice.set(a > 0.5 ? { activity: a, at: [r.lane.x, 0.3, DECK + 0.6] } : null);
      }
    },

    /** The deck machinery and the crowd, for a lane. */
    machine(name, lane = me) {
      if (name === 'sweep') sfx.sweep(sfx.gainAt([lane.x, 0.5, DECK], 5));
      else if (name === 'applause') sfx.applause(sfx.gainAt([lane.x, 1.5, 2], 6), 1.5);
    },

    /** The `sound` function for a robot: each of its noises, as loud as it is from here. */
    robot(bowler) {
      return (name) => {
        const p = bowler.group.position;
        sfx[name]?.(sfx.gainAt([p.x, 0.9, p.z], ROBOT_REF[name] ?? 2.5));
      };
    },
  };
  return hearing;
}
