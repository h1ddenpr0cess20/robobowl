/** The alley's sounds, made with Web Audio (the engine's `audio`): no samples. `vol` is 0..1 (far lanes are quiet). */
export function createSfx(audio) {
  let rollLoop = null;
  audio.onWake((a) => {
    rollLoop = a.loop({ filters: [{ type: 'bandpass', freq: 220 }, { type: 'lowpass', freq: 900 }] });
  });
  const hit = (vol, f) => (vol <= 0.02 ? false : f(vol));
  return {
    /** The ball's rumble down the boards: `speed` m/s (0 when it is not rolling), `gutter` makes it hollower. */
    roll(speed, { gutter = false, vol = 1 } = {}) {
      rollLoop?.set({ gain: speed > 0.1 ? Math.min(0.28, 0.02 + speed * 0.026) * vol : 0, filter: (gutter ? 90 : 140) + speed * 70 });
    },
    land(speed, vol = 1) {
      hit(vol, () => {
        const k = Math.min(1, speed / 3);
        audio.tone({ freq: 90, to: 45, length: 0.22, gain: 0.5 * k * vol, type: 'sine' });
        audio.burst({ length: 0.12, freq: 600, gain: 0.35 * k * vol });
      });
    },
    ballPin(speed, vol = 1) {
      hit(vol, () => {
        const k = Math.min(1, speed / 7);
        audio.burst({ length: 0.16, type: 'bandpass', freq: 1800 + Math.random() * 600, q: 1.5, gain: 0.5 * k * vol });
        audio.tone({ freq: 220 + Math.random() * 60, to: 110, length: 0.14, gain: 0.35 * k * vol, type: 'triangle' });
      });
    },
    pin(speed, vol = 1) {
      hit(vol, () => {
        const k = Math.min(1, speed / 5);
        audio.burst({ length: 0.07 + Math.random() * 0.05, type: 'bandpass', freq: 2200 + Math.random() * 1800, q: 2, gain: 0.32 * k * vol });
        audio.tone({ freq: 700 + Math.random() * 500, to: 420, length: 0.05, gain: 0.1 * k * vol, type: 'square' });
      });
    },
    pinFloor(speed, vol = 1) {
      hit(vol, () => audio.burst({ length: 0.1, freq: 900, gain: Math.min(0.3, 0.1 * speed) * vol }));
    },
    gutter(vol = 1) { hit(vol, () => { audio.burst({ length: 0.5, freq: 260, sweep: 90, gain: 0.35 * vol }); audio.tone({ freq: 120, to: 70, length: 0.6, gain: 0.25 * vol, type: 'sine' }); }); },
    pit(vol = 1) { hit(vol, () => { audio.burst({ length: 0.4, freq: 500, sweep: 120, gain: 0.5 * vol }); audio.tone({ freq: 80, to: 40, length: 0.4, gain: 0.4 * vol }); }); },
    sweep(vol = 1) { hit(vol, () => audio.burst({ length: 1.4, type: 'bandpass', freq: 300, sweep: 700, q: 0.8, gain: 0.2 * vol })); },
    rack(vol = 1) { hit(vol, () => { audio.burst({ length: 0.08, freq: 3000, type: 'highpass', gain: 0.12 * vol }); audio.tone({ freq: 380, to: 300, length: 0.07, gain: 0.08 * vol, type: 'triangle' }); }); },
    click() { audio.tone({ freq: 880, to: 1100, length: 0.04, gain: 0.12, type: 'square' }); },
    tick() { audio.tone({ freq: 660, length: 0.025, gain: 0.05, type: 'square' }); },
    strike(vol = 1) {
      hit(vol, () => {
        audio.jingle([72, 76, 79, 84, 88], { type: 'square', gain: 0.1 * vol, length: 0.12 });
        audio.burst({ length: 1.6, type: 'bandpass', freq: 1200, sweep: 2600, q: 0.6, gain: 0.35 * vol }); // the crowd
      });
    },
    spare(vol = 1) { hit(vol, () => { audio.jingle([72, 79, 84], { type: 'triangle', gain: 0.12 * vol, length: 0.14 }); audio.burst({ length: 1.0, type: 'bandpass', freq: 1000, sweep: 1800, q: 0.7, gain: 0.22 * vol }); }); },
    unlock() { audio.jingle([79, 83, 86, 91], { type: 'sine', gain: 0.14, length: 0.18 }); },
    miss() { audio.tone({ freq: 300, to: 160, length: 0.35, gain: 0.18, type: 'sawtooth' }); },
    over() { audio.jingle([60, 64, 67, 72, 76, 79], { type: 'triangle', gain: 0.14, length: 0.2 }); },
  };
}
