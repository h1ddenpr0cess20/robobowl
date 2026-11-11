/**
 * Robobowl: ten-pin bowling with robots, on the Madness engine. You are the robot in the middle lane; the others are
 * bowling too. Everything you earn (robot finishes, ball and pin colors, lane woods, light rigs, dances) is in the locker.
 * This file only wires the parts together: see game.js for the rules, director.js for the camera, world.js for the alley.
 */
import * as GFX from 'madness-engine/gfx';
import { createStage } from 'madness-engine/stage';
import { createEffects } from 'madness-engine/effects';
import { paintRoom } from 'madness-engine/textures/rooms/venue';
import { createAlley, CENTER } from './world.js';
import { createBowler } from './bowler.js';
import { createRunner } from './runner.js';
import { createRigs } from './rigs.js';
import { createNpc } from './npc.js';
import { createSfx } from './sfx.js';
import { createMusic } from './music.js';
import { createUI } from './ui.js';
import { createDirector } from './director.js';
import { createGuide } from './guide.js';
import { createInput } from './input.js';
import { createGame } from './game.js';
import { announceUnlocks, applyLoadout } from './loadout.js';
import { ballColors, pinColors } from './palettes.js';
import { createSave } from './progress.js';
import { position } from './scoring.js';
import { TEMPO } from './util.js';

const save = createSave();
const S = save.data;
const params = new URLSearchParams(location.search);

const loading = document.createElement('div');
loading.id = 'loading';
loading.innerHTML = '<div><b>ROBOBOWL</b><span>Waxing the lanes…</span></div>';
document.body.append(loading);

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
const L0 = S.loadout;
const alley = createAlley(GFX, scene, {
  laneWood: L0.wood_lane, ballPalette: ballColors(L0), ballDesign: L0.ballDesign,
  pinPalette: pinColors(L0), pinDesign: L0.pinDesign,
});
const me = alley.lanes[CENTER];
const myBall = alley.makeBall({ colors: ballColors(L0), design: L0.ballDesign });
const player = createBowler(GFX, { ball: myBall, x: me.x });
player.sound = (name) => sfx[name]?.(1);
scene.add(player.group);
const laneVol = (lane) => (lane.index === CENTER ? 1 : 0.16 / (1 + Math.abs(lane.index - CENTER) * 0.5));

const ctx = {
  GFX, stage, scene, save, sfx, alley, me, myBall, player, audio: music.audio,
  rigs: createRigs(GFX, scene, stage), effects: createEffects(GFX, scene, { ground: { heightAt: () => 0 } }), announced: null,
};
function onRollEvent(e, lane) {
  const vol = laneVol(lane ?? me);
  switch (e.type) {
    case 'ball-pin': sfx.ballPin(e.speed, vol); if (vol === 1) stage.shake = Math.max(stage.shake, Math.min(0.05, e.speed * 0.006)); break;
    case 'pin': sfx.pin(e.speed, vol); break;
    case 'pin-floor': sfx.pinFloor(e.speed, vol); break;
    case 'gutter': sfx.gutter(vol); if (vol === 1) ctx.game.gutter = true; break;
    case 'pit': sfx.pit(vol * (e.what === 'ball' ? 0.8 : 0.4)); break;
    case 'land': sfx.land(e.speed, vol); break;
    case 'rack': sfx.rack(vol); break;
    case 'racking': sfx.pinsetter(vol); break;
    default:
  }
}
ctx.runner = createRunner(GFX, scene, me, { onEvent: (e) => onRollEvent(e, me) });
ctx.director = createDirector(GFX, stage, ctx);
const guide = createGuide(GFX, scene, me);
const game = createGame(GFX, ctx);

ctx.ui = createUI(document.getElementById('ui'), {
  save,
  handlers: {
    sfx: { click: () => sfx.click() },
    onPanel: () => game.sync(),
    onChange(key, v) { if (game.phase === 'aim') { game.throw[key] = v; game.sync(); } },
    onThrow: game.throwBall,
    onAutoAim: game.autoAim,
    onLocker: () => ctx.ui.locker(),
    onSettings: () => ctx.ui.settings(),
    onCustom() { save.save(); applyLoadout(ctx); },
    onPick(slot, id) {
      if (slot === 'resin' || slot === 'metal' || slot === 'wood') save.data.loadout.shell = slot;
      save.data.loadout[slot] = id;
      save.save();
      applyLoadout(ctx);
    },
    onToggle(key, value) {
      if (key === 'muted') { ctx.ui.setMuted(music.audio.toggleMute()); return; }
      save.data.settings[key] = value ?? !save.data.settings[key];
      save.save();
    },
    onSetting(key, v) { save.data.settings[key] = v; music.audio.setVolume(key, v); save.save(); },
    onNewGame: game.newGame,
    onReset() { save.reset(); game.announced = new Set(); applyLoadout(ctx); game.newGame(); },
  },
});
ctx.ui.setMuted(music.audio.muted);
const input = createInput(ctx, { throwBall: game.throwBall, autoAim: game.autoAim, sync: game.sync, mute: () => ctx.ui.setMuted(music.audio.toggleMute()) });

// ——— the loop
const npcs = [];
let time = 0, started = false;
function tick(dt) {
  time += dt;
  input.poll(dt);
  const beat = music.beat() ?? time * (TEMPO / 60);
  player.update(dt, time);
  ctx.runner.update(dt, time);
  game.update(dt, time);
  ctx.director.update(dt);
  guide.update(save.data.settings.guide && game.phase === 'aim' && !ctx.ui.modalOpen ? game.throw : null);
  const { cam } = ctx.director;
  ctx.rigs.update({ time, beat: beat * (ctx.rigs.boost > 0.05 ? 2 : 1), focus: [cam.look.x, 0.5, cam.look.z], flashing: save.data.settings.flashing });
  for (const n of npcs) n.update(dt, time, beat);
  ctx.effects.update(dt);
  stage.shake = Math.max(0, stage.shake - dt * 0.12);
  if (!started) { started = true; loading.classList.add('gone'); setTimeout(() => loading.remove(), 800); }
}
const stopLoop = stage.run(tick);

applyLoadout(ctx);
game.prepareBall();
ctx.director.cut();
ctx.ui.setScore(game.rolls, position(game.rolls));
announceUnlocks(ctx);
ctx.ui.setBadge(0);
save.markSeen();

// The others arrive a few at a time, so you can play while they are built (`?npcs=0` for none).
const wanted = params.has('npcs') ? parseInt(params.get('npcs'), 10) : 3;
const order = [CENTER - 1, CENTER + 2, CENTER - 3, CENTER + 1].slice(0, wanted);
let next = 0;
const timer = setInterval(() => {
  if (next >= order.length) { clearInterval(timer); return; }
  const lane = alley.lanes[order[next++]];
  npcs.push(createNpc(GFX, scene, alley, lane, sfx, ctx.rigs, { onEvent: (e) => onRollEvent(e, e.lane ?? lane) }));
}, 700);

/** For the console and for tests. */
globalThis.robobowl = {
  ctx, game, npcs, tick,
  /** Stops the render loop so a test can step time itself with `advance`. */
  stop: stopLoop,
  advance(seconds, dt = 1 / 60) { for (let t = 0; t < seconds; t += dt) tick(dt); },
  draw() { stage.look(); stage.render(); },
};
