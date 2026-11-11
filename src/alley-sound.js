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
import { shapedNoiseBuffer } from './spectral-noise.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/**
 * [frequency Hz, level, decay s] of the resonances of each kind of knock. Tuned against recordings of real strikes and spares:
 * a pin is a hollow wooden "tock" with nearly all its energy between 250 Hz and 1.3 kHz and almost none above 1.6 kHz (the rings
 * I first tried at 2 to 3 kHz are what a plastic or glass tink sounds like). The ball adds a heavy thump below 300 Hz.
 */
const MODES = {
  pin: [[270, 0.7, 0.07], [640, 1, 0.055], [930, 0.85, 0.045], [1280, 0.55, 0.035]],
  floor: [[170, 0.7, 0.1], [330, 1, 0.08], [640, 0.7, 0.06]],
  ballPin: [[250, 1, 0.14], [420, 0.7, 0.1], [800, 0.9, 0.08], [1000, 0.8, 0.07]],
  wall: [[150, 0.7, 0.1], [330, 1, 0.07], [700, 0.5, 0.05]],
  land: [[130, 1, 0.22], [310, 0.5, 0.13], [720, 0.25, 0.07]],
};

/**
 * Spectra measured from a recording of a real ball and ten pins on a wooden lane, as third-octave band levels in dB below the
 * strongest band. The roll before the impact is a low rumble, nearly all of it below 400 Hz (the real ball's loudest bands are
 * 160 to 320 Hz, and there is next to nothing above 1.6 kHz). The roar after the impact is broad and mid-heavy, strongest from
 * 400 Hz to 1.3 kHz, rolling off gently above 1.6 kHz with a little air at the top. (Both are noise with these spectra: see
 * spectral-noise.js.)
 */
const ROLL_BANDS = [[63, -15], [79, -7], [100, -6], [126, -5], [159, -1], [200, -2], [252, 0], [318, -2], [400, -6], [504, -10], [635, -14], [800, -20], [1008, -17], [1270, -19], [1600, -23], [2016, -27], [2540, -30], [3200, -29], [4032, -31], [5080, -29], [6400, -33], [8064, -30], [10160, -28], [12801, -34]];
const PILE_BANDS = [[63, -19], [79, -16], [100, -12], [126, -7], [159, -5], [200, -7], [252, -5], [318, -2], [400, -1], [504, -3], [635, 0], [800, -4], [1008, -2], [1270, 0], [1600, -8], [2016, -7], [2540, -9], [3200, -11], [4032, -13], [5080, -15], [6400, -11], [8064, -12], [10160, -7], [12801, -9]];

