/**
 * The round of Glow Golf: nine holes, four robots, one ball each. On the tee the player who scored best on the last hole goes
 * first; after that it is whoever is farthest from the hole, the way real golf is played, so the robots take their turns while you
 * wait for yours. Waiting is part of it: you can speed things along, or, if you are impatient, go and have it out with whoever is
 * holding the game up, with your fists (both of you put your putters on the ground first).
 *
 * This file plays the rules out on the scene; the rules themselves are in rules.js and physics.js, the robots' shots in ai.js.
 */
import { HOLES, TEE, benchOf, toGo } from './holes.js';
import { BALL_R, createSim, newBall } from './physics.js';
import { plan } from './ai.js';
import { FIGHT, MAX_STROKES, damageOf, honours, labelFor, nextToPlay, reactionFor, winnerOf } from './rules.js';
import { PUNCHES } from './golfer.js';
import { holeOrigin } from './world.js';
import { addBrawl, addHole, addRound } from '../progress.js';
import { clamp } from '../util.js';

const wrapPi = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const rand = (a, b) => a + Math.random() * (b - a);

export function createGame(GFX, ctx) {
  const { scene, course, players, ui, director, sfx, save } = ctx;
  const gs = sfx.golf;
  const game = {
    holeIndex: 0, hole: HOLES[0], sim: createSim(HOLES[0]), clock: 0, phase: 'intro', t: 0, turn: null,
    order: players.map((p) => p.id), scores: players.map(() => Array(HOLES.length).fill(null)),
    aim: { base: 0, offset: 0, power: 0.55 }, fast: false, brawl: null, over: false, putts: 0, announced: new Set(), fresh: [],
  };
  ctx.game = game;
  const me = players[0];

  const origin = () => holeOrigin(game.holeIndex);
  game.origin = origin;
  const world = (local, i = game.holeIndex) => { const [ox, oz] = holeOrigin(i); return [ox + local[0], oz + local[1]]; };
  const ballWorld = (p) => world([p.ball.x, p.ball.z]);
  const playerTurn = () => game.turn?.player === me;
  /** How loud a sound at (x, z) is from where the camera is. */
  const volAt = (x, z) => clamp(7 / Math.max(1, Math.hypot(director.cam.pos.x - x, director.cam.pos.z - z)), 0.12, 1);

  // ——— the ball's own sounds
  function onEvent(e) {
    const [x, z] = world(e.at);
    const v = volAt(x, z);
    switch (e.type) {
      case 'wall': gs.wall(v, e.speed); break;
      case 'bumper': gs.bumper(v, e.speed); break;
      case 'blade': gs.blade(v, e.speed); break;
      case 'portal': gs.portal(v); break;
      case 'water': gs.water(v); break;
      case 'lip': gs.lip(v); break;
      default:
    }
  }

  const idleSpot = (k) => { const [bx, bz] = benchOf(game.hole); return [bx - (k % 2) * 0.55, bz - k * 0.95]; };
  function sendToBench(p, run = false) {
    const [x, z] = world(idleSpot(players.indexOf(p)));
    p.golfer.walkTo(x, z, { run, yaw: Math.atan2(world(TEE)[0] - x, world(TEE)[1] - z) });
  }

  // ——— a hole
  function startHole(i) {
    game.holeIndex = i; game.hole = HOLES[i];
    game.sim = createSim(game.hole, { onEvent });
    game.sim.time = game.clock;
    for (const p of players) {
      p.ball = newBall(TEE); p.strokes = 0; p.done = false; p.view.group.visible = true;
      p.view.setAt(new GFX.Vector3(...[world(TEE)[0], 0, world(TEE)[1]]));
      p.golfer.settle();
      p.golfer.pickUpPutter();
    }
    players.forEach((p, k) => {
      const [x, z] = world(idleSpot(k));
      const [tx, tz] = world(TEE);
      p.golfer.place(x, z, Math.atan2(tx - x, tz - z));
    });
    // The honours: who scored best on the last hole goes first.
    if (i === 0) game.order = players.map((p) => p.id);
    else game.order = honours(game.order, Object.fromEntries(players.map((p, k) => [p.id, game.scores[k][i - 1]])));
    game.phase = 'intro'; game.t = 0; game.turn = null;
    director.mode = 'intro'; director.cut();
    ui.setHole(game.hole, i);
    ui.setStatus(`Hole ${i + 1}: ${game.hole.name}`);
    ui.setControls(null);
    ui.setScores(players, game.scores, i);
    ui.banner(`HOLE ${i + 1}`, 'spare');
    ui.setWaiting(false);
  }

  /** The way a ball at the player's place would go to get round: the next corner of the path. */
  function baseAngle(ball) {
    const path = game.hole.path;
    let best = { d: Infinity, i: 0 };
    for (let i = 0; i < path.length - 1; i++) {
      const [ax, az] = path[i], [bx, bz] = path[i + 1];
      const t = clamp(((ball.x - ax) * (bx - ax) + (ball.z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2), 0, 1);
      const d = Math.hypot(ball.x - (ax + (bx - ax) * t), ball.z - (az + (bz - az) * t));
      if (d < best.d) best = { d, i };
    }
    let [tx, tz] = path[best.i + 1];
    // Close to a corner already: on to the next.
    if (Math.hypot(tx - ball.x, tz - ball.z) < 0.4 && best.i + 2 < path.length) [tx, tz] = path[best.i + 2];
    return Math.atan2(tz - ball.z, tx - ball.x);
  }

  function nextTurn() {
    const next = nextToPlay(players.map((p) => ({ id: p.id, done: p.done, strokes: p.strokes, ball: p.ball })), game.hole, game.order);
    if (!next) { endHole(); return; }
    beginTurn(players.find((p) => p.id === next.id));
  }

  function beginTurn(p) {
    game.phase = 'turn';
    const turn = game.turn = { player: p, step: 'walk', t: 0, plan: null, angle: 0 };
    const [bx, bz] = ballWorld(p);
    for (const o of players) if (o !== p && !o.done) { o.golfer.facing(bx, bz); }
    if (p.isPlayer) {
      game.aim.base = baseAngle(p.ball);
      game.aim.offset = 0;
      turn.angle = game.aim.base;
    } else {
      turn.plan = plan(game.sim, p.ball, { skill: p.skill });
      turn.angle = turn.plan.angle;
    }
    director.focus = { x: bx, z: bz };
    director.aim = turn.angle;
    director.ball = p.ball;
    director.mode = p.isPlayer ? 'aim' : 'watch';
    ui.setStatus(p.isPlayer ? 'Your turn' : `${p.name} is up…`);
    ui.setWaiting(!p.isPlayer);
    ui.setControls(null);
    ui.setScores(players, game.scores, game.holeIndex, p);
    p.golfer.takeAddress(bx, bz, turn.angle);
    if (p.isPlayer) game.fast = false;
  }

  /** The player's controls: where the putt is aimed (relative to the way round) and how hard. */
  function aimed() {
    const turn = game.turn;
    turn.angle = game.aim.base + game.aim.offset;
    director.aim = turn.angle;
    const [bx, bz] = ballWorld(turn.player);
    turn.player.golfer.aim(bx, bz, turn.angle);
    ui.setControls(game.aim, true);
  }
  game.setAim = (patch) => {
    if (game.phase !== 'turn' || game.turn?.step !== 'aim' || game.brawl) return;
    Object.assign(game.aim, patch);
    game.aim.offset = clamp(game.aim.offset, -1.3, 1.3);
    game.aim.power = clamp(game.aim.power, 0.05, 1);
    aimed();
  };
  game.autoAim = () => {
    if (game.turn?.step !== 'aim' || game.brawl) return;
    // The assist is a help, not a hole-in-one button: it reads the green but carries the putt out like a middling player.
    const best = plan(game.sim, me.ball, { skill: 0.55 });
    game.setAim({ offset: wrapPi(best.angle - game.aim.base), power: best.power });
  };

  game.putt = () => {
    if (game.phase !== 'turn' || game.turn?.step !== 'aim' || game.brawl || ui.modalOpen) return;
    startStroke(game.aim.power);
  };

  function startStroke(power) {
    const turn = game.turn, p = turn.player;
    turn.step = 'stroke';
    ui.setControls(null);
    ui.setWaiting(false);
    const angle = turn.angle;
    const ok = p.golfer.putt(power, {
      onImpact: () => {
        const [bx, bz] = ballWorld(p);
        game.sim.putt(p.ball, angle, power);
        p.strokes++; game.putts++;
        gs.putt(volAt(bx, bz), power);
        turn.step = 'roll';
        director.mode = 'roll';
        director.ball = p.ball;
      },
      onDone: () => { p.golfer.settle(); sendToBench(p); },
    });
    if (!ok) turn.step = 'aim';
  }

  /** The ball has stopped, or dropped, or drowned: what that means. */
  function resolve() {
    const turn = game.turn, p = turn.player, b = p.ball;
    const [bx, bz] = ballWorld(p);
    if (b.state === 'holed') {
      p.done = true;
      record(p);
      const label = labelFor(p.strokes, game.hole.par);
      gs.cup(volAt(bx, bz));
      director.mode = 'cup'; director.focus = { x: bx, z: bz };
      p.view.group.visible = false;
      const kind = reactionFor(p.strokes, game.hole.par);
      p.golfer.react(kind, p.dance);
      if (kind === 'dance' || kind === 'cheer') { gs.fanfare(0.8); sfx.applause(0.7, 1.6); ctx.rigs.celebrate(kind === 'dance' ? 1 : 0.6); }
      ui.banner(p.isPlayer || kind === 'dance' ? label : `${p.name}: ${label}`, kind === 'dance' ? 'gold' : kind === 'cheer' ? 'spare' : 'miss');
      if (kind === 'dance' && p.isPlayer) ctx.effects.burst({ at: [bx, 1.4, bz], count: 60, mesh: (i) => new GFX.Mesh(ctx.paper, ctx.papers[i % ctx.papers.length]), speed: 3, up: 5, life: 2.4, spin: 12, drag: 1.5, floaty: 0.35, bounce: 0 });
      turn.step = 'after'; turn.t = 0; turn.hold = kind === 'dance' ? 2.8 : kind === 'cheer' ? 1.8 : 1.0;
      ui.setScores(players, game.scores, game.holeIndex, p);
      return;
    }
    if (b.state === 'water') {
      p.strokes++;
      ui.banner('SPLASH! +1', 'miss');
      turn.step = 'after'; turn.t = 0; turn.hold = 1.3; turn.water = true;
      return;
    }
    // At rest on the course: up to the stroke limit it is the next turn; at it the ball is picked up.
    if (p.strokes >= MAX_STROKES) {
      p.done = true; p.pickedUp = true;
      record(p);
      p.view.group.visible = false;
      ui.toast(`${p.isPlayer ? 'You pick' : `${p.name} picks`} up at ${MAX_STROKES} strokes`, 'unlock');
      p.golfer.react('shrug');
    }
    turn.step = 'after'; turn.t = 0; turn.hold = p.done ? 1.2 : 0.25;
  }

  /** Writes a player's score for this hole (and the stats, for you). */
  function record(p) {
    const k = players.indexOf(p);
    game.scores[k][game.holeIndex] = Math.min(p.strokes, MAX_STROKES + 2);
    if (p.isPlayer) {
      save.data.stats = addHole(save.data.stats, { strokes: p.strokes, par: game.hole.par });
      save.save();
      ctx.announce?.();
    }
    ui.setScores(players, game.scores, game.holeIndex, p, true);
  }

  function afterTurn() {
    const turn = game.turn, p = turn.player;
    if (turn.water) {
      game.sim.drop(p.ball);
      p.view.setAt(new GFX.Vector3(...[ballWorld(p)[0], 0, ballWorld(p)[1]]));
      if (p.strokes >= MAX_STROKES) { p.done = true; p.pickedUp = true; record(p); p.view.group.visible = false; }
    }
    if (p.golfer.state === 'react') { p.golfer.settle(); sendToBench(p); }
    nextTurn();
  }

  function endHole() {
    game.phase = 'between'; game.t = 0;
    director.mode = 'between';
    ui.setWaiting(false);
    ui.setControls(null);
    ui.setStatus(`${game.hole.name}: ${labelFor(me.strokes, game.hole.par)}`);
    ui.setScores(players, game.scores, game.holeIndex, null, true);
    for (const p of players) { if (p.golfer.state === 'react') { p.golfer.settle(); } }
  }

  function finishRound() {
    game.phase = 'over'; game.over = true;
    const totals = players.map((p, k) => ({ player: p, total: game.scores[k].reduce((s, v) => s + (v ?? 0), 0) }));
    save.data.stats = addRound(save.data.stats, { total: totals[0].total });
    save.data.golfScores = [...(save.data.golfScores ?? []), totals[0].total].slice(-20);
    save.save();
    ctx.announce?.();
    sfx.over();
    ui.roundOver(totals, game.scores, HOLES);
    ui.setStatus('Round over');
  }

  game.newRound = () => {
    game.scores = players.map(() => Array(HOLES.length).fill(null));
    game.over = false; game.putts = 0;
    ui.closeModal();
    startHole(0);
  };

  // ——— waiting, and the fight
  game.toggleFast = () => { if (!playerTurn()) { game.fast = !game.fast; ui.setFast(game.fast); } };
  const nearTurn = () => game.phase === 'turn' && game.turn && !playerTurn() && ['walk', 'think'].includes(game.turn.step) && !game.brawl;
  game.canFight = () => nearTurn();

  game.fight = () => {
    if (game.brawl) { endBrawl({ yielded: true }); return; }
    if (!nearTurn() || ui.modalOpen) return;
    const foe = game.turn.player;
    game.fast = false; ui.setFast(false);
    const fg = foe.golfer, mg = me.golfer;
    // The foe stops where it is; you run over to it.
    fg.target = null; fg.state = 'idle'; fg.fx.a = 0;
    const [fx, fz] = [fg.group.position.x, fg.group.position.z];
    const [mx, mz] = [mg.group.position.x, mg.group.position.z];
    const dist = Math.hypot(mx - fx, mz - fz) || 1;
    const sx = fx + ((mx - fx) / dist) * 1.15, sz = fz + ((mz - fz) / dist) * 1.15;
    const b = game.brawl = { foe, step: 'run', t: 0, hp: { me: FIGHT.hp, foe: FIGHT.hp }, cool: { me: 0, foe: rand(0.6, 1.2) }, blocking: false, blows: [], spot: [sx, sz], foePos: [fx, fz], over: null };
    // Facing: a stance for each, turned to the other.
    const yawMe = Math.atan2(fx - sx, fz - sz), yawFoe = Math.atan2(sx - fx, sz - fz);
    b.yaw = { me: yawMe, foe: yawFoe };
    mg.walkTo(sx, sz, { run: true, yaw: yawMe, onArrive: () => beginFight() });
    fg.facing(sx, sz);
    director.mode = 'brawl';
    director.mid = { x: (fx + sx) / 2, z: (fz + sz) / 2 };
    const ang = Math.atan2(sz - fz, sx - fx);
    director.fighters = { sideX: -Math.sin(ang), sideZ: Math.cos(ang) };
    ui.setWaiting(false);
    ui.setStatus('Taking too long…');
    ui.banner('GET HIM!', 'miss');
  }

  function beginFight() {
    const b = game.brawl;
    if (!b || b.step !== 'run') return;
    const { foe } = b;
    for (const [g, yaw] of [[me.golfer, b.yaw.me], [foe.golfer, b.yaw.foe]]) {
      g.face = yaw; g.group.rotation.y = yaw;
      g.dropPutter(scene);
      g.stance();
    }
    b.step = 'fight'; b.t = 0;
    ui.setBrawl({ me: b.hp.me, foe: b.hp.foe, foeName: foe.name });
    ui.banner('FIGHT!', 'gold');
  }

  /** A blow from you: `hand` is 'left' or 'right'. */
  game.punch = (hand) => {
    const b = game.brawl;
    if (!b || b.step !== 'fight' || b.cool.me > 0) return;
    const g = me.golfer;
    if (g.fight?.clip !== 'stance') return;
    const move = PUNCHES[hand][Math.random() < 0.6 ? 0 : 1];
    throwBlow('me', move);
  };
  game.block = (on) => { if (game.brawl) game.brawl.blocking = on; };

  function throwBlow(who, move) {
    const b = game.brawl;
    const g = who === 'me' ? me.golfer : b.foe.golfer;
    const land = g.punch(move.move, move.dur);
    if (land === null) return;
    b.cool[who] = move.dur + FIGHT.cooldown * rand(0.8, 1.4);
    b.blows.push({ who, move: move.move, at: b.t + land });
  }

  function updateBrawl(dt) {
    const b = game.brawl;
    b.t += dt;
    if (b.step === 'run') return;
    const foeG = b.foe.golfer, meG = me.golfer;
    if (b.step === 'fight') {
      b.cool.me = Math.max(0, b.cool.me - dt); b.cool.foe = Math.max(0, b.cool.foe - dt);
      // The foe throws a blow now and then.
      if (b.cool.foe <= 0 && foeG.fight?.clip === 'stance') {
        const hand = Math.random() < 0.5 ? 'left' : 'right';
        throwBlow('foe', PUNCHES[hand][Math.random() < 0.55 ? 0 : 1]);
      }
      // Blows land.
      for (const blow of b.blows) {
        if (blow.done || b.t < blow.at) continue;
        blow.done = true;
        const hitter = blow.who === 'me' ? meG : foeG, target = blow.who === 'me' ? foeG : meG;
        const tkey = blow.who === 'me' ? 'foe' : 'me';
        if (hitter.fight?.clip !== 'attack') continue; // knocked out of it
        // A blow lands on someone standing with their guard up, or on someone who is not guarding at all.
        const guarding = tkey === 'me' ? b.blocking && target.fight?.clip === 'stance' : target.fight?.clip === 'stance' && Math.random() < 0.3;
        const dmg = damageOf(blow.move, Math.random(), guarding);
        b.hp[tkey] = Math.max(0, b.hp[tkey] - dmg);
        const [x, z] = [target.group.position.x, target.group.position.z];
        if (guarding) gs.block(volAt(x, z));
        else { target.flinch(); gs.punch(volAt(x, z), dmg / 18); ctx.stage.shake = Math.max(ctx.stage.shake, 0.03); }
        ui.setBrawl({ me: b.hp.me, foe: b.hp.foe, foeName: b.foe.name });
        const won = winnerOf({ hp: b.hp.me, who: 'me' }, { hp: b.hp.foe, who: 'foe' });
        if (won) { knockOut(won.who === 'me' ? 'foe' : 'me'); break; }
      }
      b.blows = b.blows.filter((x) => !x.done);
    } else if (b.step === 'ko') {
      if (b.t > 0.9 && !b.rose) { b.rose = true; (b.loser === 'me' ? meG : foeG).getUp(); }
      if (b.t > 3.2) endBrawl({ loser: b.loser });
    }
  }

  function knockOut(loser) {
    const b = game.brawl;
    b.step = 'ko'; b.t = 0; b.loser = loser; b.blows = [];
    (loser === 'me' ? me : b.foe).golfer.knockOut();
    (loser === 'me' ? b.foe : me).golfer.react('cheer');
    gs.bell(0.9);
    ui.banner('K.O.!', 'gold');
  }

  function endBrawl({ loser = null, yielded = false } = {}) {
    const b = game.brawl;
    if (!b) return;
    game.brawl = null;
    ui.setBrawl(null);
    const { foe } = b;
    for (const p of [me, foe]) {
      p.golfer.endFight();
      p.golfer.pickUpPutter();
      p.golfer.settle();
    }
    if (loser && !yielded) {
      const loserPlayer = loser === 'me' ? me : foe;
      // The loser has a stroke added: for ungentlemanly conduct, or for being on the floor.
      loserPlayer.strokes++;
      if (loserPlayer.done) record(loserPlayer);
      ui.toast(`${loserPlayer.isPlayer ? 'You take' : `${foe.name} takes`} a one stroke penalty`, 'unlock');
      save.data.stats = addBrawl(save.data.stats, { won: loser === 'foe' });
      save.save();
      ctx.announce?.();
      ui.banner(loser === 'foe' ? 'YOU WIN!' : 'YOU LOSE', loser === 'foe' ? 'gold' : 'miss');
    }
    sendToBench(me, true);
    // The game goes on from the foe's turn.
    game.turn = null;
    if (foe.done) nextTurn(); else beginTurn(foe);
  }

  // ——— the frame
  game.update = (rawDt, time) => {
    const dt = rawDt * (game.fast && !playerTurn() ? 3 : 1);
    game.t += dt;
    const sim = game.sim;
    const rolling = game.turn?.step === 'roll' ? game.turn.player.ball : null;
    if (rolling) sim.advance(rolling, dt); else sim.tick(dt);
    game.clock = sim.time;

    if (game.brawl) updateBrawl(dt);
    else if (game.phase === 'intro') { if (game.t > 1.8) nextTurn(); }
    else if (game.phase === 'between') {
      if (game.t > 2.0 && game.holeIndex + 1 < HOLES.length) startHole(game.holeIndex + 1);
      else if (game.t > 2.0) finishRound();
    } else if (game.phase === 'turn' && game.turn) {
      const turn = game.turn, p = turn.player;
      turn.t += dt;
      switch (turn.step) {
        case 'walk':
          if (p.golfer.state === 'address') {
            if (p.isPlayer) { turn.step = 'aim'; aimed(); ui.setStatus('Your turn: aim and putt'); } else { turn.step = 'think'; turn.think = rand(0.3, 0.7); }
          }
          break;
        case 'think':
          turn.think -= dt;
          if (turn.think <= 0) startStroke(turn.plan.power);
          break;
        case 'roll': {
          const b = p.ball;
          director.focus = { x: ballWorld(p)[0], z: ballWorld(p)[1] };
          if (b.state !== 'rolling') resolve();
          break;
        }
        case 'after':
          if (turn.t >= (turn.hold ?? 0.5)) afterTurn();
          break;
        default:
      }
    }

    // The balls and the robots.
    for (const p of players) {
      const [x, z] = ballWorld(p);
      p.view.setAt(new GFX.Vector3(x, 0, z));
      // On the tee only the ball in play shows; the rest are put down as each player takes a turn.
      p.view.group.visible = !p.done && (p.strokes > 0 || p === game.turn?.player);
      p.golfer.update(dt, time);
    }
    course.update(game.clock);
    // The guide: only while you aim.
    const aiming = game.turn?.step === 'aim' && playerTurn() && !game.brawl && !ui.modalOpen && save.data.settings.guide;
    ctx.guide.update(aiming ? ballWorld(me) : null, game.turn?.angle ?? 0, game.sim.ray, origin(), 24);
  };

  game.start = () => startHole(0);
  return game;
}
