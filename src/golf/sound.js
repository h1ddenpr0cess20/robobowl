/**
 * The sounds of the course, made with Web Audio like the alley's own (no samples): the putt, the ball off a rail, a bumper or a
 * windmill's arm, dropping into the cup, a splash in the slime, a wormhole, and the blows and the bell of a fight. Every one takes
 * a `vol` (0 to 1): far things are quiet. The robots' steps and servos are the alley's own (sfx.js).
 */
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createGolfSound(audio) {
  const live = (v) => v > 0.02;
  return {
    /** The club meets the ball: a short hard click and a low tock. */
    putt(vol = 1, power = 0.5) {
      if (!live(vol)) return;
      audio.burst({ length: 0.03, type: 'bandpass', freq: 2600, q: 2.4, gain: (0.22 + 0.25 * power) * vol });
      audio.tone({ freq: 460, to: 250, length: 0.07, gain: 0.2 * vol, type: 'triangle' });
    },
    /** The ball off a rail: a small wooden tick, louder the harder it hit. */
    wall(vol = 1, speed = 1) {
      const v = vol * clamp(speed * 0.35, 0.08, 1);
      if (!live(v)) return;
      audio.tone({ freq: rnd(880, 1250), to: 520, length: 0.045, gain: 0.2 * v, type: 'triangle' });
      audio.burst({ length: 0.02, type: 'bandpass', freq: rnd(2200, 3400), q: 2, gain: 0.1 * v });
    },
    /** A bumper kicks it back: a springy boing. */
    bumper(vol = 1, speed = 1) {
      const v = vol * clamp(speed * 0.4, 0.15, 1);
      if (!live(v)) return;
      audio.tone({ freq: rnd(520, 640), to: rnd(900, 1100), length: 0.11, gain: 0.16 * v, type: 'sine' });
      audio.tone({ at: 0.02, freq: 1200, to: 700, length: 0.06, gain: 0.07 * v, type: 'square' });
    },
    /** A windmill arm: a dull knock. */
    blade(vol = 1, speed = 1) {
      const v = vol * clamp(speed * 0.4, 0.15, 1);
      if (!live(v)) return;
      audio.tone({ freq: 240, to: 130, length: 0.09, gain: 0.26 * v, type: 'triangle' });
      audio.burst({ length: 0.05, type: 'lowpass', freq: 900, gain: 0.14 * v });
    },
    /** Into the cup: a rattle, then a plink. */
    cup(vol = 1) {
      if (!live(vol)) return;
      audio.tone({ freq: 190, to: 120, length: 0.18, gain: 0.26 * vol, type: 'triangle' });
      for (let i = 0; i < 4; i++) audio.tone({ at: 0.03 + i * 0.05, freq: rnd(1500, 2400), to: 900, length: 0.03, gain: 0.07 * vol, type: 'triangle' });
      audio.tone({ at: 0.26, freq: 1320, length: 0.2, gain: 0.1 * vol, type: 'sine' });
    },
    /** Over the cup too fast: a tick as the ball skips the lip. */
    lip(vol = 1) { if (live(vol)) audio.tone({ freq: 1500, to: 900, length: 0.03, gain: 0.1 * vol, type: 'square' }); },
    /** Into the slime: a splash. */
    water(vol = 1) {
      if (!live(vol)) return;
      audio.burst({ length: 0.5, type: 'bandpass', freq: 700, sweep: 300, q: 0.7, gain: 0.3 * vol });
      audio.tone({ freq: 420, to: 140, length: 0.22, gain: 0.14 * vol, type: 'sine' });
    },
    /** A wormhole: a rising whoosh. */
    portal(vol = 1) {
      if (!live(vol)) return;
      audio.burst({ length: 0.55, type: 'bandpass', freq: 300, sweep: 2600, q: 1.1, gain: 0.26 * vol });
      audio.tone({ freq: 220, to: 1100, length: 0.5, gain: 0.08 * vol, type: 'sawtooth', vibrato: 12 });
    },
    /** A putter dropped on the floor. */
    drop(vol = 1) {
      if (!live(vol)) return;
      audio.burst({ length: 0.12, type: 'bandpass', freq: 1800, q: 1.2, gain: 0.2 * vol });
      audio.tone({ freq: 700, to: 300, length: 0.1, gain: 0.1 * vol, type: 'triangle' });
      audio.tone({ at: 0.09, freq: 900, to: 400, length: 0.07, gain: 0.07 * vol, type: 'triangle' });
    },
    /** A blow that lands: a thud of metal. */
    punch(vol = 1, heavy = 0.5) {
      if (!live(vol)) return;
      audio.tone({ freq: 110, to: 48, length: 0.16, gain: (0.3 + 0.2 * heavy) * vol, type: 'square' });
      audio.burst({ length: 0.07, type: 'lowpass', freq: 1400, gain: 0.26 * vol });
      audio.tone({ at: 0.01, freq: 520, to: 260, length: 0.06, gain: 0.1 * vol, type: 'sawtooth' });
    },
    /** A blow blocked: a clang. */
    block(vol = 1) {
      if (!live(vol)) return;
      audio.tone({ freq: 880, to: 700, length: 0.18, gain: 0.14 * vol, type: 'square' });
      audio.tone({ freq: 1320, to: 1180, length: 0.14, gain: 0.08 * vol, type: 'triangle' });
    },
    /** The bell at a knockout. */
    bell(vol = 1) {
      if (!live(vol)) return;
      for (let i = 0; i < 3; i++) {
        audio.tone({ at: i * 0.32, freq: 880, length: 0.5, gain: 0.2 * vol, type: 'sine' });
        audio.tone({ at: i * 0.32, freq: 1760, length: 0.35, gain: 0.07 * vol, type: 'sine' });
      }
    },
    /** A hole in one, a birdie. */
    fanfare(vol = 1) {
      if (!live(vol)) return;
      audio.jingle([76, 79, 83, 88, 91], { type: 'square', gain: 0.1 * vol, length: 0.12 });
    },
  };
}
