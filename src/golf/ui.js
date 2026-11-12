/** The screen furniture for Glow Golf: the scorecard, the aim and power controls, the waiting and fighting panels, toasts, and the menu (menu.js, shared with the alley). */
import { el } from '../dom.js';
import { createMenu } from '../menu.js';
import { relative, sum } from './rules.js';

export function createGolfUI(root, { save, handlers, holes }) {
  const h = { ...handlers, mode: 'golf' };

  // ——— the scorecard: a row for par and one for each golfer.
  const card = el('div', { class: 'gcard' });
  const mine = el('span', { class: 'mine' });
  const info = el('div', { class: 'ginfo', title: 'Scorecard (Tab)', onClick: () => board.classList.toggle('open') });
  let holeInfo = [];
  const status = el('div', { class: 'status' });
  const pill = el('button', { class: 'sb-pill', 'aria-label': 'Scorecard', onClick: () => board.classList.toggle('open') }, 'Hole 1');
  const board = el('div', { class: 'scoreboard golf' }, pill, info, card, status);

  // ——— the controls: aim and power.
  const aim = el('input', { type: 'range', min: -1.3, max: 1.3, step: 0.005, value: 0, 'aria-label': 'Aim' });
  const power = el('input', { type: 'range', min: 0.05, max: 1, step: 0.01, value: 0.55, 'aria-label': 'Power' });
  const aimOut = el('output', {}), powerOut = el('output', {});
  aim.addEventListener('input', () => h.onAim({ offset: parseFloat(aim.value) }));
  power.addEventListener('input', () => h.onAim({ power: parseFloat(power.value) }));
  const puttBtn = el('button', { class: 'throw', onClick: () => h.onPutt() }, 'PUTT', el('kbd', {}, 'Space'));
  const autoBtn = el('button', { class: 'pill auto', title: 'Read the green and aim (T)', onClick: () => h.onAutoAim() }, 'Auto-aim', el('kbd', {}, 'T'));
  const controls = el('div', { class: 'controls golf-controls' },
    el('div', { class: 'sliders two' },
      el('label', { class: 'slider' }, el('span', { class: 'sl' }, 'Aim', el('kbd', {}, '← →')), aim, aimOut),
      el('label', { class: 'slider' }, el('span', { class: 'sl' }, 'Power', el('kbd', {}, '↑ ↓')), power, powerOut)),
    el('div', { class: 'buttons' }, autoBtn, puttBtn));

  // ——— waiting for the others
  const waitText = el('span', { class: 'wtext' }, 'Waiting…');
  const fastBtn = el('button', { class: 'pill', title: 'Speed things up while the others play (V)', onClick: () => h.onFast() }, 'Fast forward', el('kbd', {}, 'V'));
  const fightBtn = el('button', { class: 'pill danger', title: 'Out of patience? Have it out with whoever is taking so long (F)', onClick: () => h.onFight() }, 'Fight!', el('kbd', {}, 'F'));
  const waiting = el('div', { class: 'controls waiting', hidden: true }, waitText, el('div', { class: 'buttons' }, fastBtn, fightBtn));

  // ——— the fight
  const meBar = el('i', {}), foeBar = el('i', {});
  const foeName = el('b', {}, 'Robot');
  const bars = el('div', { class: 'brawlbars', hidden: true }, el('div', { class: 'hp me' }, el('b', {}, 'YOU'), el('div', { class: 'bar' }, meBar)), el('div', { class: 'hp foe' }, foeName, el('div', { class: 'bar' }, foeBar)));
  const hold = (btn, on, off) => { for (const [e, f] of [['pointerdown', on], ['pointerup', off], ['pointerleave', off], ['pointercancel', off]]) btn.addEventListener(e, f); };
  const leftBtn = el('button', { class: 'throw punch', onClick: () => h.onPunch('left') }, 'LEFT', el('kbd', {}, 'J'));
  const rightBtn = el('button', { class: 'throw punch', onClick: () => h.onPunch('right') }, 'RIGHT', el('kbd', {}, 'K'));
  const blockBtn = el('button', { class: 'pill block' }, 'Block', el('kbd', {}, 'S'));
  hold(blockBtn, () => h.onBlock(true), () => h.onBlock(false));
  const breakBtn = el('button', { class: 'pill', onClick: () => h.onFight() }, 'Break it up', el('kbd', {}, 'F'));
  const brawl = el('div', { class: 'controls brawl', hidden: true }, leftBtn, el('div', { class: 'buttons' }, blockBtn, breakBtn), rightBtn);

  // ——— the buttons
  const mute = el('button', { class: 'icon', title: 'Sound (M)', onClick: () => h.onToggle('muted') }, '♪');
  const menuBtn = el('button', { class: 'pill', title: 'Menu (L for the locker)', 'aria-label': 'Menu', onClick: () => (menu.isOpen ? menu.close() : menu.open()) }, '☰ Menu', el('span', { class: 'badge', hidden: true }));
  const bar = el('div', { class: 'topbar' }, mute, menuBtn);
  const toasts = el('div', { class: 'toasts' });
  const banner = el('div', { class: 'banner' });
  const modal = el('div', { class: 'modal', hidden: true });
  root.append(board, bar, controls, waiting, brawl, bars, toasts, banner, modal);
  const menu = createMenu(root, { save, h: { ...h, onBadge: () => api.setBadge(save.fresh().length) } });

  let bannerTimer = 0, flashTimer = 0;
  const api = {
    controls,
    /** Which hole it is. */
    setHole(hole, i) {
      holeInfo = [el('b', {}, `Hole ${i + 1}`), el('span', {}, ` ${hole.name}`), el('span', { class: 'par' }, `Par ${hole.par}`), mine, el('span', { class: 'chev' }, '▾')];
      info.replaceChildren(...holeInfo);
      pill.textContent = `Hole ${i + 1} · Par ${hole.par}`;
    },
    setStatus(text) { status.textContent = text; waitText.textContent = text; },
    /** The scorecard. */
    setScores(players, scores, current, active = null, flash = false) {
      mine.textContent = players[0].strokes ? `You: ${players[0].strokes}` : '';
      const head = el('tr', {}, el('th', { class: 'nm' }, ''), holes.map((_, i) => el('th', { class: i === current ? 'now' : '' }, i + 1)), el('th', {}, 'Tot'));
      const par = el('tr', { class: 'par' }, el('td', { class: 'nm' }, 'Par'), holes.map((hl, i) => el('td', { class: i === current ? 'now' : '' }, hl.par)), el('td', {}, holes.reduce((s, hl) => s + hl.par, 0)));
      const rows = players.map((p, k) => el('tr', { class: `${p === active ? 'active' : ''} ${p.isPlayer ? 'you' : ''}` },
        el('td', { class: 'nm' }, el('i', { class: 'dot', style: `background:${p.color}` }), p.isPlayer ? 'You' : p.name),
        holes.map((hl, i) => {
          const v = scores[k][i];
          const cls = v === null ? '' : v === 1 ? 'ace' : v < hl.par ? 'under' : v > hl.par ? 'over' : 'even';
          return el('td', { class: `${cls} ${i === current ? 'now' : ''}` }, v ?? (i === current && p.strokes ? el('em', {}, p.strokes) : ''));
        }),
        el('td', { class: 'tot' }, sum(scores[k]) || '')));
      card.replaceChildren(el('table', {}, head, par, ...rows));
      // The card opens by itself only when a score has just been written, and for a moment.
      if (flash) { board.classList.add('flash'); clearTimeout(flashTimer); flashTimer = setTimeout(() => board.classList.remove('flash'), 3200); }
    },
    /** Shows the aim and power controls (when `v` is the aim, `{ offset, power }`), or none. */
    setControls(v, enabled = true) {
      controls.hidden = !v;
      if (!v) return;
      aim.value = v.offset; power.value = v.power;
      aimOut.textContent = `${v.offset < -0.005 ? '⟲' : v.offset > 0.005 ? '⟳' : ''} ${Math.abs(v.offset * 57.3).toFixed(0)}°`;
      powerOut.textContent = `${Math.round(v.power * 100)}%`;
      for (const n of [aim, power, puttBtn, autoBtn]) n.disabled = !enabled;
      controls.classList.toggle('off', !enabled);
    },
    /** Waiting for someone else's turn: the panel with fast forward and fight. */
    setWaiting(on) { waiting.hidden = !on; },
    /** Opens or folds the full scorecard. */
    toggleCard() { board.classList.toggle('open'); },
    setFast(on) { fastBtn.classList.toggle('on', on); },
    /** The fight's health bars and buttons, or none. */
    setBrawl(v) {
      const on = !!v;
      bars.hidden = !on; brawl.hidden = !on;
      if (on) {
        meBar.style.width = `${v.me}%`; foeBar.style.width = `${v.foe}%`; foeName.textContent = (v.foeName ?? 'Robot').toUpperCase();
        waiting.hidden = true;
      }
    },
    setMuted(m) { mute.textContent = m ? '✕' : '♪'; mute.classList.toggle('muted', m); },
    banner(text, kind = '') {
      banner.className = `banner show ${kind}`;
      banner.textContent = text;
      clearTimeout(bannerTimer);
      bannerTimer = setTimeout(() => { banner.className = 'banner'; }, 1700);
    },
    toast(text, kind = '') {
      const t = el('div', { class: `toast ${kind}` }, text);
      toasts.append(t);
      setTimeout(() => t.classList.add('out'), 4200);
      setTimeout(() => t.remove(), 4800);
    },
    setBadge(n) { const b = menuBtn.querySelector('.badge'); b.hidden = !n; b.textContent = n || ''; },
    get modalOpen() { return menu.isOpen || !modal.hidden; },
    close() { menu.close(); if (!modal.hidden) api.closeModal(); },
    closeModal() { modal.hidden = true; modal.replaceChildren(); h.onPanel?.(); },
    locker: (tab = 'locker') => menu.open(tab),
    menu,

    /** The end of the round: the standings and the scorecard. */
    roundOver(totals, scores, allHoles) {
      const ranked = [...totals].sort((a, b) => a.total - b.total);
      const par = allHoles.reduce((s, hl) => s + hl.par, 0);
      modal.replaceChildren(el('div', { class: 'panel over' },
        el('h2', {}, ranked[0].player.isPlayer ? 'You win the round!' : `${ranked[0].player.name} wins the round`),
        el('div', { class: 'bigscore' }, totals[0].total),
        el('div', { class: 'status' }, `Your round: ${relative(totals[0].total, par)} against a par of ${par}`),
        el('div', { class: 'newlist' }, el('h3', {}, 'Standings'),
          ranked.map((r, i) => el('div', { class: 'newitem' }, `${i + 1}. ${r.player.isPlayer ? 'You' : r.player.name} — ${r.total} (${relative(r.total, par)})`))),
        el('div', { class: 'row' }, el('button', { class: 'pill go', onClick: () => { api.closeModal(); h.onNewGame(); } }, 'Play again'),
          el('button', { class: 'pill', onClick: () => { api.closeModal(); menu.open('locker'); } }, 'Locker'))));
      modal.hidden = false;
      h.onPanel?.();
    },
  };
  return api;
}
