/**
 * Glow Golf: nine holes of black-light mini golf in the same building as the alley, with the same robots, the same lights and music,
 * the same locker. You are the robot with the glowing putter; three others play the course with you, and you wait your turn.
 * This file only wires the parts together: golf/game.js has the rules in play, golf/world.js the course, golf/golfer.js the robots.
 */
import * as GFX from 'madness-engine/gfx';
import { createStage } from 'madness-engine/stage';
import { createEffects, CONFETTI } from 'madness-engine/effects';
import { paintRoom } from 'madness-engine/textures/rooms/venue';
import { createCourse, HALL } from './world.js';
import { createGolfer } from './golfer.js';
import { createGuide } from './guide.js';
import { createDirector } from './director.js';
import { createGolfUI } from './ui.js';
import { createGolfInput } from './input.js';
import { createGolfSound } from './sound.js';
import { createGame } from './game.js';
import { HOLES } from './holes.js';
import { createRigs } from '../rigs.js';
import { createMusic } from '../music.js';
import { createSfx } from '../sfx.js';
import { announceUnlocks } from '../loadout.js';
import { createSave, sanitize, switchMode } from '../progress.js';
import { METALS_LIST } from '../npc-looks.js';
import { DANCE_LIST } from '../progress.js';
import { TEMPO } from '../util.js';
import { PUTTER_HEAD_NAMES } from 'madness-engine/props/putter';
import { METALS } from 'madness-engine/props/metalglobe';

const save = createSave();
const S = save.data;
const params = new URLSearchParams(location.search);
const pick = (xs) => xs[Math.floor(Math.random() * xs.length)];

const loading = document.createElement('div');
loading.id = 'loading';
loading.innerHTML = '<div><b>ROBOBOWL</b><span>Setting up the course…</span></div>';
document.body.append(loading);

// The same room, light and film as the alley.
const stage = await createStage(document.getElementById('game'), {
  room: paintRoom({ colors: ['#ff2d95', '#2de2ff', '#a23aff', '#ffb34a'], strips: true }),
  fixtures: 5, label: 'robobowl', lens: { distance: 1, fov: 46 }, pixelRatio: params.has('lowres') ? 1 : 1.75, shadowSize: params.has('lowres') ? 1024 : 2048,
  lights: {
    hemisphere: { sky: '#6a5cb0', ground: '#1c1430', intensity: 0.5 },
    key: { color: '#ffe7d2', intensity: 0.95, from: new GFX.Vector3(-0.2, 1, 0.45).normalize() },
    fill: null,
  },
});
const { scene } = stage;

const music = createMusic(S.settings);
const sfx = createSfx(music.audio);
sfx.golf = createGolfSound(music.audio);
const course = createCourse(GFX, scene);

// The light show, hung in this hall the way the alley's hangs in its own.
const hall = {
  W: HALL.half, end: HALL.back + 0.4, rail: (k) => k * 4, ball: [0, -26, 4.8],
  parZs: [-12, -30], houseParZs: [-16, -36], spotZs: [-24], bulbZs: [-8, -24, -40], parHeight: 3.4, reach: 16,
};
const rigs = createRigs(GFX, scene, stage, hall);
const effects = createEffects(GFX, scene, { ground: { heightAt: () => 0 } });

// ——— the golfers: you, and three robots with looks of their own
const NAMES = ['Bolt', 'Rusty', 'Sparky', 'Gizmo', 'Cog', 'Volt', 'Dot', 'Axel'];
const BALLS = ['#ff3fa4', '#c8ff2e', '#ffb02e', '#a46bff'];
const lo0 = S.loadout;
const putterOf = (lo) => ({ head: lo.putterHead, headMetal: lo.putterMetal, shaftMetal: lo.putterShaft, hiltMetal: lo.putterMetal, gripColor: lo.putterGrip, accentColor: lo.putterGlow, glow: 0.9 });
const randomPutter = () => {
  const metal = pick(Object.keys(METALS));
  return { head: pick(PUTTER_HEAD_NAMES), headMetal: metal, shaftMetal: pick(['steel', 'chrome', 'titanium']), hiltMetal: metal, gripColor: pick(['#1f1f24', '#ff3fa4', '#2b6cff', '#4dff88', '#ffb02e']), accentColor: pick(['#39ff88', '#39d0ff', '#ff3fa4', '#ffb02e']), glow: 0.9 };
};
const names = [...NAMES].sort(() => Math.random() - 0.5);
const looks = [...METALS_LIST].sort(() => Math.random() - 0.5);
const dances = DANCE_LIST.map((d) => d.id);
const players = [
  { id: 'you', name: 'You', isPlayer: true, color: lo0.golfBall, skill: 1, dance: lo0.dance, golfer: createGolfer(GFX, { putter: putterOf(lo0) }) },
  ...[0, 1, 2].map((i) => ({ id: `bot${i}`, name: names[i], isPlayer: false, color: BALLS[i], skill: 0.35 + Math.random() * 0.4, dance: pick(dances), golfer: createGolfer(GFX, { finish: looks[i], detail: 0.6, putter: randomPutter() }) })),
];
for (const p of players) {
  p.view = course.makeBall(p.color);
  p.ball = null; p.strokes = 0; p.done = false;
  scene.add(p.view.group, p.golfer.group);
  p.golfer.sound = (name) => { if (name === 'drop') sfx.golf.drop(0.7); else sfx[name]?.(0.5); };
}

