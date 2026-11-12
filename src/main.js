/**
 * Robobowl: two games in one building. The bowling alley (bowling.js) and the Glow Golf course (golf/main.js) are rooms of the
 * same place, made of the same things: the robots, the carpet and walls, the light show, the music, the locker and the save. This picks
 * the one you were last in (or `?mode=golf` / `?mode=bowling`), and the menu's Settings switch between them.
 */
import { createSave, MODES } from './progress.js';

const params = new URLSearchParams(location.search);
const wanted = params.get('mode') ?? createSave().data.settings.mode;
const mode = MODES.includes(wanted) ? wanted : 'bowling';
// (Two literal imports: the bundler can only split what it can read, so a choice made inside one import() would be left to fail in the built page.)
if (mode === 'golf') await import('./golf/main.js');
else await import('./bowling.js');
