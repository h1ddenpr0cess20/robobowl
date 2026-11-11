/**
 * What you have earned and what you wear. Everything in the locker is unlocked by playing: lifetime stats
 * (pins, strikes, spares, games, turkeys, best score) reach the numbers each item asks for.
 */
import { saveSlot } from 'madness-engine/storage';
import { frames, marks } from './scoring.js';

export const SAVE_KEY = 'robobowl.v1';

export const STATS = Object.freeze({
  pins: 'pins knocked down', strikes: 'strikes', spares: 'spares', games: 'games finished', turkeys: 'turkeys (3 strikes in a row)',
  best: 'a best game of', perfects: 'perfect games', gutters: 'gutter balls',
});

const at = (stat, value) => ({ stat, value });
const free = at('pins', 0);

/** Phrase a requirement for the locker: "Knock down 150 pins". */
export function describe(req) {
  const { stat, value } = req;
  if (!value) return 'Unlocked from the start';
  const s = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  switch (stat) {
    case 'pins': return `Knock down ${s(value, 'pin', 'pins')}`;
    case 'strikes': return `Bowl ${s(value, 'strike', 'strikes')}`;
    case 'spares': return `Pick up ${s(value, 'spare', 'spares')}`;
    case 'games': return `Finish ${s(value, 'game', 'games')}`;
    case 'turkeys': return `Bowl ${s(value, 'turkey', 'turkeys')}`;
    case 'best': return `Score ${value} in a game`;
    case 'perfects': return 'Bowl a perfect 300';
    case 'gutters': return `Throw ${s(value, 'gutter ball', 'gutter balls')}`;
    default: return `${stat} ${value}`;
  }
}

export const unlocked = (stats, item) => (stats[item.req.stat] ?? 0) >= item.req.value;

const ladder = (stat, ids, steps) => ids.map((id, i) => ({ id, req: at(stat, steps[i]) }));

export const BALL_PALETTES = [
  { id: 'lagoon', name: 'Lagoon', base: '#102b45', swirl: '#18b6b0', accent: '#f3d16b', holes: '#050d18', req: free },
  { id: 'ember', name: 'Ember', base: '#35162f', swirl: '#ed5a47', accent: '#ffd17b', holes: '#11070f', req: at('pins', 40) },
  { id: 'amethyst', name: 'Amethyst', base: '#211742', swirl: '#9d70e8', accent: '#f4a8d4', holes: '#0b0717', req: at('pins', 100) },
  { id: 'jade', name: 'Jade', base: '#10352d', swirl: '#38b984', accent: '#d9e978', holes: '#04120d', req: at('pins', 200) },
  { id: 'arctic', name: 'Arctic', base: '#173750', swirl: '#6fcde5', accent: '#f4f0e9', holes: '#07111a', req: at('pins', 350) },
  { id: 'candy', name: 'Candy', base: '#491c50', swirl: '#ef65a6', accent: '#ffce68', holes: '#17091a', req: at('pins', 550) },
  { id: 'nebula', name: 'Nebula', base: '#101b45', swirl: '#635cf0', accent: '#43e0c0', holes: '#060b1c', req: at('pins', 800) },
  { id: 'tiger', name: 'Tiger', base: '#492b19', swirl: '#d98b3c', accent: '#f5dca2', holes: '#140d08', req: at('pins', 1100) },
  { id: 'obsidian', name: 'Obsidian', base: '#0a0a0f', swirl: '#2c2c3a', accent: '#c7ccd8', holes: '#000000', req: at('strikes', 12) },
  { id: 'toxic', name: 'Toxic', base: '#0e2a12', swirl: '#7dff3a', accent: '#f4ff7a', holes: '#030a04', req: at('strikes', 24) },
  { id: 'sunset', name: 'Sunset', base: '#3a0f36', swirl: '#ff6a3a', accent: '#ffe27a', holes: '#12040f', req: at('spares', 20) },
  { id: 'royal', name: 'Royal', base: '#14134a', swirl: '#c8a13a', accent: '#fff1b5', holes: '#05051c', req: at('best', 200) },
];

