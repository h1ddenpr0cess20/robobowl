/**
 * The locker: everything you can wear, grouped under Robot, Ball, Pins and Venue. A sidebar lists the sections (with how
 * many are unlocked, and a dot where there is something new), one section shows at a time, and each says what is
 * closest to being earned.
 */
import { METALS } from 'madness-engine/props/metalglobe';
import { WOOD_SPECIES } from 'madness-engine/textures/wood';
import { RESIN_COLORS } from 'madness-engine/people';
import { describe, nextUnlock, progressOf, SECTIONS, unlocked } from './progress.js';
import { randomBall, randomPin } from './palettes.js';
import { el } from './dom.js';

/** The sections as the sidebar shows them: the shell's three materials share one entry. */
const SHELL = { id: 'shell', title: 'Shell', slots: ['resin', 'metal', 'wood'] };
const TREE = [
  { group: 'Robot', entries: ['build', SHELL, 'trim', 'frame', 'accent', 'dance'] },
  { group: 'Ball', entries: ['ballPalette', 'ballDesign'] },
  { group: 'Pins', entries: ['pinPalette', 'pinDesign'] },
  { group: 'Venue', entries: ['wood_lane', 'rig'] },
  { group: 'Putter', entries: ['putterHead', 'putterMetal', 'putterShaft', 'putterGrip', 'putterGlow'] },
  { group: 'Golf', entries: ['golfBall'] },
];
const bySlot = (slot) => SECTIONS.find((s) => s.slot === slot);
const entryOf = (e) => (typeof e === 'string' ? { id: e, title: bySlot(e).title, slots: [e] } : e);
const SHELL_LABELS = { resin: 'Resin', metal: 'Metal', wood: 'Wood' };

const swatchOf = (slot, item) => {
  if (slot === 'resin' || slot === 'trim') return RESIN_COLORS[item.id] ?? item.id;
  if (slot === 'accent' || slot === 'putterGrip' || slot === 'putterGlow' || slot === 'golfBall') return item.id;
  if (slot === 'metal' || slot === 'frame' || slot === 'putterMetal' || slot === 'putterShaft') return METALS[item.id]?.color;
  if (slot === 'wood' || slot === 'wood_lane') { const w = WOOD_SPECIES[item.id]; return w ? `rgb(${w.base.join(',')})` : null; }
  return null;
};

