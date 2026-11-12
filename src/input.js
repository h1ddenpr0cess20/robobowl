/** Keys: nudging the throw while aiming, and the one-press commands. */
import { THROW_LIMITS } from './lane.js';
import { clamp } from './util.js';

export function createInput(ctx, actions) {
  const keys = new Set();
  addEventListener('keydown', (e) => {
    if (e.target?.tagName === 'INPUT' && e.target.type !== 'range') return;
    const k = e.key.toLowerCase();
    const { ui } = ctx;
    if (k === 'escape' && ui.modalOpen) { ui.close(); return; }
    if (k === 'escape') { actions.cancel(); return; }
    if (k === 'm') { actions.mute(); return; }
    if (k === 'l') { ui.menu.toggle('locker'); return; }
    if (ui.modalOpen) return;
    if ((k === ' ' || k === 'enter') && !e.repeat) {
      e.preventDefault();
      // (A focused button would also click on the key's release: that would be a second press of the meter.)
      if (e.target?.tagName === 'BUTTON') e.target.blur();
      actions.throwBall();
      return;
    }
    if (k === 't') { actions.autoAim(); return; }
    keys.add(k);
    if (k.startsWith('arrow')) e.preventDefault();
  });
  addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  addEventListener('blur', () => keys.clear());

  const has = (...ks) => ks.some((k) => keys.has(k));
  return {
    /** Moves the throw's settings by what is held, over `dt`. */
    poll(dt) {
      const { game, ui } = ctx;
      if (game.phase !== 'aim' || ui.modalOpen || game.over) return;
      const th = game.throw, fast = keys.has('shift') ? 3 : 1;
      let moved = false;
      const nudge = (key, d) => { th[key] = clamp(th[key] + d * dt * fast, ...THROW_LIMITS[key]); moved = true; };
      if (has('arrowleft', 'a')) nudge('x', -0.35);
      if (has('arrowright', 'd')) nudge('x', 0.35);
      if (has('q')) nudge('angle', -0.03);
      if (has('e')) nudge('angle', 0.03);
      if (!ctx.save.data.settings.meter) { // (with the meter on, power is the timing)
        if (has('arrowup', 'w')) nudge('speed', 3);
        if (has('arrowdown', 's')) nudge('speed', -3);
      }
      if (has('z')) nudge('hook', -1.1);
      if (has('x')) nudge('hook', 1.1);
      if (moved) actions.sync();
    },
  };
}
