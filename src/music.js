/** The music: robotic techno (techno.js), starting when the sound wakes, and its beat for the lights and dances. */
import { createAudio } from 'madness-classics/audio';
import { createTechno } from './techno.js';
import { TEMPO } from './util.js';

export function createMusic(settings) {
  let techno = null;
  const audio = createAudio({
    storageKey: 'robobowl.muted', glue: true, volume: { music: settings.music, sfx: settings.sfx },
    onWake(a) { techno = createTechno(a.ctx, a.music, a.noise); techno.start(TEMPO); },
  });
  for (const event of ['pointerdown', 'keydown']) addEventListener(event, () => audio.wake(), { passive: true });
  return { audio, beat: () => techno?.beatAt?.() ?? null };
}