const ctx = {
  GFX, stage, scene, save, sfx, course, players, rigs, effects, music, audio: music.audio,
  paper: new GFX.PlaneGeometry(0.1, 0.06), papers: CONFETTI.map((c) => new GFX.MeshBasicMaterial({ color: new GFX.Color(c), side: GFX.DoubleSide })),
  guide: createGuide(GFX, scene),
};
ctx.director = createDirector(GFX, stage, ctx);
ctx.announce = () => announceUnlocks(ctx);

/** Puts the saved loadout on you: the robot, the putter, the ball. */
function applyLoadout() {
  const lo = (save.data.loadout = sanitize(save.data.loadout, save.data.stats));
  const me = players[0];
  me.golfer.dress(lo);
  const p = me.golfer.putter;
  p.setHeadStyle(lo.putterHead).setHeadMetal(lo.putterMetal).setHiltMetal(lo.putterMetal).setShaftMetal(lo.putterShaft)
    .setGripColor(lo.putterGrip).setAccentColor(lo.putterGlow);
  me.color = lo.golfBall; me.view.setColor(lo.golfBall); me.dance = lo.dance;
  // A new build or a new head sits a little differently in the hands.
  me.golfer.refit();
  ctx.rigs.set(lo.rig);
  ctx.ui?.setScores?.(players, ctx.game.scores, ctx.game.holeIndex, ctx.game.turn?.player ?? null);
}

ctx.ui = createGolfUI(document.getElementById('ui'), {
  save, holes: HOLES,
  handlers: {
    sfx: { click: () => sfx.click() },
    onPanel: () => {},
    onAim: (patch) => ctx.game.setAim(patch),
    onPutt: () => ctx.game.putt(),
    onAutoAim: () => ctx.game.autoAim(),
    onFast: () => ctx.game.toggleFast(),
    onFight: () => ctx.game.fight(),
    onPunch: (hand) => ctx.game.punch(hand),
    onBlock: (on) => ctx.game.block(on),
    onCustom() { save.save(); applyLoadout(); },
    onPick(slot, id) {
      if (slot === 'resin' || slot === 'metal' || slot === 'wood') save.data.loadout.shell = slot;
      save.data.loadout[slot] = id;
      save.save();
      applyLoadout();
    },
    onToggle(key, value) {
      if (key === 'muted') { ctx.ui.setMuted(music.audio.toggleMute()); return; }
      save.data.settings[key] = value ?? !save.data.settings[key];
      save.save();
    },
    onSetting(key, v) { save.data.settings[key] = v; music.audio.setVolume(key, v); save.save(); },
    onNewGame: () => ctx.game.newRound(),
    onMode: (mode) => switchMode(save, mode),
    onReset() { save.reset(); ctx.game.announced = new Set(); applyLoadout(); ctx.game.newRound(); },
  },
});
ctx.ui.setMuted(music.audio.muted);
const game = createGame(GFX, ctx);
const input = createGolfInput(ctx, {
  aim: (patch) => game.setAim(patch), putt: () => game.putt(), autoAim: () => game.autoAim(), fast: () => game.toggleFast(),
  fight: () => game.fight(), punch: (hand) => game.punch(hand), block: (on) => game.block(on),
  mute: () => ctx.ui.setMuted(music.audio.toggleMute()),
});

// ——— the loop
let time = 0, started = false;
function tick(dt) {
  time += dt;
  input.poll(dt);
  const beat = music.beat() ?? time * (TEMPO / 60);
  game.update(dt, time);
  ctx.director.update(dt);
  const { cam } = ctx.director;
  ctx.rigs.update({ time, beat: beat * (ctx.rigs.boost > 0.05 ? 2 : 1), focus: [cam.look.x, 0.5, cam.look.z], flashing: save.data.settings.flashing });
  effects.update(dt);
  stage.shake = Math.max(0, stage.shake - dt * 0.12);
  if (!started) { started = true; loading.classList.add('gone'); setTimeout(() => loading.remove(), 800); }
}
const stopLoop = stage.run(tick);

applyLoadout();
game.start();
announceUnlocks(ctx);
ctx.ui.setBadge(0);
save.markSeen();

/** For the console and for tests. */
globalThis.robobowl = {
  ctx, game, tick,
  stop: stopLoop,
  advance(seconds, dt = 1 / 60) { for (let t = 0; t < seconds; t += dt) tick(dt); },
  draw() { stage.look(); stage.render(); },
};
