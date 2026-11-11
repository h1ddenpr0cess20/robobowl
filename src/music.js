/** The band, playing a theme at the alley's tempo once the sound wakes, and its beat for the lights. */
import { createAudio } from 'madness-engine/audio';
import { createBand, THEMES } from 'madness-engine/music/band';
import { TEMPO } from './rigs.js';

export function createMusic(settings) {
  let band = null;
  const audio = createAudio({
    storageKey: 'robobowl.muted', glue: true, volume: { music: settings.music, sfx: settings.sfx },
    onWake(a) { band = createBand(a.ctx, a.music, a.noise); band.start(THEMES.strip, TEMPO); },
  });
  for (const event of ['pointerdown', 'keydown']) addEventListener(event, () => audio.wake(), { passive: true });
  return { audio, beat: () => band?.beatAt?.() ?? null };
}
