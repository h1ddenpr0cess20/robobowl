/** Dressing the alley in what is equipped, and telling the player what is newly unlocked. */
import { BALL_PALETTES, catalogItem, PIN_PALETTES, sanitize, SECTIONS } from './progress.js';

export const palOf = (list, id) => list.find((p) => p.id === id) ?? list[0];

/** Puts the saved loadout on the robot, the ball, the pins, the lane and the lights. */
export function applyLoadout(ctx) {
  const { save, player, myBall, alley, rigs } = ctx;
  const lo = (save.data.loadout = sanitize(save.data.loadout, save.data.stats));
  const bot = player.bot;
  bot.setBuild(lo.build);
  if (lo.shell === 'metal') bot.setShell('metal', { metal: lo.metal });
  else if (lo.shell === 'wood') bot.setShell('wood', { wood: lo.wood });
  else bot.setShell('resin', { color: lo.resin });
  bot.setTrim(lo.trim); bot.setFrame(lo.frame); bot.setAccent(lo.accent);
  player.dance = lo.dance;
  const bp = palOf(BALL_PALETTES, lo.ballPalette);
  myBall.setColors({ base: bp.base, swirl: bp.swirl, accent: bp.accent, holes: bp.holes, design: lo.ballDesign });
  const pp = palOf(PIN_PALETTES, lo.pinPalette);
  alley.setPinFinish({ palette: { base: pp.base, swirl: pp.swirl, accent: pp.accent, stripe: pp.stripe }, design: lo.pinDesign });
  alley.setLaneWood(lo.wood_lane);
  rigs.set(lo.rig);
}

/** Toasts for unlocks not yet announced; returns the names. */
export function announceUnlocks(ctx) {
  const { save, ui, sfx, game } = ctx;
  const fresh = save.fresh();
  const names = [];
  for (const id of fresh) {
    if (game.announced.has(id)) continue;
    game.announced.add(id);
    const [slot, key] = id.split(':');
    const sec = SECTIONS.find((s) => s.slot === slot), item = catalogItem(slot, key);
    if (sec && item) names.push(`${sec.title}: ${item.name}`);
  }
  if (names.length) {
    for (const n of names.slice(0, 3)) ui.toast(`Unlocked — ${n}`, 'unlock');
    if (names.length > 3) ui.toast(`…and ${names.length - 3} more in the locker`, 'unlock');
    sfx.unlock();
  }
  ui.setBadge(fresh.length);
  game.fresh.push(...names);
}
