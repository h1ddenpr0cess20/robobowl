/**
 * How a sound at a point is heard from another: the physics of it, with no audio in it.
 *
 *  - Loudness falls as 1 / distance (6 dB for every doubling), from a `ref` distance at which the sound is at full level:
 *    a louder thing (a pin crash) has a larger `ref` than a quiet one (a footstep).
 *  - The sound arrives late: distance / 343 m/s.
 *  - Air takes the highs off with distance.
 *  - The farther it is, the more of what reaches you is the room's reverberation.
 *  - Its place across the stereo field is where it is across the listener's view (right of a listener facing (fx, fz) is (-fz, fx)).
 */
export const SPEED_OF_SOUND = 343;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/**
 * @param listener { x, y, z, fx, fz }  where the listener is, and the unit vector it faces in the ground plane
 * @param at       [x, y, z]            where the sound is
 * @param ref      the distance (m) at which it would be at full level
 */
export function acoustics(listener, at, ref) {
  const dx = at[0] - listener.x, dy = at[1] - listener.y, dz = at[2] - listener.z;
  const dist = Math.max(0.3, Math.hypot(dx, dy, dz));
  const flat = Math.hypot(dx, dz) || 1;
  const across = (dx * -listener.fz + dz * listener.fx) / flat;
  return {
    dist,
    // (No louder than at the reference distance: closer than that only risks clipping.)
    gain: clamp(ref / dist, 0.004, 1),
    delay: dist / SPEED_OF_SOUND,
    // (A source almost on top of the listener has no side to be on.)
    pan: clamp(across * Math.min(1, flat / 1.2) * 0.95, -1, 1),
    cutoff: clamp(17000 / (1 + dist / 9), 1500, 17000),
    wet: clamp(0.14 + dist * 0.022, 0.14, 0.62),
  };
}
