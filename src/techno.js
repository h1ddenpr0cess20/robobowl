/**
 * Robotic techno, synthesized: a four-on-the-floor kick, claps, hats, an acid bass, a robot-vowel stab, an arpeggio and a
 * pad, in eight-bar phrases with a breakdown and a build. It is made on any Web Audio context (`ctx`, into the `bus` gain
 * node, with the engine's `noise` buffer), so it can also be rendered offline for tests. `beatAt()` is the beat clock the
 * lights and the dances keep.
 */
const NOTE = (n) => 440 * 2 ** ((n - 69) / 12);

/** A minor, four chords of two bars: Am F G Em (roots as semitones from A). */
const ROOTS = [0, -4, -2, -5];
const MINOR = [0, 3, 7, 10];
const BASS_STEPS = [0, 0, 12, 0, 0, 3, 0, 7, 0, 0, 12, 0, 10, 0, 7, 3]; // per sixteenth, semitones above the root; null = rest
const BASS_ON = [1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0];
const ARP = [0, 1, 2, 3, 2, 1, 2, 3];
const STAB_AT = [3, 7, 11, 14];
const LOOKAHEAD = 0.5;

export function createTechno(ctx, bus, noise) {
  let timer = null, state = null;

  // One effects chain shared by the arp and the stab: a dotted-eighth echo.
  const echo = ctx.createDelay(2);
  const echoFeed = ctx.createGain();
  const echoOut = ctx.createGain();
  echoFeed.gain.value = 0.38; echoOut.gain.value = 0.5;
  echo.connect(echoFeed).connect(echo);
  echo.connect(echoOut).connect(bus);
  const dry = ctx.createGain();
  dry.connect(bus); dry.connect(echo);

  const env = (g, t, peak, attack, release) => {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + release);
  };
  const osc = (type, freq, t, len, to = null) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    return o;
  };
  const hiss = (t, len) => {
    const s = ctx.createBufferSource();
    s.buffer = noise;
    s.start(t, Math.random() * 1.5);
    s.stop(t + len + 0.05);
    return s;
  };

  const kick = (t, level = 1) => {
    const o = osc('sine', 165, t, 0.16, 46), g = ctx.createGain();
    env(g, t, 0.95 * level, 0.003, 0.3);
    o.connect(g).connect(bus);
    o.start(t); o.stop(t + 0.4);
    const c = hiss(t, 0.02), cg = ctx.createGain(), cf = ctx.createBiquadFilter();
    cf.type = 'highpass'; cf.frequency.value = 3000;
    env(cg, t, 0.18 * level, 0.001, 0.02);
    c.connect(cf).connect(cg).connect(bus);
  };
  const clap = (t, level = 1) => {
    for (const d of [0, 0.011, 0.024]) {
      const s = hiss(t + d, 0.12), f = ctx.createBiquadFilter(), g = ctx.createGain();
      f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 0.9;
      env(g, t + d, 0.22 * level, 0.002, d === 0.024 ? 0.16 : 0.03);
      s.connect(f).connect(g).connect(bus);
    }
  };
  const hat = (t, open, level = 1) => {
    const s = hiss(t, open ? 0.2 : 0.05), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'highpass'; f.frequency.value = open ? 7000 : 9000;
    env(g, t, (open ? 0.14 : 0.08) * level, 0.002, open ? 0.15 : 0.04);
    s.connect(f).connect(g).connect(bus);
  };
  /** The acid bass: a saw through a resonant low-pass that snaps open and shuts. */
  const bass = (t, midi, len, open = 1) => {
    const o = osc('sawtooth', NOTE(midi), t, len), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'lowpass'; f.Q.value = 9;
    f.frequency.setValueAtTime(250 + 2200 * open, t);
    f.frequency.exponentialRampToValueAtTime(140, t + len);
    env(g, t, 0.3, 0.004, len);
    o.connect(f).connect(g).connect(bus);
    o.start(t); o.stop(t + len + 0.06);
  };
  /** The robot voice: a saw through two formant filters, an "oh" you could almost understand. */
  const stab = (t, midi, len, vowel) => {
    const o = osc('sawtooth', NOTE(midi), t, len), g = ctx.createGain();
    env(g, t, 0.16, 0.006, len);
    for (const [freq, q, gain] of vowel) {
      const f = ctx.createBiquadFilter(), v = ctx.createGain();
      f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; v.gain.value = gain;
      o.connect(f).connect(v).connect(g);
    }
    g.connect(dry);
    o.start(t); o.stop(t + len + 0.06);
  };
  const arp = (t, midi, len, level = 1) => {
    const o = osc('square', NOTE(midi), t, len), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'lowpass'; f.frequency.setValueAtTime(3800, t); f.frequency.exponentialRampToValueAtTime(900, t + len);
    env(g, t, 0.055 * level, 0.003, len);
    o.connect(f).connect(g).connect(dry);
    o.start(t); o.stop(t + len + 0.05);
  };
  const pad = (t, notes, len, level = 1) => {
    for (const n of notes) for (const d of [-7, 7]) {
      const o = osc('sawtooth', NOTE(n), t, len), f = ctx.createBiquadFilter(), g = ctx.createGain();
      o.detune.value = d;
      f.type = 'lowpass'; f.frequency.setValueAtTime(500, t); f.frequency.linearRampToValueAtTime(1800, t + len * 0.8);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.022 * level, t + len * 0.4);
      g.gain.linearRampToValueAtTime(0.0001, t + len);
      o.connect(f).connect(g).connect(bus);
      o.start(t); o.stop(t + len + 0.05);
    }
  };
  const riser = (t, len) => {
    const s = hiss(t, len), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'bandpass'; f.Q.value = 2.5;
    f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(7000, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.2, t + len);
    s.connect(f).connect(g).connect(bus);
  };

  const VOWELS = [[[620, 8, 1], [1100, 10, 0.6]], [[330, 8, 1], [2300, 12, 0.5]]]; // "oh", "ee"

  /** One bar: `bar` counts from 0; every eighth bar is a breakdown, with a riser into the drop. */
  function playBar(tempo, bar, when) {
    const sixteenth = 60 / tempo / 4;
    const phrase = bar % 8, chord = Math.floor((bar % 8) / 2), root = 33 + ROOTS[chord];
    const breakdown = phrase === 7;
    const intro = bar < 2;
    for (let i = 0; i < 16; i++) {
      const t = when + i * sixteenth;
      const beat = i % 4 === 0;
      if (!breakdown && beat) kick(t, intro ? 0.85 : 1);
      if (!breakdown && !intro && (i === 4 || i === 12)) clap(t);
      if (!breakdown && i % 4 === 2) hat(t, true);
      if (!intro && !breakdown && i % 2 === 1) hat(t, false, 0.8);
      if (!breakdown && i % 4 === 3 && bar % 2 === 1) hat(t, false, 0.5);
      if (!breakdown && BASS_ON[i] && !intro) bass(t, root + BASS_STEPS[i], sixteenth * 1.6, 0.4 + 0.6 * Math.abs(Math.sin((bar * 16 + i) / 24)));
      if (!intro || bar === 1) {
        const note = root + 24 + MINOR[ARP[i % 8] % 4] + (i % 8 > 3 ? 12 : 0);
        arp(t, note, sixteenth * 0.9, breakdown ? 1.4 : phrase >= 4 ? 1 : 0.7);
      }
      if (STAB_AT.includes(i) && phrase >= 2 && !breakdown) stab(t, root + 36 + (i === 14 ? 3 : 0), sixteenth * 1.4, VOWELS[(i + bar) % 2]);
    }
    if (bar % 2 === 0) pad(when, [root + 24, root + 27, root + 31], sixteenth * 32, breakdown ? 1.6 : 1);
    if (breakdown) { riser(when, sixteenth * 16); kick(when + sixteenth * 15.5, 0.8); }
  }

  return {
    /** Plays from now on, a bar at a time, scheduled ahead of the clock so a slow frame cannot stutter it. */
    start(tempo) {
      this.stop();
      const barLength = (60 / tempo) * 4;
      const t0 = ctx.currentTime + 0.12;
      state = { tempo, t0, bar: 0 };
      const fill = () => {
        const now = ctx.currentTime;
        const behind = Math.floor((now - t0) / barLength) + 1;
        if (state.bar < behind) state.bar = behind;
        while (t0 + state.bar * barLength < now + LOOKAHEAD) {
          try { playBar(tempo, state.bar, t0 + state.bar * barLength); } catch (e) { console.warn('techno: bar', state.bar, e); }
          state.bar++;
        }
      };
      fill();
      timer = setInterval(fill, 200);
    },
    stop() { if (timer) clearInterval(timer); timer = null; state = null; },
    get playing() { return state !== null; },
    /** How many beats from the downbeat the music is now (null when it is not playing). */
    beatAt(now = ctx.currentTime) { return state ? ((now - state.t0) * state.tempo) / 60 : null; },
    /** `bars` bars at once from time 0, for rendering offline. */
    render(tempo, bars) {
      for (let b = 0; b < bars; b++) playBar(tempo, b, 0.05 + b * (60 / tempo) * 4);
    },
  };
}
