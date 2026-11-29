import { BazzFuss } from "./bazzfuss.js";
const fs = 192000;
const dft = (y, f, fsr) => { let re = 0, im = 0; for (let n = 0; n < y.length; n++) { const a = 2 * Math.PI * f * n / fsr; re += y[n] * Math.cos(a); im += y[n] * Math.sin(a); } return 2 * Math.hypot(re, im) / y.length; };
const f0 = 1000;
const dc = new BazzFuss({ fs }).dc(0);
console.log("DC bias (V): base %s collector %s", dc[1].toFixed(3), dc[2].toFixed(3));
for (const amp of [0.005, 0.02, 0.1, 0.5]) {
  const b = new BazzFuss({ fs, vol: 1 }); // full volume so the stage is easy to read
  const N = fs / f0 * 1500, y = [], skip = fs / f0 * 1480;
  for (let n = 0; n < N; n++) { const o = b.step(amp * Math.sin(2 * Math.PI * f0 * n / fs)); if (n >= skip) y.push(o); }
  const h = [1, 2, 3, 4, 5].map((k) => dft(y, k * f0, fs));
  const thd = Math.sqrt(h.slice(1).reduce((s, v) => s + v * v, 0)) / h[0];
  console.log("in %s mV pk  fund %s mV  gain %s  H2 %s  H3 %s  THD %s%%  out pk %s V", (amp*1e3).toFixed(0), (h[0]*1e3).toFixed(1), (h[0]/amp).toFixed(2), (h[1]/h[0]).toFixed(3), (h[2]/h[0]).toFixed(3), (thd*100).toFixed(1), Math.max(...y.map(Math.abs)).toFixed(3));
}