export const BALL_DESIGNS = [
  { id: 'marble', name: 'Marble', req: free },
  { id: 'spiral', name: 'Spiral', req: at('games', 1) },
  { id: 'split', name: 'Split', req: at('spares', 5) },
  { id: 'flame', name: 'Flame', req: at('strikes', 8) },
  { id: 'blotch', name: 'Blotch', req: at('turkeys', 1) },
];

export const PIN_DESIGNS = [
  { id: 'classic', name: 'Classic', req: free },
  { id: 'pearl', name: 'Pearl', req: at('games', 3) },
  { id: 'swirl', name: 'Swirl', req: at('strikes', 25) },
];

export const PIN_PALETTES = [
  { id: 'regulation', name: 'Regulation', base: '#f3f0e8', swirl: '#d9d5cb', accent: '#fffdf6', stripe: '#c51d2c', req: free },
  { id: 'azure', name: 'Azure stripe', base: '#f1f3f5', swirl: '#cfd8e2', accent: '#ffffff', stripe: '#1f5fd0', req: at('pins', 60) },
  { id: 'noir', name: 'Noir & gold', base: '#17171c', swirl: '#34343e', accent: '#8a8a99', stripe: '#d8a93a', req: at('pins', 160) },
  { id: 'bubblegum', name: 'Bubblegum', base: '#ffd1e2', swirl: '#ff8fb8', accent: '#fff2f8', stripe: '#6a2cd6', req: at('pins', 320) },
  { id: 'mint', name: 'Mint', base: '#d6f5e6', swirl: '#8ee0b8', accent: '#f2fff9', stripe: '#0f6a52', req: at('pins', 520) },
  { id: 'tangerine', name: 'Tangerine', base: '#ffb25a', swirl: '#e8741a', accent: '#ffe6bf', stripe: '#2a1a12', req: at('pins', 760) },
  { id: 'cobalt', name: 'Cobalt', base: '#1d3f9a', swirl: '#2f63d8', accent: '#9fc0ff', stripe: '#f4f1e6', req: at('pins', 1050) },
  { id: 'lime', name: 'Lime', base: '#caff4a', swirl: '#7fe01f', accent: '#f6ffd0', stripe: '#101810', req: at('spares', 30) },
];

export const RESIN = [
  ['white', 0], ['black', 0], ['grey', 20], ['red', 80], ['blue', 150], ['yellow', 250], ['orange', 400], ['green', 600],
  ['teal', 800], ['purple', 1000], ['pink', 1300], ['gold', 1700],
].map(([id, v]) => ({ id, name: id[0].toUpperCase() + id.slice(1), req: at('pins', v) }));

const cap = (id) => id.replace(/\b\w/g, (c) => c.toUpperCase());
export const SHELL_METALS = ladder('strikes', ['steel', 'silver', 'titanium', 'iron', 'pewter', 'bronze', 'copper', 'brass', 'gold', 'platinum', 'rose gold', 'chrome'], [4, 8, 12, 17, 22, 28, 35, 45, 60, 80, 105, 140])
  .map((x) => ({ ...x, name: cap(x.id) }));
export const FRAME_METALS = [{ id: 'titanium', name: 'Titanium', req: free }, ...ladder('spares', ['steel', 'iron', 'pewter', 'silver', 'bronze', 'copper', 'brass', 'gold', 'platinum', 'rose gold', 'chrome'], [4, 8, 12, 18, 26, 36, 48, 62, 80, 100, 130])
  .map((x) => ({ ...x, name: cap(x.id) }))];
export const SHELL_WOODS = ladder('games', ['pine', 'maple', 'ash', 'oak', 'cherry', 'teak', 'mahogany', 'walnut'], [2, 4, 6, 9, 13, 18, 24, 30])
  .map((x) => ({ ...x, name: cap(x.id) }));
