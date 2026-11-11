/**
 * The other robots, bowling on the other lanes: each a bowler with a finish of its own and a skill, who aims into the pocket
 * (or at the pins left for a spare), bowls, dances on a strike, and goes on forever.
 */
import { createBowler } from './bowler.js';
import { aimAngle, SPOTS } from './lane.js';
import { createRunner } from './runner.js';
import { DANCE_LIST } from './progress.js';
import { BALL_PALETTES } from './palettes.js';
import { METALS_LIST } from './npc-looks.js';
import { pick, rand } from './util.js';

const gauss = () => { let s = 0; for (let i = 0; i < 4; i++) s += Math.random(); return (s - 2) * 1.7; };

const laneVolume = 0.12; // the other lanes are across the room

export function createNpc(GFX, scene, alley, lane, sfx, rig, { onEvent } = {}) {
  const look = pick(METALS_LIST);
  const palette = pick(BALL_PALETTES.filter((p) => !p.custom));
  const ball = alley.makeBall({ widthSegments: 96, heightSegments: 64, colors: palette, design: pick(['marble', 'spiral', 'flame', 'split', 'blotch']) });
  const bowler = createBowler(GFX, { finish: look, ball, detail: 0.5, x: lane.x });
  bowler.sound = (name) => sfx[name]?.(laneVolume * 0.7);
  scene.add(bowler.group);
  const runner = createRunner(GFX, scene, lane, { onEvent });
  const npc = {
    lane, bowler, runner, skill: rand(0.35, 0.95), frame: 0, ball: 0, wait: rand(3, 12), state: 'wait', dance: pick(DANCE_LIST).id, rolls: [],
  };
  bowler.dance = npc.dance;

  function plan(standing = runner.standingNow()) {
    const left = SPOTS.filter((_, i) => standing[i]);
    const fresh = left.length === 10;
    const speed = rand(6.8, 8.8);
    const hook = fresh ? rand(-0.5, 0.15) : 0;
    const startX = fresh ? rand(0.05, 0.4) : -left.reduce((s, p) => s + p.x, 0) / left.length * 0.6 + rand(-0.1, 0.2);
    const target = (fresh ? 0.075 : left.reduce((s, p) => s + p.x, 0) / left.length) + gauss() * 0.05 * (1.15 - npc.skill);
    const angle = aimAngle(startX, target, hook, speed);
    return { x: startX, angle, speed, hook };
  }

  // On its mark for the first ball.
  npc.throwOf = plan();
  bowler.reset(npc.throwOf.x - bowler.releaseDx);

  function beginBall() {
    npc.state = 'swing';
    bowler.bowl(scene, (at) => {
      runner.launch({ ...npc.throwOf, z: at[2], y: at[1] }, ball.group);
      npc.state = 'roll';
    });
  }

  /** The ball has settled: what fell, and how the robot takes it. */
  function settled() {
    const down = runner.knocked();
    const before = runner.standing.filter(Boolean).length;
    const strike = before === 10 && down === 10;
    const spare = !strike && before < 10 && down === before;
    runner.standing = runner.standingNow();
    npc.rolls.push(down);
    npc.clear = strike || spare || npc.ball >= 1 || down === before;
    npc.strike = strike;
    npc.state = 'react';
    npc.t = 0;
    bowler.react(strike ? 'dance' : spare ? 'cheer' : down === 0 ? 'shrug' : 'bow', npc.dance);
    if (strike) { rig?.celebrate?.(0.4); sfx.applause?.(laneVolume, 1.5); }
  }

  /** The reaction is over: the sweep clears the deck while the robot walks back. */
  function clearDeck() {
    runner.startSweep();
    sfx.sweep?.(laneVolume);
    npc.state = 'sweeping';
    npc.t = 0;
    npc.ready = false;
    // The next ball: from the pins that will be standing after the sweep.
    runner.standing = runner.standingNow();
    npc.ball++;
    if (npc.clear) npc.ball = 0;
    const standing = npc.clear ? Array(10).fill(true) : runner.standing;
    npc.next = standing;
    npc.throwOf = plan(standing);
    bowler.returnTo(npc.throwOf.x - bowler.releaseDx, () => { npc.ready = true; });
  }

  npc.update = (dt, time) => {
    bowler.update(dt, time);
    runner.update(dt, time);
    switch (npc.state) {
      case 'wait':
        npc.wait -= dt;
        if (npc.wait <= 0) beginBall();
        break;
      case 'roll':
        if (runner.state === 'settled') settled();
        break;
      case 'react':
        npc.t += dt;
        if (npc.t > (npc.strike ? 3.2 : 1.8)) clearDeck();
        break;
      case 'sweeping':
        if (runner.state === 'idle' && npc.ready) {
          if (npc.clear) { npc.frame = (npc.frame + 1) % 10; runner.rack(npc.next); } else runner.rack(npc.next, false);
          npc.state = 'wait';
          npc.wait = rand(4, 9); // a bowler takes their time
        }
        break;
      default: // swing, return: the bowler's own animation
    }
  };
  return npc;
}
