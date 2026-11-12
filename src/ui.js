/** The screen furniture: scoreboard, controls, toasts, the end-of-game panel, and the menu (menu.js). */
import { el } from './dom.js';
import { createMenu } from './menu.js';
import { frames, marks, total } from './scoring.js';
import { METER } from './meter.js';

export const SLIDERS = [
  { key: 'x', label: 'Position', min: -0.46, max: 0.46, step: 0.005, keys: '← →' },
  { key: 'angle', label: 'Aim', min: -0.07, max: 0.07, step: 0.0005, keys: 'Q E' },
  { key: 'speed', label: 'Power', min: 4.5, max: 10.5, step: 0.05, keys: '↑ ↓' },
  { key: 'hook', label: 'Hook', min: -1, max: 1, step: 0.01, keys: 'Z X' },
];

export function createUI(root, { save, handlers }) {
  const h = handlers;
  const { stats } = save.data;

  // ——— the scoreboard
  const boxes = Array.from({ length: 10 }, (_, i) => el('div', { class: 'frame' }, el('div', { class: 'fno' }, i + 1), el('div', { class: 'marks' }), el('div', { class: 'ftotal' })));
  // On a short (landscape phone) screen the scoreboard folds into this pill; it opens when tapped, and for a moment after each ball.
  const pill = el('button', { class: 'sb-pill', 'aria-label': 'Scoreboard', onClick: () => board.classList.toggle('open') }, 'Frame 1');
  const board = el('div', { class: 'scoreboard' }, pill, el('div', { class: 'frames' }, boxes), el('div', { class: 'status' }));
  const status = board.querySelector('.status');

  // ——— the controls
  const inputs = {};
  const sliders = SLIDERS.map((s) => {
    const input = el('input', { type: 'range', min: s.min, max: s.max, step: s.step, value: 0, 'aria-label': s.label });
    input.addEventListener('input', () => h.onChange(s.key, parseFloat(input.value)));
    inputs[s.key] = input;
    const out = el('output', {});
    inputs[s.key + 'Out'] = out;
    return el('label', { class: `slider slider-${s.key}` }, el('span', { class: 'sl' }, s.label, el('kbd', {}, s.keys)), input, out);
  });
  const throwLabel = el('span', {}, 'THROW');
  const throwBtn = el('button', { class: 'throw', onClick: () => h.onThrow() }, throwLabel, el('kbd', {}, 'Space'));
  // The power meter takes the sliders' place while it swings: tap it (or press Space) to stop it on the gold mark.
  const needle = el('i', { class: 'needle' });
  const track = el('div', { class: 'track', style: `--good:${METER.good * 200}%;--perfect:${METER.perfect * 200}%;--t:50%` }, el('i', { class: 'good' }), el('i', { class: 'perfect' }), needle);
  const meter = el('button', { class: 'meter', 'aria-label': 'Power meter: stop it on the gold mark', onClick: () => h.onThrow() },
    el('span', { class: 'sl' }, 'Power', el('small', {}, 'Stop the needle on the gold')), track);
  const autoBtn = el('button', { class: 'pill auto', title: 'Aim at the pocket (T)', onClick: () => h.onAutoAim() }, 'Auto-aim', el('kbd', {}, 'T'));
  const controls = el('div', { class: 'controls' }, el('div', { class: 'sliders' }, sliders), meter, el('div', { class: 'buttons' }, autoBtn, throwBtn));

  // ——— the buttons
  const mute = el('button', { class: 'icon', title: 'Sound (M)', onClick: () => h.onToggle('muted') }, '♪');
  // One button for the one menu; its badge counts what is new in the locker.
  const menuBtn = el('button', { class: 'pill', title: 'Menu (L for the locker)', 'aria-label': 'Menu', onClick: () => (menu.isOpen ? menu.close() : menu.open()) }, '☰ Menu', el('span', { class: 'badge', hidden: true }));
  const bar = el('div', { class: 'topbar' }, mute, menuBtn);

  const toasts = el('div', { class: 'toasts' });
  const banner = el('div', { class: 'banner' });
  const modal = el('div', { class: 'modal', hidden: true });
  root.append(board, bar, controls, toasts, banner, modal);
  const menu = createMenu(root, { save, h: { ...h, onBadge: () => api.setBadge(save.fresh().length) } });

  let bannerTimer = 0, flashTimer = 0;
  const api = {
    controls, throwBtn,
    setScore(rolls, info) {
      const fr = frames(rolls);
      fr.forEach((f, i) => {
        const b = boxes[i];
        b.classList.toggle('current', info && !info.over && info.frame === i);
        const m = marks(f, i);
        const slots = i === 9 ? 3 : 2;
        const cells = [];
        for (let k = 0; k < slots; k++) cells.push(el('span', { class: m[k] === 'X' ? 'x' : m[k] === '/' ? 'sp' : '' }, m[k] ?? ''));
        b.querySelector('.marks').replaceChildren(...(i < 9 && m[0] === 'X' ? [el('span', {}), el('span', { class: 'x' }, 'X')] : cells));
        b.querySelector('.ftotal').textContent = f.total ?? '';
      });
      if (info) status.textContent = info.over ? 'Game over' : `Frame ${info.frame + 1} · ball ${info.ball + 1}`;
      pill.textContent = info ? `${info.over ? 'Final' : `Frame ${info.frame + 1}`} · ${total(rolls)}` : 'Frame 1';
      if (rolls.length) { board.classList.add('flash'); clearTimeout(flashTimer); flashTimer = setTimeout(() => board.classList.remove('flash'), 3200); }
    },
    setControls(v, enabled = true, metering = false, timed = false) {
      for (const s of SLIDERS) {
        inputs[s.key].value = v[s.key];
        const val = v[s.key];
        inputs[s.key + 'Out'].textContent = s.key === 'x' ? `${(val * 100).toFixed(0)} cm` : s.key === 'angle' ? `${(val * 57.3).toFixed(1)}°` : s.key === 'speed' ? `${(val * 2.237).toFixed(0)} mph` : `${val < -0.05 ? '⟲' : val > 0.05 ? '⟳' : ''} ${Math.abs(val * 100).toFixed(0)}%`;
        inputs[s.key].disabled = !enabled;
      }
      throwBtn.disabled = !enabled && !metering;
      throwLabel.textContent = metering ? 'STOP' : 'THROW';
      autoBtn.disabled = !enabled;
      controls.classList.toggle('metering', metering);
      controls.classList.toggle('timed', timed);
      controls.classList.toggle('off', !enabled && !metering);
    },
    /** Where the gold mark sits on the power meter, and where the needle is (both 0 to 1). */
    setMeterMark(t) { track.style.setProperty('--t', `${t * 100}%`); },
    setMeter(v) { needle.style.left = `${v * 100}%`; },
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
    close() { menu.close(); if (!modal.hidden) { modal.hidden = true; modal.replaceChildren(); h.onPanel?.(); } },

    // ——— the menu
    locker: (tab = 'locker') => menu.open(tab),
    settings: () => menu.open('settings'),
    menu,

    // ——— game over
    gameOver({ rolls, score, best, fresh, perfect }) {
      const list = fresh.length ? el('div', { class: 'newlist' }, el('h3', {}, 'New in the locker'), fresh.slice(0, 8).map((n) => el('div', { class: 'newitem' }, n)), fresh.length > 8 ? el('div', { class: 'newitem' }, `…and ${fresh.length - 8} more`) : null) : null;
      modal.replaceChildren(el('div', { class: 'panel small over' },
        el('h2', {}, perfect ? 'PERFECT GAME!' : 'Game over'), el('div', { class: 'bigscore' }, score),
        el('p', {}, score >= best ? 'A new personal best.' : `Best: ${best}`), list,
        el('div', { class: 'row' }, el('button', { class: 'pill', onClick: () => { api.close(); menu.open('locker'); } }, 'Open locker'), el('button', { class: 'pill go', onClick: () => { api.close(); h.onNewGame(); } }, 'Play again')),
      ));
      modal.hidden = false; h.onPanel?.();
    },
  };
  return api;
}
