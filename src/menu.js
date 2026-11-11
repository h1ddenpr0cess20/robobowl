/**
 * The menu: one panel docked at the side, with tabs (Locker, Stats, Settings, Help). It is always the same size, whatever is
 * in it: only what is inside scrolls. The game stays in view beside it, so a change to your robot is seen as you make it.
 */
import { el } from './dom.js';
import { renderLocker } from './locker.js';
import { renderHelp, renderSettings, renderStats } from './panes.js';

const TABS = [['locker', 'Locker'], ['stats', 'Stats'], ['settings', 'Settings'], ['help', 'Help']];

export function createMenu(root, { save, h }) {
  const view = { tab: 'locker', entry: 'build', shell: 'resin', hideLocked: false };
  const tabs = TABS.map(([id, label]) => el('button', { class: 'tab', 'data-tab': id, onClick: () => api.open(id) }, label));
  const body = el('div', { class: 'menu-body' });
  const panel = el('aside', { class: 'menu', hidden: true, role: 'dialog', 'aria-label': 'Menu' },
    el('div', { class: 'phead' }, el('div', { class: 'tabs' }, tabs), el('button', { class: 'icon', 'aria-label': 'Close', onClick: () => api.close() }, '✕')), body);
  root.append(panel);

  function draw() {
    tabs.forEach((t) => t.classList.toggle('on', t.dataset.tab === view.tab));
    body.className = `menu-body ${view.tab}`;
    const ctx = { save, h, view, refresh: draw, close: () => api.close() };
    if (view.tab === 'locker') renderLocker(body, ctx);
    else if (view.tab === 'stats') renderStats(body, ctx);
    else if (view.tab === 'settings') renderSettings(body, ctx);
    else renderHelp(body, ctx);
    h.onBadge?.();
  }

  const api = {
    get isOpen() { return !panel.hidden; },
    get tab() { return view.tab; },
    open(tab = view.tab) { view.tab = tab; panel.hidden = false; draw(); h.onPanel?.(); },
    close() { if (panel.hidden) return; panel.hidden = true; body.replaceChildren(); h.onPanel?.(); },
    toggle(tab) { if (!panel.hidden && view.tab === tab) api.close(); else api.open(tab); },
    refresh: draw,
  };
  return api;
}
