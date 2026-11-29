import { BazzFuss, processBlock } from "./bazzfuss.js";
// Stability and sanity: loud and quiet inputs at 48 kHz audio rate, 4x oversampled, no NaN, bounded output.
const fs = 48000, os = 4;
for (const [name, gen] of [
  ["110 Hz sine, full scale", (n) => Math.sin(2 * Math.PI * 110 * n / fs)],
  ["noise burst", () => Math.random() * 2 - 1],
  ["pluck 82 Hz decaying", (n) => Math.exp(-n / 12000) * Math.sin(2 * Math.PI * 82 * n / fs)],
]) {
  const b = new BazzFuss({ fs: fs * os }), buf = new Float32Array(128), out = new Float32Array(128);
  let peak = 0, bad = 0, n = 0;
  for (let blk = 0; blk < 750; blk++) { // 2 s
    for (let i = 0; i < 128; i++) buf[i] = gen(n++);
    processBlock(b, buf, out, os, 1.5, 0.6);
    for (const v of out) { if (!Number.isFinite(v)) bad++; peak = Math.max(peak, Math.abs(v)); }
  }
  console.log(name.padEnd(26), "peak", peak.toFixed(2), "bad samples", bad);
}
