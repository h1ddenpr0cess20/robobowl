/**
 * The other robots, bowling on the other lanes: each a bowler with a finish of its own and a skill, who aims into the pocket
 * (or at the pins left for a spare), bowls, dances on a strike, and goes on forever.
 */
import { createBowler } from './bowler.js';
import { aimAngle, createPins, HEAD_Z, SPOTS, trajectory } from './lane.js';
import { createRunner } from './runner.js';
import { BALL_PALETTES, DANCE_LIST, PIN_PALETTES } from './progress.js';
import { METALS_LIST } from './npc-looks.js';

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (xs) => xs[Math.floor(Math.random() * xs.length)];
const gauss = () => { let s = 0; for (let i = 0; i < 4; i++) s += Math.random(); return (s - 2) * 1.7; };

export function createNpc(GFX, scene, alley, lane, sfx, rig, { onEvent } = {}) {
  const look = pick(METALS_LIST);
  const palette = pick(BALL_PALETTES);
  const ball = alley.makeBall({ widthSegments: 96, heightSegments: 64, colors: palette, design: pick(['marble', 'spiral', 'flame', 'split', 'blotch']) });
  const bowler = createBowler(GFX, { finish: look, ball, detail: 0.5, x: lane.x });
  scene.add(bowler.group);
  const runner = createRunner(GFX, scene, lane, { onEvent });
  const npc = {
    lane, bowler, runner, skill: rand(0.35, 0.95), frame: 0, ball: 0, wait: rand(0.5, 5), state: 'wait', dance: pick(DANCE_LIST).id, rolls: [],
  };
  bowler.dance = npc.dance;

  function plan() {
    const standing = runner.standingNow();
    const left = SPOTS.filter((_, i) => standing[i]);
    const fresh = left.length === 10;
    const speed = rand(7.2, 9.6);
    const hook = fresh ? rand(-0.5, 0.15) : 0;
    const startX = fresh ? rand(0.05, 0.4) : -left.reduce((s, p) => s + p.x, 0) / left.length * 0.6 + rand(-0.1, 0.2);
    const target = (fresh ? 0.075 : left.reduce((s, p) => s + p.x, 0) / left.length) + gauss() * 0.05 * (1.15 - npc.skill);
    const angle = aimAngle(startX, target, hook, speed);
    return { x: startX, angle, speed, hook };
  }

  function beginBall() {
    const throwOf = plan();
    npc.throwOf = throwOf;
    bowler.reset(throwOf.x - bowler.releaseDx);
    npc.state = 'swing';
    bowler.bowl(scene, (at) => {
      const t = { ...npc.throwOf, x: at[0] - lane.x, z: at[2], y: at[1] };
      runner.launch(t, ball.group);
      sfx.rack?.(0);
      npc.state = 'roll';
    });
  }

  npc.update = (dt, time, beat) => {
    bowler.update(dt, time);
    runner.update(dt, time);
    if (npc.state === 'wait') {
      npc.wait -= dt;
      if (npc.wait <= 0) beginBall();
    } else if (npc.state === 'roll' && runner.state === 'settled') {
      const down = runner.knocked();
      const before = runner.standing.filter(Boolean).length;
      const strike = before === 10 && down === 10;
      const spare = before < 10 && down === before;
      runner.standing = runner.standingNow();
      npc.rolls.push(down);
      npc.state = 'react';
      npc.t = 0;
      bowler.react(strike ? 'dance' : spare ? 'cheer' : down === 0 ? 'shrug' : 'bow', npc.dance);
      if (strike) rig?.celebrate?.(0.5);
      npc.clear = strike || spare || npc.ball >= 1 || down === before;
      npc.strike = strike;
    } else if (npc.state === 'react') {
      npc.t += dt;
      if (npc.t > (npc.strike ? 3.4 : 1.8)) {
        runner.startSweep();
        sfx.sweep?.(0.1);
        npc.state = 'sweeping';
        npc.t = 0;
        bowler.reset(0);
      }
    } else if (npc.state === 'sweeping') {
      npc.t += dt;
      if (runner.state === 'idle') {
        npc.ball++;
        if (npc.clear) { npc.ball = 0; npc.frame = (npc.frame + 1) % 10; runner.rack(Array(10).fill(true)); }
        else runner.rack(runner.standingNow(), false);
        npc.state = 'wait';
        npc.wait = rand(2, 7);
      }
    }
  };
  return npc;
}