export const BUILDS = [
  { id: 'standard', name: 'Standard', req: free },
  { id: 'heavy', name: 'Heavy', req: at('best', 100) },
];
export const ACCENTS = [
  { id: '#39d0ff', name: 'Cyan', req: free }, { id: '#4dff88', name: 'Green', req: at('pins', 30) }, { id: '#ff3fa4', name: 'Magenta', req: at('pins', 90) },
  { id: '#ffb02e', name: 'Amber', req: at('pins', 180) }, { id: '#ff4040', name: 'Red', req: at('pins', 300) }, { id: '#ffffff', name: 'White', req: at('pins', 450) },
  { id: '#a46bff', name: 'Violet', req: at('pins', 650) }, { id: '#c8ff2e', name: 'Lime', req: at('pins', 900) },
];
export const LANE_WOODS = ladder('pins', ['walnut', 'maple', 'pine', 'oak', 'ash', 'cherry', 'teak', 'mahogany'], [0, 100, 250, 500, 800, 1200, 1700, 2300])
  .map((x) => ({ ...x, name: cap(x.id) }));
export const DANCE_LIST = [
  { id: 'disco', name: 'Disco', req: free }, { id: 'bounce', name: 'Bounce', req: free },
  { id: 'twist', name: 'Twist', req: at('strikes', 3) }, { id: 'robot', name: 'The Robot', req: at('strikes', 8) },
  { id: 'sidestep', name: 'Side step', req: at('strikes', 15) }, { id: 'moonwalk', name: 'Moonwalk', req: at('turkeys', 2) },
];
/** The light rigs: what hangs over the lanes (see rigs.js). */
export const RIGS = [
  { id: 'disco', name: 'Disco', blurb: 'Mirror balls over the lanes and a chase of coloured PAR cans', req: free },
  { id: 'par', name: 'PAR wash', blurb: 'Coloured PAR cans down every lane, fading round the colour wheel', req: free },
  { id: 'house', name: 'House lights', blurb: 'Warm bulbs and a pair of PAR cans', req: at('games', 1) },
  { id: 'strobe', name: 'Strobe night', blurb: 'PAR cans and strobes that pop on the beat', req: at('strikes', 15) },
  { id: 'laser', name: 'Laser show', blurb: 'Sweeping lasers and moving heads', req: at('strikes', 30) },
  { id: 'cosmic', name: 'Full cosmic', blurb: 'Everything at once', req: at('turkeys', 3) },
];

/** Every locker section, in order. `slot` is the key in the loadout. */
export const SECTIONS = [
  { group: 'Robot', slot: 'build', title: 'Build', items: BUILDS },
  { group: 'Robot', slot: 'resin', title: 'Resin shell', items: RESIN, swatch: true },
  { group: 'Robot', slot: 'metal', title: 'Metal shell', items: SHELL_METALS },
  { group: 'Robot', slot: 'wood', title: 'Wood shell', items: SHELL_WOODS },
  { group: 'Robot', slot: 'trim', title: 'Trim', items: RESIN, swatch: true },
  { group: 'Robot', slot: 'frame', title: 'Frame metal', items: FRAME_METALS },
  { group: 'Robot', slot: 'accent', title: 'Eye glow', items: ACCENTS, swatch: true },
  { group: 'Robot', slot: 'dance', title: 'Victory dance', items: DANCE_LIST },
  { group: 'Ball', slot: 'ballPalette', title: 'Ball colours', items: BALL_PALETTES, palette: true },
  { group: 'Ball', slot: 'ballDesign', title: 'Ball design', items: BALL_DESIGNS },
  { group: 'Pins', slot: 'pinPalette', title: 'Pin colours', items: PIN_PALETTES, palette: true },
  { group: 'Pins', slot: 'pinDesign', title: 'Pin design', items: PIN_DESIGNS },
  { group: 'Venue', slot: 'wood_lane', title: 'Lane wood', items: LANE_WOODS },
  { group: 'Venue', slot: 'rig', title: 'Lighting rig', items: RIGS },
];