export function createAlleySound(audio) {
  let ctx = null, out = null, room = null, noise = null, rollNoise = null, pileNoise = null;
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
    rollNoise = shapedNoiseBuffer(ctx, ROLL_BANDS);
    pileNoise = shapedNoiseBuffer(ctx, PILE_BANDS);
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
      s.buffer = noise; f.type = 'bandpass'; f.frequency.value = 1000 * pitch; f.Q.value = 0.7;
      g.gain.setValueAtTime(click, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
      s.connect(f).connect(g).connect(bus);
      s.start(t, Math.random() * 1.5); s.stop(t + 0.05);
    }
    if (thump > 0) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(210 * pitch, t); o.frequency.exponentialRampToValueAtTime(85, t + 0.12);
      g.gain.setValueAtTime(thump, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
      o.connect(g).connect(bus);
      o.start(t); o.stop(t + 0.2);
      longest = Math.max(longest, 0.2);
    }
    setTimeout(() => { live--; }, (longest + 0.1 + where.delay) * 1000);
  }

  const loud = (speed, top) => clamp(speed / top, 0.08, 1);
  const sized = (speed, top) => 0.35 + 0.65 * loud(speed, top); // a soft knock is quieter, not silent

  /** The ball's rolling voice: one per ball that can be heard. `set` it every frame; `set(null)` quiets it. */
  function rollVoice() {
    let built = null;
    const build = () => {
      const pan = ctx.createStereoPanner(), master = ctx.createGain(), air = ctx.createBiquadFilter();
      master.gain.value = 0;
      air.type = 'lowpass'; air.frequency.value = 18000; air.Q.value = 0.5;
      pan.connect(air).connect(master).connect(out);
      // The boards under the ball: noise with the spectrum of a real ball rolling, a touch faster or slower with its speed.
      const src = ctx.createBufferSource(), am = ctx.createGain(), hollow = ctx.createBiquadFilter();
      src.buffer = rollNoise; src.loop = true; src.start(0, Math.random() * rollNoise.duration);
      am.gain.value = 0;
      hollow.type = 'peaking'; hollow.frequency.value = 140; hollow.Q.value = 1.4; hollow.gain.value = 0; // the gutter's hollow ring
      src.connect(hollow).connect(am).connect(pan);
      // The ball's spin: a slow tremble in the rumble, at the rate the ball is turning.
      const lfo = ctx.createOscillator(), depth = ctx.createGain();
      lfo.frequency.value = 12; depth.gain.value = 0;
      lfo.connect(depth).connect(am.gain); lfo.start();
      return { pan, master, air, src, am, lfo, depth, hollow };
    };
    return {
      /** `state`: { speed (m/s), at: [x, y, z] where the ball is, gutter } or null for silence. */
      set(state) {
        if (!ctx) return;
        built ??= build();
        const n = built, t = ctx.currentTime, k = 0.06;
        if (!state || state.speed < 0.3) { n.master.gain.setTargetAtTime(0, t, 0.08); return; }
        const where = place(state.at, 4);
        const speed = state.speed, grip = smooth(-5, -12.5, state.at[2]), gutter = state.gutter ? 1 : 0;
        // It grows as the ball grips the dry boards; louder in the gutter.
        // (The real ball's rumble sits about 18 dB under the roar of the pins.)
        const level = (0.08 + 0.1 * grip) * clamp(speed / 8.5, 0.4, 1.3) * (1 + 0.35 * gutter);
        n.master.gain.setTargetAtTime(where.gain, t, k);
        n.pan.pan.setTargetAtTime(where.pan, t, k);
        n.air.frequency.setTargetAtTime(where.cutoff, t, k);
        n.am.gain.setTargetAtTime(level, t, k);
        n.src.playbackRate.setTargetAtTime(0.82 + 0.3 * clamp(speed / 8.5, 0, 1.3), t, k);
        n.hollow.gain.setTargetAtTime(gutter ? 7 : 0, t, k);
        n.lfo.frequency.setTargetAtTime(speed / 0.108 / (2 * Math.PI), t, k);
        n.depth.gain.setTargetAtTime(level * 0.4, t, k);
      },
    };
  }

  /**
   * The roar of pins going over, sliding and piling into each other: one per lane. `set({ activity, at })` every frame with how
   * much is going on (0 for none, about 25 for a strike's first moments; the roar holds its level once much is going on, as the real one does) and where; `set(null)` quiets it. It is noise shaped to
   * the spectrum of a real strike, fluttering as many separate collisions do.
   */
  function pileVoice() {
    let built = null;
    const build = () => {
      const loopOf = (buffer) => { const src = ctx.createBufferSource(); src.buffer = buffer; src.loop = true; src.start(0, Math.random() * buffer.duration); return src; };
      const pan = ctx.createStereoPanner(), master = ctx.createGain(), air = ctx.createBiquadFilter(), am = ctx.createGain();
      master.gain.value = 0; am.gain.value = 0.5;
      air.type = 'lowpass'; air.frequency.value = 18000; air.Q.value = 0.5;
      am.connect(pan); pan.connect(air).connect(master).connect(out);
      if (room) { const send = ctx.createGain(); send.gain.value = 0.3; master.connect(send).connect(room); }
      loopOf(pileNoise).connect(am);
      // The flutter: separate collisions make the level jump about, at tens of times a second.
      const lp = ctx.createBiquadFilter(), depth = ctx.createGain();
      lp.type = 'lowpass'; lp.frequency.value = 38; depth.gain.value = 0.32;
      loopOf(noise).connect(lp).connect(depth).connect(am.gain);
      return { pan, master, air };
    };
    return {
      set(state) {
        if (!ctx) return;
        const active = state && state.activity > 0.5;
        if (!built) { if (!active) return; built = build(); }
        const n = built, t = ctx.currentTime;
        if (!active) { n.master.gain.setTargetAtTime(0, t, 0.12); return; }
        const where = place(state.at, 20);
        // Quick to come up, slower to die away; louder the more is going on.
        const level = clamp(state.activity / 9, 0, 1) ** 0.6;
        n.master.gain.setTargetAtTime(level * where.gain * 0.9, t, level > 0.3 ? 0.03 : 0.15);
        n.pan.pan.setTargetAtTime(where.pan, t, 0.06);
        n.air.frequency.setTargetAtTime(where.cutoff, t, 0.06);
      },
    };
  }

  return {
    rollVoice, pileVoice, listen,
    /** The gain of a sound at `at` that is full at `ref` meters, for sounds made elsewhere (footsteps, machinery). */
    gainAt: (at, ref = 3) => place(at, ref).gain,
    /** The ball drops onto the boards at the foul line. */
    land(speed, { at } = {}) { strike(MODES.land, { level: 0.7 * sized(speed, 3), at, ref: 6, thump: 0.3, click: 0.15, pitch: 0.9 }); },
    /** The ball meets a pin: the weight of it, and the crack. */
    ballPin(speed, { at } = {}) { strike(MODES.ballPin, { level: 1.0 * sized(speed, 7), at, ref: 20, thump: 0.22, click: 0.25, pitch: rnd(0.9, 1.05) }); },
    /** Pin on pin: wood on wood, a different pitch every time. */
    pin(speed, { at } = {}) { strike(MODES.pin, { level: 0.5 * sized(speed, 4), at, ref: 15, click: 0.2, pitch: rnd(0.9, 1.15) }); },
    /** A pin hits the boards of the deck. */
    pinFloor(speed, { at } = {}) { strike(MODES.floor, { level: 0.5 * sized(speed, 3), at, ref: 9, click: 0.15, pitch: rnd(0.9, 1.15) }); },
    /** A pin hits the kickback or the back wall. */
    wall(speed, { at } = {}) { strike(MODES.wall, { level: 0.7 * sized(speed, 4), at, ref: 11, click: 0.12, pitch: rnd(0.9, 1.1), thump: 0.06 }); },
    /** Into the pit: the cushion's dull thump, and the clatter of whatever is already down there. */
    pit(what = 'pin', { at } = {}) {
      strike([[180, 0.7, 0.14], [420, 1, 0.1], [800, 0.6, 0.07]], { level: what === 'ball' ? 0.9 : 0.45, at, ref: 12, thump: what === 'ball' ? 0.2 : 0.08, click: 0.06, pitch: what === 'ball' ? 0.8 : 1 });
      if (what === 'pin') setTimeout(() => strike(MODES.floor, { level: 0.35, at, ref: 8, click: 0.1, pitch: rnd(0.8, 1) }), rnd(60, 160));
    },
    /** The ball leaves the lane for the gutter. */
    gutter({ at } = {}) { strike([[150, 1, 0.14], [330, 0.8, 0.1], [700, 0.4, 0.06]], { level: 0.7, at, ref: 6, thump: 0.15, click: 0.1, pitch: 0.9 }); },
  };
}
