import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fft, levelAt, shapedNoiseBuffer } from '../src/spectral-noise.js';

const fakeCtx = (sampleRate = 44100) => ({ sampleRate, createBuffer: (ch, n) => { const d = new Float32Array(n); return { length: n, getChannelData: () => d }; } });

test('the FFT inverts itself', () => {
  const re = Float64Array.from({ length: 64 }, (_, i) => Math.sin(i * 0.7) + 0.3 * Math.cos(i * 2.1)), im = new Float64Array(64);
  const orig = Float64Array.from(re);
  fft(re, im); fft(re, im, true);
  for (let i = 0; i < 64; i++) assert.ok(Math.abs(re[i] / 64 - orig[i]) < 1e-9);
});

test('the level table is interpolated across log frequency and falls away past its ends', () => {
  const t = [[100, 0], [400, -12]];
  assert.equal(levelAt(t, 100), 0);
  assert.ok(Math.abs(levelAt(t, 200) + 6) < 1e-9, 'halfway across two octaves');
  assert.ok(Math.abs(levelAt(t, 50) + 12) < 1e-9, '12 dB down an octave below the start');
  assert.ok(Math.abs(levelAt(t, 800) + 24) < 1e-9);
});

test('shaped noise has the spectrum it was asked for, at the RMS asked for, and loops without a seam', () => {
  const ctx = fakeCtx();
  const table = [[100, 0], [1000, 0], [4000, -24]]; // flat, then 24 dB down over two octaves
  const buf = shapedNoiseBuffer(ctx, table, { seconds: 1.5, rms: 0.2 });
  const x = buf.getChannelData(0), n = x.length;
  const rms = Math.sqrt(x.reduce((s, v) => s + v * v, 0) / n);
  assert.ok(Math.abs(rms - 0.2) < 0.002, `rms ${rms}`);
  const re = Float64Array.from(x), im = new Float64Array(n);
  fft(re, im);
  const band = (lo, hi) => { let e = 0; for (let k = 1; k < n / 2; k++) { const f = (k * ctx.sampleRate) / n; if (f >= lo && f < hi) e += re[k] ** 2 + im[k] ** 2; } return 10 * Math.log10(e); };
  // The same width (an octave) each side of the roll-off: 24 dB down at 4 kHz relative to 1 kHz, for equal-width bands (above 1 kHz the level is falling).
  const low = band(300, 600), high = band(3000, 6000);
  assert.ok(low - high > 15, `the highs are well down (${(low - high).toFixed(1)} dB)`);
  // No seam: the step from the last sample to the first is no bigger than any other step.
  const step = Math.abs(x[0] - x[n - 1]);
  let biggest = 0; for (let i = 1; i < n; i++) biggest = Math.max(biggest, Math.abs(x[i] - x[i - 1]));
  assert.ok(step <= biggest);
});
