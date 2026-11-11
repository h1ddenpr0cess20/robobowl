/**
 * Noise with a given spectrum, as a seamlessly looping audio buffer: the magnitude at every frequency is set from a table of
 * measurements (third-octave levels in dB, interpolated across log frequency) and the phases are random, then it is brought
 * back to the time domain. A spectrum measured from a recording of the real thing is reproduced exactly, with none of the
 * leakage of a bank of filters. (An inverse transform is periodic, so the loop has no seam.)
 */

/** In-place radix-2 FFT of `re`/`im` (length a power of two); `inverse` for the inverse transform (unscaled). */
export function fft(re, im, inverse = false) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = ((inverse ? 2 : -2) * Math.PI) / len, wr0 = Math.cos(ang), wi0 = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let wr = 1, wi = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = i + k + len / 2;
        const tr = re[b] * wr - im[b] * wi, ti = re[b] * wi + im[b] * wr;
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
        const nr = wr * wr0 - wi * wi0; wi = wr * wi0 + wi * wr0; wr = nr;
      }
    }
  }
}

/** The level, in dB, `table` ([[Hz, dB], …] ascending) gives at `f`: linear in log frequency, falling away at 12 dB per octave past either end. */
export function levelAt(table, f) {
  const lf = Math.log2(f);
  const [f0, d0] = table[0], [f1, d1] = table[table.length - 1];
  if (f <= f0) return d0 - 12 * (Math.log2(f0) - lf);
  if (f >= f1) return d1 - 12 * (lf - Math.log2(f1));
  let i = 1;
  while (table[i][0] < f) i++;
  const [a, da] = table[i - 1], [b, db] = table[i];
  return da + ((db - da) * (lf - Math.log2(a))) / (Math.log2(b) - Math.log2(a));
}

/** A mono buffer of `seconds` of noise with `table`'s spectrum, scaled to an RMS of `rms`. */
export function shapedNoiseBuffer(ctx, table, { seconds = 2.7, rms = 0.25 } = {}) {
  let n = 1;
  while (n < ctx.sampleRate * seconds) n <<= 1;
  const re = new Float64Array(n), im = new Float64Array(n);
  for (let k = 1; k < n / 2; k++) {
    const mag = 10 ** (levelAt(table, (k * ctx.sampleRate) / n) / 20) * Math.sqrt(1 / Math.max(1, k)); // (equal energy per octave becomes equal per third-octave band below)
    const ph = Math.random() * Math.PI * 2;
    re[k] = mag * Math.cos(ph); im[k] = mag * Math.sin(ph);
    re[n - k] = re[k]; im[n - k] = -im[k];
  }
  fft(re, im, true);
  let sum = 0;
  for (let i = 0; i < n; i++) sum += re[i] * re[i];
  const k = rms / Math.sqrt(sum / n);
  const buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = re[i] * k;
  return buf;
}
