/**
 * The sound of the ball and the pins, synthesized.
 *
 * The ball is a low rumble of the boards under it, modulated at the ball's own spin rate (a ball of 10.8 cm radius at 8 m/s
 * turns about 12 times a second), hissing as it skids through the oil and growling as it grips the dry boards. A pin is
 * wood: each knock is a handful of ringing resonances (modal synthesis) with a click at the start, pitched a little
 * differently every time, and sent to a small room. A strike is the crash of all of those, one for every collision the
 * simulation reports.
 *
 * Sounds are placed in the alley: each takes `{ at: [x, y, z] }`, a point in the world, and is heard from where the listener
 * is (`listen(position, looking-at)`, the camera). Loudness falls with distance the way it does in air (inverse distance, 6 dB
 * for every doubling past a reference distance that depends on how loud the thing is), the sound arrives late (343 m/s), the
 * air takes the highs off far sounds, far sounds are the more reverberant, and the stereo place is where it is across the
 * listener's view.
 */
import { acoustics } from './acoustics.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** [frequency Hz, level, decay s] of the resonances of each kind of knock. */
const MODES = {
  pin: [[520, 1, 0.085], [1180, 0.75, 0.06], [1960, 0.5, 0.045], [3150, 0.32, 0.03]],
  floor: [[250, 1, 0.12], [590, 0.6, 0.08], [1180, 0.3, 0.05]],
  ballPin: [[380, 1, 0.12], [860, 0.8, 0.09], [1500, 0.55, 0.06], [2600, 0.35, 0.04]],
  wall: [[190, 1, 0.1], [430, 0.6, 0.07], [900, 0.3, 0.04]],
  land: [[130, 1, 0.22], [310, 0.5, 0.13], [720, 0.25, 0.07]],
};

