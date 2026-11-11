/** The screen furniture: scoreboard, controls, toasts, the locker, settings and the end-of-game panel. */
import { METALS } from 'madness-engine/props/metalglobe';
import { WOOD_SPECIES } from 'madness-engine/textures/wood';
import { RESIN_COLORS } from 'madness-engine/people';
import { describe, SECTIONS, unlocked, STATS } from './progress.js';
import { frames, marks } from './scoring.js';
import { randomBall, randomPin } from './palettes.js';

const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v !== false && v !== null && v !== undefined) e.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false) e.append(kid.nodeType ? kid : document.createTextNode(kid));
  return e;
};

const swatchOf = (section, item) => {
  if (section.slot === 'resin' || section.slot === 'trim') return RESIN_COLORS[item.id] ?? item.id;
  if (section.slot === 'accent') return item.id;
  if (section.slot === 'metal' || section.slot === 'frame') return METALS[item.id]?.color;
  if (section.slot === 'wood' || section.slot === 'wood_lane') { const w = WOOD_SPECIES[item.id]; return w ? `rgb(${w.base.join(',')})` : null; }
  return null;
};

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
  const board = el('div', { class: 'scoreboard' }, el('div', { class: 'frames' }, boxes), el('div', { class: 'status' }));
  const status = board.querySelector('.status');

  // ——— the controls
  const inputs = {};
  const sliders = SLIDERS.map((s) => {
    const input = el('input', { type: 'range', min: s.min, max: s.max, step: s.step, value: 0, 'aria-label': s.label });
    input.addEventListener('input', () => h.onChange(s.key, parseFloat(input.value)));
    inputs[s.key] = input;
    const out = el('output', {});
    inputs[s.key + 'Out'] = out;
    return el('label', { class: 'slider' }, el('span', { class: 'sl' }, s.label, el('kbd', {}, s.keys)), input, out);
  });
  const throwBtn = el('button', { class: 'throw', onClick: () => h.onThrow() }, 'THROW', el('kbd', {}, 'Space'));
  const autoBtn = el('button', { class: 'pill auto', title: 'Aim at the pocket (T)', onClick: () => h.onAutoAim() }, 'Auto-aim', el('kbd', {}, 'T'));
  const controls = el('div', { class: 'controls' }, el('div', { class: 'sliders' }, sliders), el('div', { class: 'buttons' }, autoBtn, throwBtn));

  // ——— the buttons
  const mute = el('button', { class: 'icon', title: 'Sound (M)', onClick: () => h.onToggle('muted') }, '♪');
  const lockerBtn = el('button', { class: 'pill', onClick: () => h.onLocker() }, 'Locker', el('span', { class: 'badge', hidden: true }));
  const menuBtn = el('button', { class: 'icon', title: 'Settings', onClick: () => h.onSettings() }, '⚙');
  const bar = el('div', { class: 'topbar' }, lockerBtn, mute, menuBtn);

  const toasts = el('div', { class: 'toasts' });
  const banner = el('div', { class: 'banner' });
  const modal = el('div', { class: 'modal', hidden: true });
  root.append(board, bar, controls, toasts, banner, modal);

  let bannerTimer = 0;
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
    },
    setControls(v, enabled = true) {
      for (const s of SLIDERS) {
        inputs[s.key].value = v[s.key];
        const val = v[s.key];
        inputs[s.key + 'Out'].textContent = s.key === 'x' ? `${(val * 100).toFixed(0)} cm` : s.key === 'angle' ? `${(val * 57.3).toFixed(1)}°` : s.key === 'speed' ? `${(val * 2.237).toFixed(0)} mph` : `${val < -0.05 ? '⟲' : val > 0.05 ? '⟳' : ''} ${Math.abs(val * 100).toFixed(0)}%`;
        inputs[s.key].disabled = !enabled;
      }
      throwBtn.disabled = !enabled;
      autoBtn.disabled = !enabled;
      controls.classList.toggle('off', !enabled);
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
    setBadge(n) { const b = lockerBtn.querySelector('.badge'); b.hidden = !n; b.textContent = n || ''; },
    get modalOpen() { return !modal.hidden; },
    close() { modal.hidden = true; modal.replaceChildren(); h.onPanel?.(); },

    // ——— the locker
    locker(tab = 'Robot') {
      const groups = [...new Set(SECTIONS.map((s) => s.group))];
      const st = save.data.stats, lo = save.data.loadout;
      const fresh = new Set(save.fresh());
      const body = el('div', { class: 'locker-body' });
      /** The pickers for the custom colors of the ball or the pins, and a button that draws a harmony. */
      const customEditor = (s) => {
        const ball = s.slot === 'ballPalette', key = ball ? 'ballCustom' : 'pinCustom';
        const names = ball ? [['base', 'Base'], ['swirl', 'Swirl'], ['accent', 'Accent'], ['holes', 'Finger holes']] : [['base', 'Body'], ['swirl', 'Marbling'], ['accent', 'Highlight'], ['stripe', 'Neck stripes']];
        const row = el('div', { class: 'custom' });
        const fill = () => row.replaceChildren(...names.map(([k, label]) => el('label', { class: 'pick' }, el('input', {
          type: 'color', value: lo[key][k],
          onInput: (e) => { lo[key] = { ...lo[key], [k]: e.target.value }; h.onCustom(); },
          onChange: () => api.locker(tab),
        }), el('span', {}, label))), el('button', { class: 'pill', onClick: () => { lo[key] = ball ? randomBall() : randomPin(); h.onCustom(); h.sfx?.click?.(); api.locker(tab); } }, 'Randomize'));
        fill();
        return row;
      };
      const draw = (g) => {
        tab = g;
        tabs.forEach((t) => t.classList.toggle('on', t.dataset.g === g));
        body.replaceChildren(...SECTIONS.filter((s) => s.group === g).map((s) => {
          const grid = el('div', { class: `grid ${s.palette ? 'pal' : ''}` });
          for (const item of s.items) {
            const open = unlocked(st, item);
            const chosen = lo[s.slot] === item.id && (s.slot !== 'resin' && s.slot !== 'metal' && s.slot !== 'wood' ? true : lo.shell === s.slot);
            const sw = swatchOf(s, item);
            const colors = item.custom ? lo[s.slot === 'ballPalette' ? 'ballCustom' : 'pinCustom'] : item;
            const preview = s.palette
              ? el('span', { class: 'dots' }, ['base', 'swirl', 'accent', 'stripe'].filter((k) => colors[k]).map((k) => el('i', { style: `background:${colors[k]}` })))
              : sw ? el('span', { class: 'sw', style: `background:${sw}` }) : null;
            const card = el('button', {
              class: `card ${open ? '' : 'locked'} ${chosen ? 'on' : ''} ${fresh.has(`${s.slot}:${item.id}`) ? 'new' : ''}`,
              disabled: !open, title: open ? item.name : describe(item.req),
              onClick: () => { h.onPick(s.slot, item.id); h.sfx?.click?.(); api.locker(tab); },
            }, preview, el('span', { class: 'nm' }, item.name), el('span', { class: 'rq' }, open ? (item.blurb ?? '') : `🔒 ${describe(item.req)}`));
            grid.append(card);
          }
          return el('section', {}, el('h3', {}, s.title), grid, s.palette && lo[s.slot] === 'custom' ? customEditor(s) : null);
        }));
      };
      const tabs = groups.map((g) => el('button', { class: 'tab', 'data-g': g, onClick: () => draw(g) }, g));
      const statLine = el('div', { class: 'stats' }, ['pins', 'strikes', 'spares', 'games', 'best', 'turkeys', 'perfects'].map((k) => el('span', {}, el('b', {}, st[k] ?? 0), ` ${k === 'best' ? 'best game' : k}`)));
      modal.replaceChildren(el('div', { class: 'panel locker' }, el('div', { class: 'phead' }, el('h2', {}, 'Locker'), el('div', { class: 'tabs' }, tabs), el('button', { class: 'icon', onClick: () => api.close() }, '✕')), body, statLine));
      modal.hidden = false; h.onPanel?.();
      draw(tab);
      save.markSeen(); save.save(); api.setBadge(0);
    },

    // ——— settings
    settings() {
      const s = save.data.settings;
      const toggle = (key, label, hint) => el('label', { class: 'row' }, el('span', {}, el('b', {}, label), hint ? el('small', {}, hint) : null), el('input', { type: 'checkbox', checked: s[key], onChange: (e) => h.onToggle(key, e.target.checked) }));
      const range = (key, label) => el('label', { class: 'row' }, el('span', {}, el('b', {}, label)), el('input', { type: 'range', min: 0, max: 1, step: 0.05, value: s[key], onInput: (e) => h.onSetting(key, parseFloat(e.target.value)) }));
      modal.replaceChildren(el('div', { class: 'panel small' },
        el('div', { class: 'phead' }, el('h2', {}, 'Settings'), el('button', { class: 'icon', onClick: () => api.close() }, '✕')),
        range('music', 'Music'), range('sfx', 'Sound effects'),
        toggle('guide', 'Aiming guide', 'Shows the path the ball will take'),
        toggle('flashing', 'Strobe flashing', 'Turn off for a gentle glow instead of flashes'),
        el('div', { class: 'row' }, el('button', { class: 'pill', onClick: () => { api.close(); h.onNewGame(); } }, 'New game'), el('button', { class: 'pill danger', onClick: () => { if (confirm('Erase your unlocks and stats?')) { h.onReset(); api.close(); } } }, 'Reset progress')),
        el('p', { class: 'help' }, 'Keys: ← → move · Q E aim · ↑ ↓ power · Z X hook · Space throw · L locker · M sound'),
      ));
      modal.hidden = false; h.onPanel?.();
    },

    // ——— game over
    gameOver({ rolls, score, best, fresh, perfect }) {
      const list = fresh.length ? el('div', { class: 'newlist' }, el('h3', {}, 'New in the locker'), fresh.slice(0, 8).map((n) => el('div', { class: 'newitem' }, n)), fresh.length > 8 ? el('div', { class: 'newitem' }, `…and ${fresh.length - 8} more`) : null) : null;
      modal.replaceChildren(el('div', { class: 'panel small over' },
        el('h2', {}, perfect ? 'PERFECT GAME!' : 'Game over'), el('div', { class: 'bigscore' }, score),
        el('p', {}, score >= best ? 'A new personal best.' : `Best: ${best}`), list,
        el('div', { class: 'row' }, el('button', { class: 'pill', onClick: () => { api.close(); h.onLocker(); } }, 'Open locker'), el('button', { class: 'pill go', onClick: () => { api.close(); h.onNewGame(); } }, 'Play again')),
      ));
      modal.hidden = false; h.onPanel?.();
    },
  };
  return api;
}
