/** The menu's other panes: your stats, the settings, and help. */
import { el } from './dom.js';
import { STATS } from './progress.js';

function renderGolfStats(host, { save }) {
  const st = save.data.stats, scores = save.data.golfScores ?? [];
  const tiles = [
    ['Rounds', st.rounds], ['Best round', st.bestRound || '–'], ['Holes played', st.holes], ['Holes in one', st.aces], ['Birdies', st.birdies], ['Putts', st.putts],
    ['Putts a hole', st.holes ? (st.putts / st.holes).toFixed(1) : '–'], ['Fights won', st.brawls],
    ['Average round', scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : '–'],
  ];
  const recent = scores.slice(-12);
  const top = Math.max(20, ...recent);
  host.replaceChildren(el('div', { class: 'pane scroll' },
    el('div', { class: 'tiles' }, tiles.map(([k, v]) => el('div', { class: 'tile' }, el('b', {}, v), el('span', {}, k)))),
    el('h3', {}, 'Recent rounds (lower is better)'),
    recent.length ? el('div', { class: 'spark' }, recent.map((v) => el('div', { class: 'col', title: `${v}` }, el('i', { style: `height:${Math.max(4, Math.round((v / top) * 100))}%` }), el('span', {}, v)))) : el('p', { class: 'empty' }, 'Finish a round to see your scores here.')));
}

export function renderStats(host, ctx) {
  if (ctx.h.mode === 'golf') { renderGolfStats(host, ctx); return; }
  const { save } = ctx;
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
  host.replaceChildren(el('div', { class: 'pane scroll' },
    el('h3', {}, 'Sound'), range('music', 'Music'), range('sfx', 'Sound effects'),
    el('h3', {}, 'Play'), toggle('guide', 'Aiming guide', h.mode === 'golf' ? 'Dots from the ball along the line of the putt, and its first bounce' : 'Dots down the lane along the ball’s path'),
    toggle('flashing', 'Strobe flashing', 'Off gives a gentle glow instead of flashes'),
    el('h3', {}, 'The building'),
    el('div', { class: 'row' }, el('span', {}, el('b', {}, 'Play'), el('small', {}, 'Two games, one place: the same robots, the same locker')),
      el('div', { class: 'seg' }, [['bowling', 'Bowling'], ['golf', 'Glow Golf']].map(([m, label]) => el('button', { class: h.mode === m ? 'on' : '', onClick: () => { if (h.mode !== m) h.onMode(m); } }, label)))),
    el('h3', {}, 'Game'),
    el('div', { class: 'row' }, el('button', { class: 'pill', onClick: () => { close(); h.onNewGame(); } }, h.mode === 'golf' ? 'New round' : 'New game'),
      el('button', { class: 'pill danger', onClick: () => { if (confirm('Erase your unlocks and stats?')) { h.onReset(); close(); } } }, 'Reset progress'))));
}

function renderGolfHelp(host) {
  const keys = [['← →', 'Aim left / right'], ['↑ ↓', 'Power'], ['T', 'Auto-aim (reads the green)'], ['Space', 'Putt'], ['Shift', 'Hold to nudge finely'], ['V', 'Fast forward while the others play'], ['F', 'Fight whoever is taking too long'], ['J  K', 'Left / right punch (S to block)'], ['Tab', 'Open or fold the scorecard'], ['L', 'Locker'], ['M', 'Sound on / off'], ['Esc', 'Close the menu']];
  host.replaceChildren(el('div', { class: 'pane scroll' },
    el('h3', {}, 'Controls'),
    el('div', { class: 'keys' }, keys.map(([k, d]) => el('div', { class: 'key' }, el('kbd', {}, k), el('span', {}, d)))),
    el('h3', {}, 'Glow Golf'),
    el('p', {}, 'Nine holes, one ball each, as few strokes as you can. The ball goes in the cup if it is slow enough when it gets there: a hard putt skips across. The slime is out of bounds: the ball goes back where you hit it from, and it costs a stroke. Six strokes and the ball is picked up.'),
    el('p', {}, 'On the first tee whoever scored best on the last hole goes first; after that it is whoever is farthest from the cup. So you wait while the robots play. You can fast forward, or if you are out of patience, press F and have it out with whoever is holding things up: you both drop your putters and box. The loser takes a stroke.'),
    el('h3', {}, 'Unlocks'),
    el('p', {}, 'Putter heads, metals, grips, sight glows and ball glows are earned on the course: holes played, birdies, holes in one, rounds and fights won.')));
}

export function renderHelp(host, ctx) {
  if (ctx?.h?.mode === 'golf') { renderGolfHelp(host); return; }
  const keys = [['← →', 'Move along the foul line'], ['Q  E', 'Aim left / right'], ['↑ ↓', 'Power'], ['Z  X', 'Hook'], ['T', 'Auto-aim at the pocket'], ['Space', 'Throw'], ['Shift', 'Hold to nudge faster'], ['L', 'Locker'], ['M', 'Sound on / off'], ['Esc', 'Close the menu']];
  host.replaceChildren(el('div', { class: 'pane scroll' },
    el('h3', {}, 'Controls'),
    el('div', { class: 'keys' }, keys.map(([k, d]) => el('div', { class: 'key' }, el('kbd', {}, k), el('span', {}, d)))),
    el('h3', {}, 'Bowling'),
    el('p', {}, 'Ten frames, two balls each. A strike (all ten on the first ball) scores ten plus your next two balls; a spare scores ten plus your next ball. Three strikes in a row is a turkey. A perfect game is 300.'),
    el('p', {}, 'The pocket is between the head pin and the pin behind it on your hook side. A hook curves the ball once it leaves the oil: start wide, aim across, and let it come back in.'),
    el('h3', {}, 'Unlocks'),
    el('p', {}, `Everything in the locker is earned by playing: ${Object.values(STATS).slice(0, 5).join(', ')} and more unlock robot finishes, ball and pin colors, lane woods, light rigs and dances.`)));
}