export const DEFAULT_LOADOUT = Object.freeze({
  build: 'standard', shell: 'resin', resin: 'white', metal: 'steel', wood: 'pine', trim: 'black', frame: 'titanium', accent: '#39d0ff',
  dance: 'disco', ballPalette: 'lagoon', ballDesign: 'marble', pinPalette: 'regulation', pinDesign: 'classic', wood_lane: 'walnut', rig: 'disco',
});
/** Which section "Shell" picks: resin, metal or wood (its choice is in the locker's shell tabs). */
export const SHELL_KINDS = ['resin', 'metal', 'wood'];

export const DEFAULT_SETTINGS = Object.freeze({ music: 0.7, sfx: 0.9, flashing: true, guide: true, muted: false, camera: 'follow', left: false });

export const emptyStats = () => ({ pins: 0, strikes: 0, spares: 0, games: 0, turkeys: 0, best: 0, perfects: 0, gutters: 0, balls: 0 });

export const catalogItem = (slot, id) => SECTIONS.find((s) => s.slot === slot)?.items.find((i) => i.id === id);

/** Every item id unlocked by `stats`, as `slot:id` strings. */
export function unlockedIds(stats) {
  const out = new Set();
  for (const s of SECTIONS) for (const i of s.items) if (unlocked(stats, i)) out.add(`${s.slot}:${i.id}`);
  return out;
}

/** The loadout with anything locked put back to its default. */
export function sanitize(loadout, stats) {
  const out = { ...DEFAULT_LOADOUT, ...loadout };
  for (const s of SECTIONS) {
    const item = s.items.find((i) => i.id === out[s.slot]);
    if (!item || !unlocked(stats, item)) out[s.slot] = DEFAULT_LOADOUT[s.slot];
  }
  if (!SHELL_KINDS.includes(out.shell)) out.shell = 'resin';
  return out;
}

/** Record a finished throw's effect on the lifetime stats: returns the new stats. */
export function addBall(stats, { pins, strike, spare, gutter }) {
  return { ...stats, balls: stats.balls + 1, pins: stats.pins + pins, strikes: stats.strikes + (strike ? 1 : 0), spares: stats.spares + (spare ? 1 : 0), gutters: stats.gutters + (gutter ? 1 : 0) };
}

export function addGame(stats, { score, turkeys, perfect }) {
  return { ...stats, games: stats.games + 1, best: Math.max(stats.best, score), turkeys: stats.turkeys + turkeys, perfects: stats.perfects + (perfect ? 1 : 0) };
}

/** How many turkeys the rolls had: three strikes in a row is one, and each strike after that in the run is another. */
export function countTurkeys(rolls) {
  let run = 0, turkeys = 0;
  frames(rolls).forEach((f, i) => {
    for (const m of marks(f, i)) {
      if (m === 'X') { run++; if (run >= 3) turkeys++; } else run = 0;
    }
  });
  return turkeys;
}

export function createSave(store) {
  const slot = saveSlot(SAVE_KEY, store);
  const base = () => ({ stats: emptyStats(), loadout: { ...DEFAULT_LOADOUT }, settings: { ...DEFAULT_SETTINGS }, seen: [], scores: [] });
  let data = base();
  const raw = slot.read();
  if (raw && typeof raw === 'object') {
    data = { ...data, ...raw, stats: { ...emptyStats(), ...(raw.stats ?? {}) }, settings: { ...DEFAULT_SETTINGS, ...(raw.settings ?? {}) } };
    data.loadout = sanitize(raw.loadout ?? {}, data.stats);
    if (!Array.isArray(data.seen)) data.seen = [];
    if (!Array.isArray(data.scores)) data.scores = [];
  }
  data.seen = data.seen.length ? data.seen : [...unlockedIds(data.stats)];
  return {
    get data() { return data; },
    save() { slot.write(data); },
    reset() { data = base(); data.seen = [...unlockedIds(data.stats)]; slot.write(data); },
    /** Unlocks that are new since the last time they were looked at. */
    fresh() {
      const now = unlockedIds(data.stats);
      const seen = new Set(data.seen);
      const fresh = [...now].filter((id) => !seen.has(id));
      return fresh;
    },
    markSeen() { data.seen = [...unlockedIds(data.stats)]; },
  };
}
