/**
 * The player's game: aiming, the throw, the roll, the reaction, the sweep and the next ball, as a small state machine
 * (`phase`: aim → [meter →] deliver → roll → react → sweep → aim … → over).
 */
import { aimAngle, SPOTS, THROW_LIMITS } from './lane.js';
import { position, total } from './scoring.js';
import { addBall, addGame, countTurkeys } from './progress.js';
import { announceUnlocks } from './loadout.js';
import { clamp, damp } from './util.js';
import { fromSpeed, judge, METER, SWEET, sweep, toSpeed } from './meter.js';
import { CONFETTI } from 'madness-engine/effects';

export function createGame(GFX, ctx) {
  const game = {
    rolls: [], phase: 'aim', t: 0, throw: { x: 0.2, angle: 0, speed: 8.2, hook: -0.3 }, standing: Array(10).fill(true),
    gutter: false, announced: new Set(), over: false, fresh: [], pending: null,
    meter: { t: 0, value: 0 },
  };
  ctx.game = game;
  // The starting aim is a fair ball but not the pocket: finding the pocket is the game.
  game.throw.angle = aimAngle(game.throw.x, 0.2, game.throw.hook, game.throw.speed);
  const paper = new GFX.PlaneGeometry(0.1, 0.06);
  const papers = CONFETTI.map((c) => new GFX.MeshBasicMaterial({ color: new GFX.Color(c), side: GFX.DoubleSide }));

  /** Puts the sliders and the throw button in step with the throw and with whether you may aim (called as a panel opens or closes, and as the phase changes). */
  game.sync = () => {
    // A panel opening over the power meter calls the throw off.
    if (game.phase === 'meter' && (ctx.ui.modalOpen || game.over)) game.phase = 'aim';
    // With the meter on the power is the timing: the throw is aimed at the standard power, which the gold mark stands for.
    const timed = !!ctx.save.data.settings.meter;
    if (timed) game.throw.speed = SWEET;
    ctx.ui.setControls(game.throw, game.phase === 'aim' && !ctx.ui.modalOpen && !game.over, game.phase === 'meter', timed);
  };

  game.autoAim = () => {
    if (game.phase !== 'aim') return;
    const th = game.throw;
    const left = SPOTS.filter((_, i) => game.standing[i]);
    const target = left.length === 10 ? 0.075 : left.reduce((s, p) => s + p.x, 0) / left.length;
    // The assist is a help, not a strike button: it lands within a hand's width of the target, a strike about one time in three.
    const miss = (Math.random() + Math.random() + Math.random() - 1.5) * 0.085;
    th.angle = clamp(aimAngle(th.x, target + miss, th.hook, th.speed), ...THROW_LIMITS.angle);
    game.sync();
  };

  /** You are set: the robot is on its mark, the ball in hand. */
  function ready() {
    game.phase = 'aim';
    ctx.myBall.group.visible = true;
    game.sync();
  }

  /** The first ball of a game: straight onto the mark. */
  game.prepareBall = () => {
    game.gutter = false;
    ctx.director.mode = 'aim';
    ctx.director.pinsCam = false;
    ctx.player.reset(game.throw.x - ctx.player.releaseDx);
    ready();
  };

  /** After a ball: the robot walks back to its mark while the pins are swept and set. */
  function walkBack() {
    game.gutter = false;
    game.walked = false;
    ctx.director.mode = 'aim';
    ctx.director.pinsCam = false;
    ctx.player.returnTo(game.throw.x - ctx.player.releaseDx, () => { game.walked = true; });
  }

  game.newGame = () => {
    game.rolls = []; game.over = false; game.fresh = [];
    game.standing = Array(10).fill(true);
    ctx.runner.rack(game.standing, true);
    game.prepareBall();
    ctx.ui.setScore(game.rolls, position(game.rolls));
  };

  /** The Throw button: with the power meter on, the first press starts the meter and the second stops it and throws. */
  game.throwBall = () => {
    const { ui, save } = ctx;
    if (game.phase === 'meter') { lockMeter(); return; }
    if (game.phase !== 'aim' || ui.modalOpen || game.over) return;
    if (!save.data.settings.meter) { deliver(game.throw.speed); return; }
    game.phase = 'meter';
    game.meter = { t: 0, value: 0 };
    ui.setMeterMark(fromSpeed(game.throw.speed));
    ui.setMeter(0);
    game.sync();
  };

  /** Calls off the meter (Esc): back to aiming, nothing thrown. */
  game.cancelMeter = () => { if (game.phase === 'meter') { game.phase = 'aim'; game.sync(); } };

  function lockMeter() {
    const { ui, sfx } = ctx;
    if (game.meter.t < METER.grace) return;
    const r = judge(game.meter.value, fromSpeed(game.throw.speed));
    const say = { perfect: ['PERFECT POWER', 'power perfect'], good: ['Good power', 'power'], soft: ['Too soft', 'power off'], hard: ['Too hard', 'power off'] }[r.grade];
    ui.banner(say[0], say[1]);
    if (r.grade === 'perfect') sfx.spare(); else sfx.click();
    deliver(toSpeed(r.value));
  }

  /** Lets the ball go at `speed` from where the throw was set. */
  function deliver(speed) {
    const { ui, player, runner, myBall, director, scene } = ctx;
    game.phase = 'deliver';
    director.mode = 'deliver';
    const th = { ...game.throw, speed };
    // However fast it was pressed, the ball is let go from where you set it.
    player.setOffset(th.x - player.releaseDx);
    game.sync();
    player.bowl(scene, (at) => {
      // No hand lets go the same twice: a few millimeters and a hair of angle.
      const noise = () => Math.random() + Math.random() + Math.random() - 1.5;
      runner.launch({ x: th.x + noise() * 0.008, z: at[2], y: at[1], angle: th.angle + noise() * 0.0008, speed: th.speed * (1 + noise() * 0.02), hook: th.hook }, myBall.group);
      game.phase = 'roll';
      director.mode = 'roll';
    });
  }

  /** The ball has settled: score it, and react. */
  function afterRoll() {
    const { runner, save, ui, player, sfx, rigs, stage, effects, me, director } = ctx;
    const down = runner.knocked();
    const before = game.standing.filter(Boolean).length;
    game.rolls.push(down);
    const strike = before === 10 && down === 10;
    const spare = !strike && before < 10 && down === before;
    save.data.stats = addBall(save.data.stats, { pins: down, strike, spare, gutter: game.gutter && down === 0 });
    const pos = position(game.rolls);
    ui.setScore(game.rolls, pos);
    game.phase = 'react'; game.t = 0; director.mode = 'react';
    director.cut(); // a cut, not a pan: the reaction is seen from its first move
    player.react(strike ? 'dance' : spare ? 'cheer' : down === 0 ? 'shrug' : 'bow', player.dance);
    if (strike) {
      ui.banner('STRIKE!', 'gold'); sfx.strike(); rigs.celebrate(1); stage.shake = 0.08;
      effects.burst({ at: [me.x, 1.8, 0.4], count: 90, mesh: (i) => new GFX.Mesh(paper, papers[i % papers.length]), speed: 3.5, up: 6.5, life: 2.8, spin: 14, drag: 1.5, floaty: 0.35, bounce: 0 });
    } else if (spare) { ui.banner('SPARE!', 'spare'); sfx.spare(); rigs.celebrate(0.6); }
    else if (down === 0) { ui.banner(game.gutter ? 'Gutter ball' : 'Miss', 'miss'); sfx.miss(); }
    else ui.banner(`${down} pin${down === 1 ? '' : 's'}`, 'miss');
    game.pending = { strike, spare, over: pos.over };
    save.save();
    announceUnlocks(ctx);
  }
  game.afterRoll = afterRoll;

  function finish() {
    const { save, ui, sfx } = ctx;
    game.over = true;
    const score = total(game.rolls), perfect = score === 300, prevBest = save.data.stats.best;
    save.data.stats = addGame(save.data.stats, { score, turkeys: countTurkeys(game.rolls), perfect });
    save.data.scores = [...(save.data.scores ?? []), score].slice(-20);
    save.save();
    announceUnlocks(ctx);
    sfx.over();
    ui.gameOver({ rolls: game.rolls, score, best: prevBest, fresh: game.fresh, perfect });
    game.fresh = [];
    game.sync();
  }

  /** Once a frame. */
  game.update = (dt, time) => {
    const { player, runner } = ctx;
    game.t += dt;
    if (game.phase === 'aim' || game.phase === 'meter') {
      // The robot slides along the foul line to where you have set the ball.
      player.setOffset(player.offset + (game.throw.x - player.releaseDx - player.offset) * damp(10, dt));
      if (game.phase === 'meter') { game.meter.t += dt; game.meter.value = sweep(game.meter.t); ctx.ui.setMeter(game.meter.value); }
    } else if (game.phase === 'roll') {
      if (runner.state === 'settled') afterRoll();
    } else if (game.phase === 'react') {
      const long = game.pending?.strike ? 3.6 : 2.2;
      if (game.t > long - 0.9 && runner.state === 'settled') { runner.startSweep(); ctx.hearing.machine('sweep'); }
      if (game.t > long) {
        game.phase = 'sweep'; game.t = 0;
        if (!position(game.rolls).over) walkBack();
      }
    } else if (game.phase === 'sweep') {
      if (runner.state === 'settled') runner.startSweep();
      const pos = position(game.rolls);
      if (pos.over) { if (runner.state === 'idle' && game.t > 0.2) { game.phase = 'over'; finish(); } return; }
      if (runner.state === 'idle' && game.walked && game.t > 0.2) {
        game.standing = pos.standing === 10 ? Array(10).fill(true) : runner.standingNow();
        runner.rack(game.standing, pos.standing === 10);
        ready();
      }
    }
  };
  return game;
}
