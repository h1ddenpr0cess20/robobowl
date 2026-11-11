/** The camera director: which shot we are in, and the easing from one shot to the next. */
import { clamp, damp } from './util.js';

export function createDirector(GFX, stage, ctx) {
  const cam = { pos: new GFX.Vector3(1.5, 1.8, 6), look: new GFX.Vector3(0, 0.9, -4) };
  const want = { pos: new GFX.Vector3(), look: new GFX.Vector3(), rate: 3 };
  const d = { mode: 'aim', pinsCam: false, cam };

  /** Where the camera wants to be for the current shot. */
  function shot() {
    const { player, runner, me, game } = ctx;
    const px = player.group.position.x, pz = player.group.position.z;
    const ball = runner.roll?.ball;
    switch (d.mode) {
      case 'deliver':
        want.pos.set(px + 1.7, 1.15, pz + 2.1);
        want.look.set(px * 0.7, 0.62, Math.min(pz, 1) - 2.4);
        want.rate = 3.4;
        break;
      case 'roll':
        if (ball && !d.pinsCam && ball.z > -11) {
          want.pos.set(me.x + ball.x * 0.35, 0.95, Math.min(ball.z + 3.0, 2.6));
          want.look.set(me.x + ball.x * 0.7, 0.25, ball.z - 6);
          want.rate = 4.5;
        } else {
          d.pinsCam = true;
          want.pos.set(me.x + 0.35, 1.0, -12.9);
          want.look.set(me.x, 0.22, -18.3);
          want.rate = 2.8;
        }
        break;
      case 'react':
        // The pins first, then round to the robot in front.
        if (game.t < 1.1) { want.pos.set(me.x + 0.6, 1.2, -11); want.look.set(me.x, 0.25, -18.3); want.rate = 1.8; } else {
          want.pos.set(px + 0.9, 1.3, 3.5);
          want.look.set(px, 1.0, 0.4);
          want.rate = 1.8;
        }
        break;
      default: // aim: behind the robot's shoulder, the lane running away
        want.pos.set(px * 0.55 + 1.5, 1.95, pz + 4.4);
        want.look.set(px * 0.35, 0.85, -3.5);
        want.rate = 2.6;
    }
  }

  const baseLook = stage.look;
  stage.look = () => {
    baseLook();
    stage.camera.position.copy(cam.pos);
    stage.camera.lookAt(cam.look);
    stage.camera.updateMatrixWorld();
  };
  stage.target.set(0, 0, -8);

  d.update = (dt) => {
    shot();
    const k = damp(want.rate, dt);
    cam.pos.lerp(want.pos, k);
    cam.look.lerp(want.look, k);
    stage.target.set(0, 0, clamp(cam.look.z, -12, -2));
  };
  d.cut = () => { shot(); cam.pos.copy(want.pos); cam.look.copy(want.look); };
  return d;
}
