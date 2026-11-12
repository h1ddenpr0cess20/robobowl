/**
 * The alley's lighting rigs, each a set of the engine's light show fixtures (PAR cans, a mirror ball, strobes, lasers,
 * moving heads, bulbs) hung round the lanes and keeping the band's beat. Only the chosen rig is on; a strike turns any of
 * them up (`celebrate`), and `flashing: false` keeps the strobes from flashing.
 */
import { createLightshow } from 'madness-engine/scenery/lightshow';
import { LANE } from './lane.js';
import { HALL, PITCH } from './world.js';

import { TEMPO } from './util.js';
export { TEMPO };

const PALETTES = {
  party: ['#ff2d95', '#2de2ff', '#a23aff'],
  warm: ['#ffb34a', '#ff7a2d', '#ffd9a0'],
  cosmic: ['#39ff88', '#2de2ff', '#ff2d95', '#ffe14a'],
};

/**
 * Where the fixtures hang in a hall: `W` the half width (the walls' side), `end` the z of the wall behind the play, `rail(k)` the x of
 * the k-th post along that wall (the only places a post can stand without being in the way), and the zs along the side walls that the
 * cans, the spots and the bulbs hang at. The alley's own is `ALLEY`; any other room of the same building gives its own.
 */
export const ALLEY = Object.freeze({
  W: HALL,
  end: LANE.deckEnd + 0.4,
  rail: (k) => (k + 0.5) * PITCH,
  ball: [0, -7, 4.4],
  parZs: [-5, -13], houseParZs: [-6.5, -14], spotZs: [-9], bulbZs: [-3, -10, -17],
  parHeight: 3.2, reach: 11,
});

/** Par cans on stands against both walls, throwing a wash across the room. */
const pars = (L, colors, program = 'chase', every = 2, zs = L.parZs, height = L.parHeight) => zs.flatMap((z, i) => [-1, 1].map((s) => ({
  kind: 'par', x: s * L.W, z, height, aim: [-s * L.W * 0.7, 0], colors, program, every, shift: i * 0.5 + (s > 0 ? 1 : 0), reach: L.reach, angle: 0.36,
})));

/** The rigs, by id, for a hall laid out as `L`. */
export function rigsFor(L = ALLEY) {
  // One mirror ball, over the middle of the room.
  const balls = [{ kind: 'ball', x: L.ball[0], z: L.ball[1], height: L.ball[2] }];
  const strobes = [-3, -1, 0, 2].map((k) => L.rail(k)).map((x, i) => ({ kind: 'strobe', x, z: L.end - 0.2, height: 2.6, cycle: 16, on: 4, shift: i }));
  const lasers = [-4, -2, 1, 3].map((k) => L.rail(k)).map((x, i) => ({ kind: 'laser', x, z: L.end - 0.3, height: 4.8, color: ['#39ff88', '#ff2d95', '#2de2ff', '#ffe14a', '#a23aff'][i], beams: 6, radius: 8, shift: i * 1.3 }));
  const heads = [-1, 1].flatMap((s) => L.spotZs.map((z, i) => ({ kind: 'spot', x: s * L.W, z, height: 3.4, aim: [-s * L.W * 0.7, 0], radius: 2.8, colors: PALETTES.cosmic, shift: i + (s > 0 ? 2 : 0), reach: L.reach })));
  return {
    // The default: a mirror ball over the room and a chase of colored PAR cans.
    disco: [...balls, ...pars(L, PALETTES.party, 'pulse', 1)],
    par: [...pars(L, PALETTES.party, 'chase', 2)],
    house: [
      ...[-1, 1].flatMap((s) => L.bulbZs.map((z) => ({ kind: 'bulb', x: s * L.W, z }))),
      ...pars(L, PALETTES.warm, 'static', 4, L.houseParZs, 3.4),
    ],
    strobe: [...strobes, ...pars(L, PALETTES.party, 'pulse', 1)],
    laser: [...lasers, ...heads],
    cosmic: [...balls, ...strobes, ...lasers, ...heads, ...pars(L, PALETTES.cosmic, 'rainbow', 8)],
  };
}
export const RIG_IDS = Object.keys(rigsFor());

export function createRigs(GFX, scene, stage, layout = ALLEY) {
  const RIGS = rigsFor(layout);
  const venue = (fixtures) => ({
    name: 'robobowl', tempo: TEMPO, lowest: 0, palette: {}, look: { lamp: 'bulb', rig: { colors: PALETTES.party, program: 'chase', every: 2 } }, lamps: [],
    heightAt: () => 0, cell: () => ({ kind: 'floor', h: [0, 0, 0, 0] }), fixtures,
  });
  const shows = new Map();
  let current = null, id = null, boost = 0;
  const root = new GFX.Group();
  root.name = 'rigs';
  scene.add(root);

  function set(next) {
    if (next === id || !RIGS[next]) return;
    id = next;
    if (current) current.group.visible = false;
    if (!shows.has(next)) {
      const show = createLightshow(GFX, venue(RIGS[next]));
      root.add(show.group);
      shows.set(next, show);
    }
    current = shows.get(next);
    current.group.visible = true;
  }

  return {
    set,
    get id() { return id; },
    /** A burst of brightness (0 to 1) that fades, for a strike. */
    celebrate(k = 1) { boost = Math.max(boost, k); },
    update({ time, beat, focus, flashing }) {
      boost = Math.max(0, boost - 0.35 * (1 / 60));
      if (!current) return;
      current.update({ time, beat, troll: focus, lights: stage.fixtureLights, flashing });
    },
    get boost() { return boost; },
  };
}
