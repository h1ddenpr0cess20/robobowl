/** The menu's other panes: your stats, the settings, and help. */
import { el } from './dom.js';
import { STATS } from './progress.js';
import { DIFFICULTIES } from './meter.js';

export function renderStats(host, { save }) {
  const st = save.data.stats, scores = save.data.scores ?? [];
  const pct = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : '–');
  const tiles = [
    ['Games', st.games], ['Best game', st.best], ['Pins', st.pins], ['Strikes', st.strikes], ['Spares', st.spares], ['Turkeys', st.turkeys],
    ['Perfect games', st.perfects], ['Gutter balls', st.gutters], ['Strike rate', pct(st.strikes, st.balls)], ['Pins a ball', st.balls ? (st.pins / st.balls).toFixed(1) : '–'],
    ['Average game', scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : '–'], ['Balls rolled', st.balls],
  ];
  const recent = scores.slice(-12);
  const top = Math.max(100, ...recent);
  host.replaceChildren(el('div', { class: 'pane scroll' },
    el('div', { class: 'tiles' }, tiles.map(([k, v]) => el('div', { class: 'tile' }, el('b', {}, v), el('span', {}, k)))),
    el('h3', {}, 'Recent games'),
    recent.length ? el('div', { class: 'spark' }, recent.map((v) => el('div', { class: 'col', title: `${v}` }, el('i', { style: `height:${Math.max(4, Math.round((v / top) * 100))}%` }), el('span', {}, v)))) : el('p', { class: 'empty' }, 'Finish a game to see your scores here.')));
}

export function renderSettings(host, { save, h, close }) {
  const s = save.data.settings;
  const toggle = (key, label, hint) => el('label', { class: 'row' }, el('span', {}, el('b', {}, label), hint ? el('small', {}, hint) : null), el('input', { type: 'checkbox', checked: s[key], onChange: (e) => h.onToggle(key, e.target.checked) }));
  const range = (key, label) => el('label', { class: 'row' }, el('span', {}, el('b', {}, label)), el('input', { type: 'range', min: 0, max: 1, step: 0.05, value: s[key], onInput: (e) => h.onSetting(key, parseFloat(e.target.value)) }));
  const current = DIFFICULTIES.some((d) => d.id === s.difficulty) ? s.difficulty : 'easy';
  const difficulty = el('div', { class: 'row' }, el('span', {}, el('b', {}, 'Difficulty'), el('small', {}, 'How fast the power needle sweeps')),
    el('div', { class: 'seg' }, DIFFICULTIES.map((d) => el('button', { class: d.id === current ? 'on' : '', onClick: () => h.onChoice('difficulty', d.id) }, d.name))));
  host.replaceChildren(el('div', { class: 'pane scroll' },
    el('h3', {}, 'Sound'), range('music', 'Music'), range('sfx', 'Sound effects'),
    el('h3', {}, 'Play'), difficulty, toggle('guide', 'Aiming guide', 'Dots down the lane along the ball’s path'),
    toggle('flashing', 'Strobe flashing', 'Off gives a gentle glow instead of flashes'),
    el('h3', {}, 'Game'),
    el('div', { class: 'row' }, el('button', { class: 'pill', onClick: () => { close(); h.onNewGame(); } }, 'New game'),
      el('button', { class: 'pill danger', onClick: () => { if (confirm('Erase your unlocks and stats?')) { h.onReset(); close(); } } }, 'Reset progress'))));
}

export function renderHelp(host) {
  const keys = [['← →', 'Move along the foul line'], ['Q  E', 'Aim left / right'], ['Z  X', 'Hook'], ['T', 'Auto-aim at the pocket'], ['Space', 'Throw: start the power meter, then press again to stop it'], ['Shift', 'Hold to nudge faster'], ['L', 'Locker'], ['M', 'Sound on / off'], ['Esc', 'Close the menu']];
  host.replaceChildren(el('div', { class: 'pane scroll' },
    el('h3', {}, 'Controls'),
    el('div', { class: 'keys' }, keys.map(([k, d]) => el('div', { class: 'key' }, el('kbd', {}, k), el('span', {}, d)))),
    el('h3', {}, 'Bowling'),
    el('p', {}, 'Ten frames, two balls each. A strike (all ten on the first ball) scores ten plus your next two balls; a spare scores ten plus your next ball. Three strikes in a row is a turkey. A perfect game is 300.'),
    el('p', {}, 'Power is a matter of timing. Press Throw (or Space) to start the needle and press again to stop it: on the gold is the power the aiming guide shows, and the farther off, the softer or harder the ball goes, which sends it away from where you aimed. Difficulty in Settings sets how fast the needle sweeps: Easy is the slowest, Hard the fastest.'),
    el('p', {}, 'The pocket is between the head pin and the pin behind it on your hook side. A hook curves the ball once it leaves the oil: start wide, aim across, and let it come back in.'),
    el('h3', {}, 'Unlocks'),
    el('p', {}, `Everything in the locker is earned by playing: ${Object.values(STATS).slice(0, 5).join(', ')} and more unlock robot finishes, ball and pin colors, lane woods, light rigs and dances.`)));
}