/** Draws the locker into `host`. `view` is remembered between draws: { entry, shell, hideLocked }. */
export function renderLocker(host, { save, h, view, refresh }) {
  const { stats, loadout: lo } = save.data;
  const fresh = new Set(save.fresh());
  const entries = TREE.map((g) => ({ ...g, entries: g.entries.map(entryOf) }));
  const all = entries.flatMap((g) => g.entries);
  if (!all.some((e) => e.id === view.entry)) view.entry = all[0].id;
  const entry = all.find((e) => e.id === view.entry);
  if (entry.id === 'shell' && !entry.slots.includes(view.shell)) view.shell = lo.shell;

  const itemsOf = (e) => e.slots.flatMap((slot) => bySlot(slot).items.map((item) => ({ slot, item })));
  const counts = (e) => { const list = itemsOf(e); return [list.filter(({ item }) => unlocked(stats, item)).length, list.length]; };
  const hasFresh = (e) => itemsOf(e).some(({ slot, item }) => fresh.has(`${slot}:${item.id}`));

  // ——— the sidebar
  const nav = el('nav', { class: 'lk-nav' }, entries.map((g) => el('div', { class: 'lk-group' },
    el('h4', {}, g.group),
    g.entries.map((e) => {
      const [open, total] = counts(e);
      return el('button', { class: `lk-entry ${e.id === entry.id ? 'on' : ''}`, onClick: () => { view.entry = e.id; refresh(); } },
        el('span', { class: 'lk-name' }, e.title, hasFresh(e) ? el('i', { class: 'dot' }) : null), el('span', { class: 'lk-count' }, `${open}/${total}`));
    }))));

  // ——— the section
  const slots = entry.id === 'shell' ? [view.shell] : entry.slots;
  const items = slots.flatMap((slot) => bySlot(slot).items.map((item) => ({ slot, item })));
  const section = bySlot(slots[0]);
  const [open, total] = counts(entry);
  const next = nextUnlock(stats, items.map(({ item }) => item));

  const head = el('div', { class: 'lk-head' }, el('h3', {}, entry.title), el('span', { class: 'lk-sub' }, `${open} of ${total} unlocked`));
  const tools = el('div', { class: 'lk-tools' },
    entry.id === 'shell' ? el('div', { class: 'seg' }, entry.slots.map((k) => el('button', { class: view.shell === k ? 'on' : '', onClick: () => { view.shell = k; refresh(); } }, SHELL_LABELS[k]))) : null,
    el('label', { class: 'chk' }, el('input', { type: 'checkbox', checked: view.hideLocked, onChange: (e) => { view.hideLocked = e.target.checked; refresh(); } }), 'Hide locked'));
  const nextBox = next ? el('div', { class: 'lk-next' },
    el('div', {}, el('b', {}, 'Next: '), next.item.name, el('span', {}, ` — ${describe(next.item.req)} (${next.have}/${next.need})`)),
    el('div', { class: 'bar' }, el('i', { style: `width:${Math.round(next.fraction * 100)}%` }))) : null;

  const grid = el('div', { class: `grid ${section.palette ? 'pal' : ''}` });
  for (const { slot, item } of items) {
    const isOpen = unlocked(stats, item);
    if (!isOpen && view.hideLocked) continue;
    const chosen = lo[slot] === item.id && (!['resin', 'metal', 'wood'].includes(slot) || lo.shell === slot);
    const sw = swatchOf(slot, item);
    const colors = item.custom ? lo[slot === 'ballPalette' ? 'ballCustom' : 'pinCustom'] : item;
    const preview = section.palette
      ? el('span', { class: 'dots' }, ['base', 'swirl', 'accent', 'stripe'].filter((k) => colors[k]).map((k) => el('i', { style: `background:${colors[k]}` })))
      : sw ? el('span', { class: 'sw', style: `background:${sw}` }) : null;
    const p = progressOf(stats, item);
    grid.append(el('button', {
      class: `card ${isOpen ? '' : 'locked'} ${chosen ? 'on' : ''} ${fresh.has(`${slot}:${item.id}`) ? 'new' : ''}`,
      disabled: !isOpen, title: isOpen ? item.name : describe(item.req),
      onClick: () => { h.onPick(slot, item.id); h.sfx?.click?.(); refresh(); },
    }, preview, el('span', { class: 'nm' }, item.name),
    isOpen ? (item.blurb ? el('span', { class: 'rq' }, item.blurb) : null)
      : el('span', { class: 'rq' }, `🔒 ${describe(item.req)}`, el('span', { class: 'bar thin' }, el('i', { style: `width:${Math.round(p.fraction * 100)}%` })))));
  }
  const empty = grid.children.length ? null : el('p', { class: 'empty' }, 'Nothing unlocked here yet. Play a few frames!');

  host.replaceChildren(nav, el('div', { class: 'lk-main' }, head, tools, nextBox, grid, empty, section.palette && lo[section.slot] === 'custom' ? customEditor(section, lo, h, refresh) : null));

  // Looking at a section is seeing what is new in it.
  save.markSeenIds(items.filter(({ slot, item }) => fresh.has(`${slot}:${item.id}`)).map(({ slot, item }) => `${slot}:${item.id}`));
  save.save();
}

/** The pickers for the custom colors of the ball or the pins, and a button that draws a harmony. */
function customEditor(section, lo, h, refresh) {
  const ball = section.slot === 'ballPalette', key = ball ? 'ballCustom' : 'pinCustom';
  const names = ball ? [['base', 'Base'], ['swirl', 'Swirl'], ['accent', 'Accent'], ['holes', 'Finger holes']] : [['base', 'Body'], ['swirl', 'Marbling'], ['accent', 'Highlight'], ['stripe', 'Neck stripes']];
  return el('div', { class: 'custom' }, names.map(([k, label]) => el('label', { class: 'pick' }, el('input', {
    type: 'color', value: lo[key][k],
    onInput: (e) => { lo[key] = { ...lo[key], [k]: e.target.value }; h.onCustom(); },
    onChange: refresh,
  }), el('span', {}, label))), el('button', { class: 'pill', onClick: () => { lo[key] = ball ? randomBall() : randomPin(); h.onCustom(); h.sfx?.click?.(); refresh(); } }, 'Randomize'));
}