export function createAlleySound(audio) {
  let ctx = null, out = null, room = null, noise = null;
  let live = 0;
  const listener = { x: 0, y: 1.5, z: 4, fx: 0, fz: -1 };

  /** Where the listener is, and which way it faces (the camera and what it looks at). */
  function listen(pos, look) {
    listener.x = pos.x; listener.y = pos.y; listener.z = pos.z;
    const dx = look.x - pos.x, dz = look.z - pos.z, n = Math.hypot(dx, dz) || 1;
    listener.fx = dx / n; listener.fz = dz / n;
  }

  /** What the listener hears of a sound at `at` that is full at `ref` meters (acoustics.js); a sound with no place is heard as it is. */
  const place = (at, ref) => (at ? acoustics(listener, at, ref) : { gain: 1, delay: 0, pan: 0, cutoff: 18000, wet: 0.2, dist: 0 });

  audio.onWake((a) => {
    ctx = a.ctx; out = a.sfx; noise = a.noise;
    // A small room: a decaying noise tail, low-passed by the air, mixed in under every knock.
    const len = Math.floor(ctx.sampleRate * 1.1), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      let lp = 0;
      for (let i = 0; i < len; i++) { lp += (Math.random() * 2 - 1 - lp) * 0.35; d[i] = lp * Math.exp(-i / (ctx.sampleRate * 0.28)); }
    }
    const verb = ctx.createConvolver();
    verb.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = 0.55;
    verb.connect(wet).connect(out);
    room = verb;
  });

  /** One struck thing: the resonances `modes` (pitched by `pitch`), a click, and its place in the room. */
  function strike(modes, { level = 1, at = null, ref = 4, pitch = 1, click = 0.25, thump = 0 } = {}) {
    if (!ctx || live > 56) return;
    const where = place(at, ref);
    const heard = level * where.gain;
    if (heard < 0.006) return;
    const t = ctx.currentTime + 0.003 + where.delay;
    live++;
    const bus = ctx.createGain(), air = ctx.createBiquadFilter(), p = ctx.createStereoPanner();
    p.pan.value = where.pan;
    air.type = 'lowpass'; air.frequency.value = where.cutoff; air.Q.value = 0.5;
    bus.gain.value = heard;
    bus.connect(air).connect(p).connect(out);
    if (room) { const send = ctx.createGain(); send.gain.value = where.wet; p.connect(send).connect(room); }
    let longest = 0.05;
    for (const [freq, amp, decay] of modes) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = freq * pitch * rnd(0.97, 1.03);
      g.gain.setValueAtTime(amp * 0.35, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + decay * rnd(0.85, 1.15));
      o.connect(g).connect(bus);
      o.start(t); o.stop(t + decay * 1.3);
      longest = Math.max(longest, decay * 1.3);
    }
    if (click > 0) {
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = noise; f.type = 'highpass'; f.frequency.value = 1800 * pitch;
      g.gain.setValueAtTime(click, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.012);
      s.connect(f).connect(g).connect(bus);
      s.start(t, Math.random() * 1.5); s.stop(t + 0.03);
    }
    if (thump > 0) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(150 * pitch, t); o.frequency.exponentialRampToValueAtTime(52, t + 0.16);
      g.gain.setValueAtTime(thump, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      o.connect(g).connect(bus);
      o.start(t); o.stop(t + 0.25);
      longest = Math.max(longest, 0.25);
    }
    setTimeout(() => { live--; }, (longest + 0.1 + where.delay) * 1000);
  }

  const loud = (speed, top) => clamp(speed / top, 0.08, 1);
  const sized = (speed, top) => 0.35 + 0.65 * loud(speed, top); // a soft knock is quieter, not silent

  /** The ball's rolling voice: one per ball that can be heard. `set` it every frame; `set(null)` quiets it. */
  function rollVoice() {
    let built = null;
    const build = () => {
      const src = (freq, type, q) => {
        const s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
        s.buffer = noise; s.loop = true; s.start(0, Math.random() * 1.5);
        f.type = type; f.frequency.value = freq; f.Q.value = q;
        s.connect(f);
        return f;
      };
      const pan = ctx.createStereoPanner(), master = ctx.createGain(), air = ctx.createBiquadFilter();
      master.gain.value = 0;
      air.type = 'lowpass'; air.frequency.value = 18000; air.Q.value = 0.5;
      pan.connect(air).connect(master).connect(out);
      const rumble = src(180, 'lowpass', 0.9), am = ctx.createGain();
      am.gain.value = 0.0;
      rumble.connect(am).connect(pan);
      // The ball's spin: a slow tremble in the rumble, at the rate the ball is turning.
      const lfo = ctx.createOscillator(), depth = ctx.createGain();
      lfo.frequency.value = 12; depth.gain.value = 0;
      lfo.connect(depth).connect(am.gain); lfo.start();
      const hiss = src(1200, 'bandpass', 0.7), hissGain = ctx.createGain();
      hissGain.gain.value = 0; hiss.connect(hissGain).connect(pan);
      const body = ctx.createOscillator(), bodyGain = ctx.createGain();
      body.type = 'sine'; body.frequency.value = 84; bodyGain.gain.value = 0;
      body.connect(bodyGain).connect(pan); body.start();
      return { pan, master, air, rumble, am, lfo, depth, hiss, hissGain, body, bodyGain };
    };
    return {
      /** `state`: { speed (m/s), at: [x, y, z] where the ball is, gutter } or null for silence. */
      set(state) {
        if (!ctx) return;
        built ??= build();
        const n = built, t = ctx.currentTime, k = 0.06;
        if (!state || state.speed < 0.3) { n.master.gain.setTargetAtTime(0, t, 0.08); return; }
        const where = place(state.at, 4);
        const speed = state.speed, grip = smooth(-5, -12.5, state.at[2]), reach = where.gain;
        const gutter = state.gutter ? 1 : 0;
        const level = (0.55 + 1.6 * grip) * clamp(speed / 8.5, 0.4, 1.3) * (1 + 0.5 * gutter);
        n.master.gain.setTargetAtTime(reach, t, k);
        n.pan.pan.setTargetAtTime(where.pan, t, k);
        n.air.frequency.setTargetAtTime(where.cutoff, t, k);
        n.rumble.frequency.setTargetAtTime((gutter ? 110 : 160) + speed * 26, t, k);
        n.rumble.Q.setTargetAtTime(gutter ? 3 : 0.9, t, k);
        n.am.gain.setTargetAtTime(level, t, k);
        n.lfo.frequency.setTargetAtTime(speed / 0.108 / (2 * Math.PI), t, k);
        n.depth.gain.setTargetAtTime(level * 0.45, t, k);
        n.hissGain.gain.setTargetAtTime(gutter ? 0 : (0.09 + 0.06 * (1 - grip)) * clamp(speed / 8.5, 0.3, 1.3), t, k);
        n.hiss.frequency.setTargetAtTime(900 + speed * 90, t, k);
        n.bodyGain.gain.setTargetAtTime(level * (gutter ? 0.5 : 0.28), t, k);
      },
    };
  }

  return {
    rollVoice, listen,
    /** The gain of a sound at `at` that is full at `ref` meters, for sounds made elsewhere (footsteps, machinery). */
    gainAt: (at, ref = 3) => place(at, ref).gain,
    /** The ball drops onto the boards at the foul line. */
    land(speed, { at } = {}) { strike(MODES.land, { level: 0.7 * sized(speed, 3), at, ref: 6, thump: 0.8, click: 0.15, pitch: 0.9 }); },
    /** The ball meets a pin: the weight of it, and the crack. */
    ballPin(speed, { at } = {}) { strike(MODES.ballPin, { level: 0.8 * sized(speed, 7), at, ref: 20, thump: 0.7, click: 0.4, pitch: rnd(0.85, 1.1) }); },
    /** Pin on pin: wood on wood, a different pitch every time. */
    pin(speed, { at } = {}) { strike(MODES.pin, { level: 0.6 * sized(speed, 4), at, ref: 15, click: 0.3, pitch: rnd(0.88, 1.22) }); },
    /** A pin hits the boards of the deck. */
    pinFloor(speed, { at } = {}) { strike(MODES.floor, { level: 0.7 * sized(speed, 3), at, ref: 9, click: 0.15, pitch: rnd(0.9, 1.15) }); },
    /** A pin hits the kickback or the back wall. */
    wall(speed, { at } = {}) { strike(MODES.wall, { level: 0.7 * sized(speed, 4), at, ref: 11, click: 0.12, pitch: rnd(0.9, 1.1), thump: 0.25 }); },
    /** Into the pit: the cushion's dull thump, and the clatter of whatever is already down there. */
    pit(what = 'pin', { at } = {}) {
      strike([[110, 1, 0.2], [240, 0.5, 0.12]], { level: what === 'ball' ? 1 : 0.55, at, ref: 12, thump: what === 'ball' ? 0.9 : 0.4, click: 0.06, pitch: what === 'ball' ? 0.8 : 1 });
      if (what === 'pin') setTimeout(() => strike(MODES.floor, { level: 0.35, at, ref: 8, click: 0.1, pitch: rnd(0.8, 1) }), rnd(60, 160));
    },
    /** The ball leaves the lane for the gutter. */
    gutter({ at } = {}) { strike([[95, 1, 0.16], [210, 0.6, 0.1]], { level: 0.8, at, ref: 6, thump: 0.6, click: 0.1, pitch: 0.8 }); },
  };
}
