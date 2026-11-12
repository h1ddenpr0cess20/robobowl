/** Keys for Glow Golf: nudging the aim and power, the putt, and the commands for waiting and fighting. */
import { clamp } from '../util.js';

export function createGolfInput(ctx, actions) {
  const keys = new Set();
  addEventListener('keydown', (e) => {
    if (e.target?.tagName === 'INPUT' && e.target.type !== 'range') return;
    const k = e.key.toLowerCase();
    const { ui, game } = ctx;
    if (k === 'escape' && ui.modalOpen) { ui.close(); return; }
    if (k === 'm') { actions.mute(); return; }
    if (k === 'l') { ui.menu.toggle('locker'); return; }
    if (k === 'tab') { e.preventDefault(); ui.toggleCard(); return; }
    if (ui.modalOpen) return;
    if (k === 'f' && !e.repeat) { actions.fight(); return; }
    if (game.brawl) {
      if (k === 'j' || k === 'arrowleft') { if (!e.repeat) actions.punch('left'); } else if (k === 'k' || k === 'arrowright') { if (!e.repeat) actions.punch('right'); }
      if (k === 's' || k === 'arrowdown' || k === ' ') { actions.block(true); e.preventDefault(); }
      if (k.startsWith('arrow')) e.preventDefault();
      return;
    }
    if (k === 'v' && !e.repeat) { actions.fast(); return; }
    if ((k === ' ' || k === 'enter') && !e.repeat) { e.preventDefault(); actions.putt(); return; }
    if (k === 't') { actions.autoAim(); return; }
    keys.add(k);
    if (k.startsWith('arrow')) e.preventDefault();
  });
  addEventListener('keyup', (e) => {
    const k = e.key.toLowerCase();
    keys.delete(k);
    if (k === 's' || k === 'arrowdown' || k === ' ') actions.block(false);
  });
  addEventListener('blur', () => { keys.clear(); actions.block(false); });

  const has = (...ks) => ks.some((k) => keys.has(k));
  return {
    /** Moves the aim and the power by what is held, over `dt`. */
    poll(dt) {
      const { game, ui } = ctx;
      if (ui.modalOpen || game.brawl || game.turn?.step !== 'aim') return;
      const fine = keys.has('shift') ? 0.25 : 1;
      let aim = 0, power = 0;
      if (has('arrowleft', 'a', 'q')) aim -= 0.9 * dt * fine;
      if (has('arrowright', 'd', 'e')) aim += 0.9 * dt * fine;
      if (has('arrowup', 'w')) power += 0.6 * dt * fine;
      if (has('arrowdown', 's')) power -= 0.6 * dt * fine;
      if (aim || power) actions.aim({ offset: clamp(game.aim.offset + aim, -1.3, 1.3), power: clamp(game.aim.power + power, 0.05, 1) });
    },
  };
}
