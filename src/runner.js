/**
 * Runs the pins and the ball of one lane: the simulation (lane.js) drawn onto the lane's pins, the sweep that clears the
 * fallen pins, and the pins coming down onto the deck for a new rack. The player's lane and every other lane use one.
 */
import { createPins, createRoll, HEAD_Z, LANE, SPOTS } from './lane.js';
import { posePin } from './world.js';

const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

export function createRunner(GFX, scene, lane, { onEvent = null } = {}) {
  const bar = new GFX.Mesh(new GFX.BoxGeometry(LANE.width + 0.4, 0.1, 0.12), new GFX.MeshStandardMaterial({ color: '#222029', roughness: 0.3, metalness: 0.7 }));
  bar.visible = false;
  scene.add(bar);
  const q = new GFX.Quaternion();
  const runner = {
    lane, pins: createPins(), roll: null, ball: null, time: 0,
    sweep: null, // { t }
    drops: new Map(), // pin id -> drop time left
    standing: Array(10).fill(true),
    state: 'idle', // idle | rolling | settled | sweeping
    /** Puts the pins that are `standing` on the deck (those that were not already there come down from above). */
    rack(standing = Array(10).fill(true), animate = true) {
      const was = runner.pins;
      runner.pins = createPins(standing);
      runner.standing = [...standing];
      runner.pins.forEach((p, i) => {
        const g = lane.pins[i];
        if (!standing[i]) { g.visible = false; return; }
        g.visible = true; g.position.set(lane.x + p.x, 0, p.z); g.rotation.set(0, 0, 0);
        if (animate && (!was[i] || was[i].state !== 'up')) runner.drops.set(i, 0.5 + i * 0.015);
      });
      runner.state = 'idle';
      if (animate && runner.drops.size) onEvent?.({ type: 'racking', lane });
    },
    /** Starts a ball: `throwOf` is { x (across the lane), angle, speed, hook, z, y }; the ball is `mesh` (a bowling ball's group). */
    launch(throwOf, mesh) {
      runner.roll = createRoll(runner.pins, throwOf);
      runner.ball = mesh;
      runner.state = 'rolling';
      runner.spin = new GFX.Quaternion();
      if (!mesh.parent) scene.add(mesh);
      mesh.visible = true;
    },
    /** What is standing after a roll. */
    standingNow() { return runner.pins.map((p) => p.state === 'up'); },
    /** Pins knocked down by the ball that has just settled. */
    knocked() { return runner.pins.filter((p, i) => runner.standing[i] && p.state !== 'up').length; },
    startSweep() { runner.sweep = { t: 0 }; bar.visible = true; runner.state = 'sweeping'; },
    update(dt, time) {
      runner.time += dt;
      if (runner.drops.size) {
        for (const [i, t] of [...runner.drops]) {
          const left = t - dt;
          const g = lane.pins[i];
          if (left > 0) runner.drops.set(i, left);
          if (left <= 0) { runner.drops.delete(i); g.position.y = 0; if (onEvent) onEvent({ type: 'rack', at: [lane.x + SPOTS[i].x, SPOTS[i].z] }); }
          else { g.position.y = Math.max(0, left - 0.1) * 1.2; }
          if (left > 0) g.visible = true;
        }
      }
      const r = runner.roll;
      if (runner.state === 'rolling' && r) {
        let n = Math.min(24, Math.ceil(dt * 240));
        const h = dt / n;
        while (n--) {
          r.step(h);
          if (r.events.length) { for (const e of r.events) onEvent?.({ ...e, lane }); r.events.length = 0; }
          if (r.settled) break;
        }
        const b = r.ball;
        runner.ball.position.set(lane.x + b.x, b.y, b.z);
        if (!b.pit) {
          // Rolling: turned about the axis across its path by the distance it covers.
          const sp = Math.hypot(b.vx, b.vz) * dt, ang = sp / 0.108;
          if (sp > 0) {
            const ax = new GFX.Vector3(b.vz, 0, -b.vx).normalize();
            // A ball rolling along (vx, vz) turns about up × heading: its top goes the way it is going.
            q.setFromAxisAngle(ax, ang);
            runner.ball.quaternion.premultiply(q);
          }
        }
        if (b.done) runner.ball.visible = false;
        for (let i = 0; i < 10; i++) {
          if (runner.drops.has(i)) continue;
          const p = r.pins[i];
          if (p.state !== 'gone') posePin(GFX, lane.pins[i], p, lane.x, runner.time);
        }
        if (r.settled) runner.state = 'settled';
      } else if (runner.state === 'idle') {
        // Standing pins wobble out any last bit.
        for (let i = 0; i < 10; i++) {
          const p = runner.pins[i];
          if (p.state === 'up' && p.wobble > 0.001 && !runner.drops.has(i)) { p.wobble *= Math.exp(-4 * dt); posePin(GFX, lane.pins[i], p, lane.x, runner.time); }
        }
      }
      if (runner.sweep) {
        const s = runner.sweep;
        s.t += dt;
        const u = smooth(s.t / 1.5);
        const z = HEAD_Z + 1.2 - u * 2.4; // from over the pins' front, down into the pit
        bar.position.set(lane.x, u < 0.15 ? 0.7 - u * 3.6 : 0.16, z);
        if (u < 0.15) bar.position.y = 0.7 - (u / 0.15) * 0.56;
        for (let i = 0; i < 10; i++) {
          const p = runner.pins[i];
          if (p.state === 'up' || p.state === 'gone') continue;
          const g = lane.pins[i];
          if (z - 0.2 < (p.state === 'pit' ? 99 : p.z)) { g.visible = false; p.state = 'gone'; }
        }
        if (s.t > 1.9) { runner.sweep = null; bar.visible = false; runner.state = 'idle'; }
      }
    },
    get busy() { return runner.state === 'rolling' || runner.state === 'sweeping'; },
    dispose() { scene.remove(bar); },
  };
  runner.rack(Array(10).fill(true), false);
  return runner;
}
