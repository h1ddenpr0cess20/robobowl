/** The camera for the course: which shot we are in, and the easing from one to the next. */
import { clamp, damp } from '../util.js';

export function createDirector(GFX, stage, ctx) {
  const cam = { pos: new GFX.Vector3(0, 3, 6), look: new GFX.Vector3(0, 0.3, -4) };
  const want = { pos: new GFX.Vector3(), look: new GFX.Vector3(), rate: 3 };
  const d = { mode: 'intro', cam, focus: null, ball: null, aim: 0, mid: null, fighters: null };
  const dir = (a) => [Math.cos(a), Math.sin(a)];

  /** Where the camera wants to be for the current shot. */
  function shot() {
    const g = ctx.game;
    const f = d.focus ?? { x: 0, z: 0 };
    switch (d.mode) {
      case 'intro': { // high behind the tee, the hole running away
        const o = g.origin();
        want.pos.set(o[0] + 1.8, 3.4, o[1] + 5.2);
        want.look.set(o[0] - 0.2, 0, o[1] - 5.5);
        want.rate = 1.6;
        break;
      }
      case 'aim': { // over the shoulder of the golfer at the ball, looking the way it will go
        const [dx, dz] = dir(d.aim);
        want.pos.set(f.x - dx * 3.1 - dz * 0.9, 2.1, f.z - dz * 3.1 + dx * 0.9);
        want.look.set(f.x + dx * 2.4, 0.05, f.z + dz * 2.4);
        want.rate = 3.2;
        break;
      }
      case 'watch': { // the same from a little further back and higher: someone else is putting
        const [dx, dz] = dir(d.aim);
        want.pos.set(f.x - dx * 3.8 - dz * 1.4, 2.4, f.z - dz * 3.8 + dx * 1.4);
        want.look.set(f.x + dx * 1.8, 0.1, f.z + dz * 1.8);
        want.rate = 2.4;
        break;
      }
      case 'roll': { // behind and above the ball as it goes
        const b = d.ball;
        const sp = Math.hypot(b.vx, b.vz);
        const [dx, dz] = sp > 0.2 ? [b.vx / sp, b.vz / sp] : dir(d.aim);
        // (A little to the side and high, so the robot that struck it is not in the way.)
        want.pos.set(f.x - dx * 2.9 - dz * 1.1, 2.0, f.z - dz * 2.9 + dx * 1.1);
        want.look.set(f.x + dx * 1.3, 0.05, f.z + dz * 1.3);
        want.rate = 2.6;
        break;
      }
      case 'cup': {
        want.pos.set(f.x + 0.9, 0.85, f.z + 1.6);
        want.look.set(f.x, 0.25, f.z);
        want.rate = 3;
        break;
      }
      case 'brawl': { // from the side, both fighters in shot
        const m = d.mid, v = d.fighters;
        want.pos.set(m.x + v.sideX * 3.6, 1.4, m.z + v.sideZ * 3.6);
        want.look.set(m.x, 0.95, m.z);
        want.rate = 3.4;
        break;
      }
      case 'all': { // the whole course from above (for looking at it)
        want.pos.set(0, 44, 14);
        want.look.set(0, 0, -23);
        want.rate = 4;
        break;
      }
      default: { // between holes: the whole hole from above
        const o = g.origin();
        want.pos.set(o[0] + 2.6, 5.5, o[1] + 4.5);
        want.look.set(o[0] - 0.3, 0, o[1] - 6);
        want.rate = 1.4;
      }
    }
  }

  const baseLook = stage.look;
  stage.look = () => {
    baseLook();
    stage.camera.position.copy(cam.pos);
    stage.camera.lookAt(cam.look);
    stage.camera.updateMatrixWorld();
  };

  d.update = (dt) => {
    shot();
    const k = damp(want.rate, dt);
    cam.pos.lerp(want.pos, k);
    cam.look.lerp(want.look, k);
    stage.target.set(clamp(cam.look.x, -14, 14), 0, clamp(cam.look.z, -44, 6));
  };
  d.cut = () => { shot(); cam.pos.copy(want.pos); cam.look.copy(want.look); };
  return d;
}
