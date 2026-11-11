export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const damp = (rate, dt) => 1 - Math.exp(-rate * dt);
export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = (xs) => xs[Math.floor(Math.random() * xs.length)];

/** The alley's tempo in beats per minute: the music, the lights and the dances keep it. (The dances are written at 120.) */
export const TEMPO = 126;
