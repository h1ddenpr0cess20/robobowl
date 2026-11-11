/**
 * The colors of the ball and the pins: palettes to unlock, and a custom one (color pickers, or a random harmony) once it is.
 * A ball palette is { base, swirl, accent, holes }, a pin palette { base, swirl, accent, stripe }.
 */
const at = (stat, value) => ({ stat, value });
const free = at('pins', 0);

const ballPalette = (id, name, base, swirl, accent, holes, req) => ({ id, name, base, swirl, accent, holes, req });
export const BALL_PALETTES = [
  ballPalette('lagoon', 'Lagoon', '#102b45', '#18b6b0', '#f3d16b', '#050d18', free),
  ballPalette('ember', 'Ember', '#35162f', '#ed5a47', '#ffd17b', '#11070f', at('pins', 40)),
  ballPalette('amethyst', 'Amethyst', '#211742', '#9d70e8', '#f4a8d4', '#0b0717', at('pins', 100)),
  ballPalette('jade', 'Jade', '#10352d', '#38b984', '#d9e978', '#04120d', at('pins', 200)),
  ballPalette('arctic', 'Arctic', '#173750', '#6fcde5', '#f4f0e9', '#07111a', at('pins', 350)),
  ballPalette('candy', 'Candy', '#491c50', '#ef65a6', '#ffce68', '#17091a', at('pins', 550)),
  ballPalette('nebula', 'Nebula', '#101b45', '#635cf0', '#43e0c0', '#060b1c', at('pins', 800)),
  ballPalette('tiger', 'Tiger', '#492b19', '#d98b3c', '#f5dca2', '#140d08', at('pins', 1100)),
  ballPalette('crimson', 'Crimson', '#3a0a14', '#e8283c', '#ffc9a0', '#12040a', at('pins', 1400)),
  ballPalette('ocean', 'Ocean', '#082a4a', '#2c9be0', '#bdf0ff', '#030f1c', at('pins', 1800)),
  ballPalette('lavender', 'Lavender', '#2a2150', '#b9a2ff', '#ffe6fb', '#0d0a20', at('pins', 2300)),
  ballPalette('emerald', 'Emerald', '#06301f', '#1fd07c', '#e9ffb3', '#02100a', at('pins', 2900)),
  ballPalette('obsidian', 'Obsidian', '#0a0a0f', '#2c2c3a', '#c7ccd8', '#000000', at('strikes', 12)),
  ballPalette('toxic', 'Toxic', '#0e2a12', '#7dff3a', '#f4ff7a', '#030a04', at('strikes', 24)),
  ballPalette('storm', 'Storm', '#161b26', '#6b7a99', '#e6eefc', '#05070c', at('strikes', 40)),
  ballPalette('volcano', 'Volcano', '#1a0a08', '#ff5a1f', '#ffd24a', '#070303', at('strikes', 60)),
  ballPalette('neon', 'Neon', '#0d0521', '#ff2fd0', '#2ff3ff', '#04010d', at('strikes', 85)),
  ballPalette('sunset', 'Sunset', '#3a0f36', '#ff6a3a', '#ffe27a', '#12040f', at('spares', 20)),
  ballPalette('sakura', 'Sakura', '#3b1630', '#ff9ac6', '#fff0f6', '#14060f', at('spares', 40)),
  ballPalette('rosegold', 'Rose gold', '#3a1f26', '#e6a08f', '#fff1d6', '#140a0d', at('spares', 65)),
  ballPalette('royal', 'Royal', '#14134a', '#c8a13a', '#fff1b5', '#05051c', at('best', 200)),
  ballPalette('aurora', 'Aurora', '#06152e', '#33f0b4', '#c9a2ff', '#02080f', at('best', 250)),
  ballPalette('galaxy', 'Galaxy', '#0a0620', '#7a3bff', '#ff8be0', '#030110', at('games', 15)),
  ballPalette('glacier', 'Glacier', '#12324a', '#a8e6ff', '#ffffff', '#06141f', at('games', 30)),
  ballPalette('concrete', 'Concrete', '#2b2b2e', '#7a7a80', '#d4d4d8', '#0a0a0b', at('gutters', 15)),
  ballPalette('goldrush', 'Gold rush', '#2a1d05', '#f0b429', '#fff2b0', '#0e0802', at('turkeys', 8)),
  { id: 'custom', name: 'Custom colors', custom: true, req: at('strikes', 30) },
];

