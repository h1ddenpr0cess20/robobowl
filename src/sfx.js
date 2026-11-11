import { createAlleySound } from './alley-sound.js';

/**
 * The alley's sounds, made with Web Audio (the engine's `audio`): no samples. Every one takes a `vol` (0 to 1, far lanes
 * are quiet). Pin sounds are throttled, so a strike is a crash and not a wall of noise.
 */
export function createSfx(audio) {
  let room = null;
  audio.onWake((a) => {
    // The room: a murmur of voices and the machines behind the pins.
    room = a.loop({ filters: [{ type: 'bandpass', freq: 520, q: 0.5 }, { type: 'lowpass', freq: 1300 }] });
    room.set({ gain: 0.03 });
  });

  const live = (vol) => vol > 0.02;
  const recent = new Map();
  /** Lets at most `n` of a sound through in any `ms`. */
  const room4 = (key, n, ms) => {
    const now = performance.now();
    const list = (recent.get(key) ?? []).filter((t) => now - t < ms);
    if (list.length >= n) { recent.set(key, list); return false; }
    list.push(now); recent.set(key, list);
    return true;
  };
  const rnd = (a, b) => a + Math.random() * (b - a);
  /** A bit of wood: a short bright knock, tuned a little differently each time. */
  const knock = (v, at = 0, pitch = 1) => {
    audio.burst({ at, length: 0.06, type: 'bandpass', freq: rnd(2400, 3800) * pitch, q: 2.2, gain: 0.34 * v });
    audio.tone({ at, freq: rnd(780, 1250) * pitch, to: 420 * pitch, length: 0.05, gain: 0.12 * v, type: 'triangle' });
  };

  const sfx = {
    // The ball and the pins: alley-sound.js.
    ...createAlleySound(audio),
    /** The sweep bar comes down and pushes the pins off the deck. */
    sweep(vol = 1) {
      if (!live(vol)) return;
      audio.tone({ freq: 140, to: 90, length: 0.12, gain: 0.35 * vol, type: 'square' });
      audio.burst({ at: 0.15, length: 1.4, type: 'bandpass', freq: 300, sweep: 700, q: 0.8, gain: 0.22 * vol });
    },
    /** The pinsetter: a whine of machinery, then the pins set down on the deck. */
    pinsetter(vol = 1) {
      if (!live(vol)) return;
      audio.tone({ freq: 160, to: 420, length: 0.7, gain: 0.17 * vol, type: 'sawtooth', vibrato: 6 });
      audio.tone({ at: 0.6, freq: 420, to: 150, length: 0.3, gain: 0.14 * vol, type: 'sawtooth' });
      audio.tone({ at: 0.9, freq: 90, to: 60, length: 0.15, gain: 0.3 * vol, type: 'square' });
    },
    rack(vol = 1) { if (live(vol) && room4('rack', 6, 200)) { knock(0.22 * vol, 0, 0.7); } },
    /** The ball comes back up the return and is lifted out. */
    pickup(vol = 1) {
      if (!live(vol)) return;
      audio.burst({ length: 0.7, type: 'bandpass', freq: 180, sweep: 320, q: 1, gain: 0.3 * vol });
      audio.tone({ at: 0.7, freq: 130, to: 70, length: 0.16, gain: 0.45 * vol, type: 'triangle' });
      knock(0.4 * vol, 0.72, 0.5);
    },
    /** A robot's footstep: a metal clank with a servo's whine in it. */
    step(vol = 1) {
      if (!live(vol)) return;
      audio.tone({ freq: rnd(150, 190), to: 85, length: 0.09, gain: 0.3 * vol, type: 'square' });
      audio.burst({ length: 0.05, type: 'highpass', freq: 3200, gain: 0.12 * vol });
      audio.tone({ at: 0.02, freq: rnd(500, 700), to: 380, length: 0.06, gain: 0.04 * vol, type: 'sawtooth' });
    },
    /** Actuators: a whine that climbs. */
    servo(vol = 1) {
      if (!live(vol)) return;
      audio.tone({ freq: 240, to: 560, length: 0.4, gain: 0.11 * vol, type: 'sawtooth', vibrato: 14 });
    },
    swing(vol = 1) {
      if (!live(vol)) return;
      audio.burst({ length: 0.34, type: 'bandpass', freq: 400, sweep: 1700, q: 0.9, gain: 0.32 * vol });
      audio.tone({ freq: 520, to: 180, length: 0.3, gain: 0.08 * vol, type: 'sawtooth' });
    },
    slide(vol = 1) {
      if (!live(vol)) return;
      audio.burst({ length: 0.4, type: 'highpass', freq: 3200, sweep: 1700, q: 1.2, gain: 0.16 * vol });
      audio.tone({ freq: 1750, to: 1300, length: 0.3, gain: 0.025 * vol, type: 'sine', vibrato: 30 });
    },
    release(vol = 1) {
      if (!live(vol)) return;
      audio.tone({ freq: 140, to: 70, length: 0.12, gain: 0.3 * vol, type: 'triangle' });
      audio.burst({ length: 0.08, freq: 500, gain: 0.2 * vol });
    },
    /** Applause: a swell of voices and a scatter of claps. */
    applause(vol = 1, seconds = 1.8) {
      if (!live(vol)) return;
      audio.burst({ length: seconds, type: 'bandpass', freq: 1400, q: 0.5, gain: 0.2 * vol });
      for (let i = 0; i < 38; i++) audio.burst({ at: rnd(0, seconds * 0.85), length: 0.03, type: 'highpass', freq: rnd(1800, 3400), gain: rnd(0.05, 0.13) * vol });
    },
    click() { audio.tone({ freq: 880, to: 1100, length: 0.04, gain: 0.12, type: 'square' }); },
    tick() { audio.tone({ freq: 660, length: 0.025, gain: 0.05, type: 'square' }); },
    strike(vol = 1) {
      if (!live(vol)) return;
      audio.jingle([72, 76, 79, 84, 88], { type: 'square', gain: 0.1 * vol, length: 0.12 });
      sfx.applause(vol, 2.4);
    },
    spare(vol = 1) {
      if (!live(vol)) return;
      audio.jingle([72, 79, 84], { type: 'triangle', gain: 0.12 * vol, length: 0.14 });
      sfx.applause(vol * 0.7, 1.4);
    },
    unlock() { audio.jingle([79, 83, 86, 91], { type: 'sine', gain: 0.14, length: 0.18 }); },
    miss() { audio.tone({ freq: 300, to: 160, length: 0.35, gain: 0.18, type: 'sawtooth' }); },
    over() { audio.jingle([60, 64, 67, 72, 76, 79], { type: 'triangle', gain: 0.14, length: 0.2 }); },
  };
  return sfx;
}
