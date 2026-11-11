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
const END = LANE.deckEnd + 0.4;
const W = HALL - 0.35; // the walls' side of the alley: the stands stand against the walls

const PALETTES = {
  party: ['#ff2d95', '#2de2ff', '#a23aff'],
  warm: ['#ffb34a', '#ff7a2d', '#ffd9a0'],
  cosmic: ['#39ff88', '#2de2ff', '#ff2d95', '#ffe14a'],
};

/** Par cans on stands against both walls, throwing a wash across the lanes. */
const pars = (colors, program = 'chase', every = 2, zs = [-1.5, -6.5, -11.5, -16.5], height = 3.2) => zs.flatMap((z, i) => [-1, 1].map((s) => ({
  kind: 'par', x: s * W, z, height, aim: [-s * W * 0.7, 0], colors, program, every, shift: i * 0.5 + (s > 0 ? 1 : 0), reach: 11, angle: 0.36,
})));

/** Par cans standing on the rails between lanes, down the middle of the alley, each throwing its colour down the lane beside it. */
const railPars = (colors, program = 'chase', every = 2, zs = [-4, -10, -15.5]) => zs.flatMap((z, i) => [-3.5, -1.5, 0.5, 2.5].map((r, k) => ({
  kind: 'par', x: r * PITCH, z, height: 2.1, aim: [0, -3.2], colors, program, every, shift: i * 0.7 + k * 0.45, reach: 9, angle: 0.3,
})));

const balls = [{ kind: 'ball', x: 0, z: -2.5, height: 3.7 }, { kind: 'ball', x: 0, z: -11, height: 4.6 }];
const strobes = [-7, -3.5, 0, 3.5, 7].map((x, i) => ({ kind: 'strobe', x, z: END - 0.2, height: 2.6, cycle: 16, on: 4, shift: i }));
const lasers = [-7.5, -3.8, 0, 3.8, 7.5].map((x, i) => ({ kind: 'laser', x, z: END - 0.3, height: 4.8, color: ['#39ff88', '#ff2d95', '#2de2ff', '#ffe14a', '#a23aff'][i], beams: 6, radius: 8, shift: i * 1.3 }));
const heads = [-1, 1].flatMap((s) => [-5, -12].map((z, i) => ({ kind: 'spot', x: s * W, z, height: 3.4, aim: [-s * W * 0.7, 0], radius: 2.8, colors: PALETTES.cosmic, shift: i + (s > 0 ? 2 : 0), reach: 11 })));

const RIGS = {
  // The default: a mirror ball over the lanes and a chase of coloured PAR cans.
  disco: [...balls, ...pars(PALETTES.party, 'pulse', 1), ...railPars(PALETTES.party, 'chase', 2)],
  par: [...pars(PALETTES.party, 'chase', 2), ...railPars(PALETTES.cosmic, 'rainbow', 8)],
  house: [
    ...[-1, 1].flatMap((s) => [-3, -10, -17].map((z) => ({ kind: 'bulb', x: s * (W - 0.6), z }))),
    ...pars(PALETTES.warm, 'static', 4, [-6.5, -14], 3.4),
  ],
  strobe: [...strobes, ...pars(PALETTES.party, 'pulse', 1, [-3, -9, -15]), ...railPars(PALETTES.party, 'pulse', 1)],
  laser: [...lasers, ...heads, ...railPars(PALETTES.cosmic, 'chase', 2)],
  cosmic: [...balls, ...strobes, ...lasers, ...heads, ...pars(PALETTES.cosmic, 'rainbow', 8), ...railPars(PALETTES.cosmic, 'rainbow', 8)],
};
export const RIG_IDS = Object.keys(RIGS);

export function createRigs(GFX, scene, stage) {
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