const pinPalette = (id, name, base, swirl, accent, stripe, req) => ({ id, name, base, swirl, accent, stripe, req });
export const PIN_PALETTES = [
  pinPalette('regulation', 'Regulation', '#f3f0e8', '#d9d5cb', '#fffdf6', '#c51d2c', free),
  pinPalette('azure', 'Azure stripe', '#f1f3f5', '#cfd8e2', '#ffffff', '#1f5fd0', at('pins', 60)),
  pinPalette('noir', 'Noir & gold', '#17171c', '#34343e', '#8a8a99', '#d8a93a', at('pins', 160)),
  pinPalette('bubblegum', 'Bubblegum', '#ffd1e2', '#ff8fb8', '#fff2f8', '#6a2cd6', at('pins', 320)),
  pinPalette('mint', 'Mint', '#d6f5e6', '#8ee0b8', '#f2fff9', '#0f6a52', at('pins', 520)),
  pinPalette('tangerine', 'Tangerine', '#ffb25a', '#e8741a', '#ffe6bf', '#2a1a12', at('pins', 760)),
  pinPalette('cobalt', 'Cobalt', '#1d3f9a', '#2f63d8', '#9fc0ff', '#f4f1e6', at('pins', 1050)),
  pinPalette('forest', 'Forest', '#1d4a2c', '#2f7a47', '#a5e3b4', '#f0e6c8', at('pins', 1400)),
  pinPalette('sunburst', 'Sunburst', '#ffe16a', '#ffc21f', '#fff6c4', '#c2271d', at('pins', 1800)),
  pinPalette('grape', 'Grape', '#4a2a7a', '#7a4fc2', '#d9c2ff', '#ffd23f', at('pins', 2300)),
  pinPalette('ice', 'Ice', '#e3f4ff', '#b7dcf5', '#ffffff', '#2a86c9', at('pins', 2900)),
  pinPalette('lime', 'Lime', '#caff4a', '#7fe01f', '#f6ffd0', '#101810', at('spares', 30)),
  pinPalette('rose', 'Rose', '#ffc3cf', '#ff8fa6', '#fff0f3', '#8a1f3d', at('spares', 15)),
  pinPalette('graphite', 'Graphite', '#33353b', '#555861', '#aeb3be', '#ff5a3c', at('strikes', 15)),
  pinPalette('crimson', 'Crimson', '#b3202a', '#d83b47', '#ffb8bd', '#f6f1e6', at('strikes', 30)),
  pinPalette('teal', 'Teal', '#0e6f78', '#19a3ad', '#a8f0f5', '#ffe5a0', at('strikes', 50)),
  pinPalette('candycane', 'Candy cane', '#fbf6f0', '#ffd9de', '#ffffff', '#e3202f', at('strikes', 75)),
  pinPalette('pumpkin', 'Pumpkin', '#ff8a1f', '#d96a0d', '#ffd9a3', '#1b1209', at('games', 8)),
  pinPalette('chrome', 'Chrome', '#c8ccd4', '#e9ecf1', '#ffffff', '#44495a', at('games', 20)),
  pinPalette('vapor', 'Vapor', '#b9a2ff', '#6ee7ff', '#fff2fb', '#ff4fa8', at('best', 175)),
  pinPalette('gold', 'Gold leaf', '#e6b64a', '#f6d97a', '#fff5cc', '#2a1a05', at('best', 225)),
  pinPalette('hazard', 'Hazard', '#ffd400', '#e6b800', '#fff6a0', '#111111', at('gutters', 10)),
  { id: 'custom', name: 'Custom colors', custom: true, req: at('spares', 40) },
];


export const DEFAULT_CUSTOM = Object.freeze({
  ball: Object.freeze({ base: '#16205a', swirl: '#ff4fa0', accent: '#ffd36b', holes: '#05080f' }),
  pin: Object.freeze({ base: '#f3f0e8', swirl: '#d9d5cb', accent: '#fffdf6', stripe: '#c51d2c' }),
});

export const isHex = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);

/** `custom` if every color of it is a #rrggbb, else `fallback`: what was saved may be anything. */
export function validCustom(custom, fallback) {
  if (!custom || typeof custom !== 'object') return { ...fallback };
  const out = {};
  for (const k of Object.keys(fallback)) out[k] = isHex(custom[k]) ? custom[k] : fallback[k];
  return out;
}

/** The ball colors the loadout means: a palette's, or the custom ones. */
export function ballColors(lo) {
  const p = BALL_PALETTES.find((x) => x.id === lo.ballPalette) ?? BALL_PALETTES[0];
  return p.custom ? { ...validCustom(lo.ballCustom, DEFAULT_CUSTOM.ball) } : { base: p.base, swirl: p.swirl, accent: p.accent, holes: p.holes };
}
export function pinColors(lo) {
  const p = PIN_PALETTES.find((x) => x.id === lo.pinPalette) ?? PIN_PALETTES[0];
  return p.custom ? { ...validCustom(lo.pinCustom, DEFAULT_CUSTOM.pin) } : { base: p.base, swirl: p.swirl, accent: p.accent, stripe: p.stripe };
}

// ——— a random harmony: colors that belong together
const hsl = (h, s, l) => {
  h = ((h % 360) + 360) % 360; s = Math.max(0, Math.min(1, s)); l = Math.max(0, Math.min(1, l));
  const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))));
  return `#${[f(0), f(8), f(4)].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
};
const pickOf = (rng, xs) => xs[Math.floor(rng() * xs.length)];

/** A dark base, a vivid swirl of a related or opposite hue, and a pale accent: a ball. */
export function randomBall(rng = Math.random) {
  const h = rng() * 360, twist = pickOf(rng, [30, 60, 150, 180, 210]);
  return { base: hsl(h, 0.55 + rng() * 0.3, 0.14 + rng() * 0.08), swirl: hsl(h + twist, 0.7 + rng() * 0.3, 0.5 + rng() * 0.1), accent: hsl(h + twist * 2, 0.6 + rng() * 0.4, 0.78 + rng() * 0.1), holes: hsl(h, 0.4, 0.04) };
}
/** A body, its marbling, a pale highlight, and a contrasting neck stripe: a pin. */
export function randomPin(rng = Math.random) {
  const h = rng() * 360, light = rng() < 0.5;
  return light
    ? { base: hsl(h, 0.35 + rng() * 0.4, 0.88), swirl: hsl(h, 0.35 + rng() * 0.3, 0.74), accent: hsl(h, 0.3, 0.97), stripe: hsl(h + 180 + (rng() - 0.5) * 60, 0.75, 0.38 + rng() * 0.1) }
    : { base: hsl(h, 0.5 + rng() * 0.3, 0.3), swirl: hsl(h + 20, 0.5 + rng() * 0.3, 0.42), accent: hsl(h, 0.5, 0.82), stripe: hsl(h + 180, 0.8, 0.62) };
}
