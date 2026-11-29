// Bazz Fuss circuit solver. Nonlinear nodal analysis, Ebers-Moll BJT, Shockley diode,
// trapezoidal capacitors, Newton iteration. Works in Node and the browser (ES module).
// Unknown nodes x = [vs, vb, vc, vt, vw]
//   vs  after the pickup source resistance      vb  Q1 base
//   vc  Q1 collector                            vt  top of the volume pot
//   vw  pot wiper (the output jack)
// Emitter is ground. D1 anode on the collector, cathode on the base (the bias feedback).
export const PART = {
  VCC: 9, R1: 100e3, C1: 2.2e-6, C2: 100e-9, RV: 100e3, R2: 22e3, RLOAD: 1e6,
  // 2N3904 (Fairchild SPICE values, Ebers-Moll subset: no Early effect, no Rb, no capacitances)
  IS: 6.734e-15, BF: 416.4, BR: 0.7371,
  // 1N4148 (Is, N from the standard model; series resistance ignored)
  ISD: 2.52e-9, ND: 1.752,
};
const VT = 0.02585, GMIN = 1e-12;
const expl = (x) => (x > 40 ? Math.exp(40) * (1 + x - 40) : Math.exp(x));

function solve5(A, b) { // in-place Gaussian elimination with partial pivoting
  const n = 5;
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
    [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]];
    for (let r = i + 1; r < n; r++) {
      const f = A[r][i] / A[i][i];
      for (let c = i; c < n; c++) A[r][c] -= f * A[i][c];
      b[r] -= f * b[i];
    }
  }
  const x = new Array(n);
  for (let i = n - 1; i >= 0; i--) {
    let s = b[i];
    for (let c = i + 1; c < n; c++) s -= A[i][c] * x[c];
    x[i] = s / A[i][i];
  }
  return x;
}

export class BazzFuss {
  // opts: fs (solver sample rate), vol (0..1), rs (source resistance, ohms), part overrides
  constructor(opts = {}) {
    this.p = { ...PART, ...(opts.part || {}) };
    this.fs = opts.fs || 192000;
    this.setVolume(opts.vol ?? 0.7);
    this.rs = opts.rs ?? 8e3; // humbucker-ish DC resistance, a coarse stand-in for pickup impedance
    this.x = [0, 0.5, 1, 0, 0];
    this.dc(0);
  }
  setVolume(v) { this.vol = Math.min(1, Math.max(0.001, v)); }
  _pot() {
    const rv = this.p.RV;
    return { rtop: Math.max(100, (1 - this.vol) * rv), rbot: Math.max(100, this.vol * rv) };
  }
  // Residual f and Jacobian J at x. gc1/gc2 and ieq1/ieq2 are the capacitor companion terms.
  _fj(x, vin, gc1, ieq1, gc2, ieq2) {
    const p = this.p, { rtop, rbot } = this._pot();
    const [vs, vb, vc, vt, vw] = x;
    const ef = expl(vb / VT), er = expl((vb - vc) / VT);
    const ic = p.IS * (ef - er) - (p.IS / p.BR) * (er - 1);
    const ib = (p.IS / p.BF) * (ef - 1) + (p.IS / p.BR) * (er - 1);
    const dIc_be = (p.IS / VT) * ef, dIc_bc = -(p.IS / VT) * (1 + 1 / p.BR) * er;
    const dIb_be = (p.IS / (p.BF * VT)) * ef, dIb_bc = (p.IS / (p.BR * VT)) * er;
    const ed = expl((vc - vb) / (p.ND * VT));
    const id = p.ISD * (ed - 1), gd = (p.ISD / (p.ND * VT)) * ed;
    const icin = gc1 * (vs - vb) - ieq1, ic2 = gc2 * (vc - vt) - ieq2;
    const gs = 1 / this.rs, g1 = 1 / p.R1, gt = 1 / rtop, gb = 1 / rbot, g2 = 1 / p.R2, gl = 1 / p.RLOAD;
    const f = [
      (vs - vin) * gs + icin,
      -icin - id + ib + GMIN * vb,
      (vc - p.VCC) * g1 + ic + id + ic2 + GMIN * vc,
      -ic2 + (vt - vw) * gt + GMIN * vt,
      (vw - vt) * gt + vw * (gb + g2 + gl),
    ];
    const J = [
      [gs + gc1, -gc1, 0, 0, 0],
      [-gc1, gc1 + gd + dIb_be + dIb_bc + GMIN, -gd - dIb_bc, 0, 0],
      [0, -gd + dIc_be + dIc_bc, g1 + gd + gc2 - dIc_bc + GMIN, -gc2, 0],
      [0, 0, -gc2, gc2 + gt + GMIN, -gt],
      [0, 0, 0, -gt, gt + gb + g2 + gl],
    ];
    return { f, J, icin, ic2, ic, id };
  }
  _newton(vin, gc1, ieq1, gc2, ieq2) {
    let x = this.x.slice();
    for (let it = 0; it < 60; it++) {
      const { f, J } = this._fj(x, vin, gc1, ieq1, gc2, ieq2);
      const dx = solve5(J, f.map((v) => -v));
      let m = 0;
      for (let i = 0; i < 5; i++) {
        const s = Math.max(-0.5, Math.min(0.5, dx[i])); // step limit keeps the exponentials sane
        x[i] += s; m = Math.max(m, Math.abs(dx[i]));
      }
      if (m < 1e-10) break;
    }
    return x;
  }
  // DC operating point with the source at vin and capacitors open. Also resets capacitor state.
  dc(vin = 0) {
    this.x = this._newton(vin, 0, 0, 0, 0);
    this.vc1 = this.x[0] - this.x[1]; this.vc2 = this.x[2] - this.x[3];
    this.i1 = 0; this.i2 = 0; this.h = 1 / this.fs;
    return this.x.slice();
  }
  // One solver step. vin in volts at the pickup. Returns the output (wiper) voltage.
  step(vin) {
    const h = this.h, gc1 = (2 * this.p.C1) / h, gc2 = (2 * this.p.C2) / h;
    const ieq1 = gc1 * this.vc1 + this.i1, ieq2 = gc2 * this.vc2 + this.i2;
    this.x = this._newton(vin, gc1, ieq1, gc2, ieq2);
    const { icin, ic2 } = this._fj(this.x, vin, gc1, ieq1, gc2, ieq2);
    this.vc1 = this.x[0] - this.x[1]; this.vc2 = this.x[2] - this.x[3];
    this.i1 = icin; this.i2 = ic2;
    return this.x[4];
  }
}

// Process one block of audio. in/out are Float32Arrays at the audio rate; the solver runs `os` times faster.
// inVolts: volts at the pickup for a full-scale input sample. outVolts: wiper volts that map to full scale out.
// Linear interpolation up, boxcar average down. Cheap, and it leaves some aliasing (see README).
export function processBlock(b, input, output, os = 4, inVolts = 0.3, outVolts = 0.6) {
  let prev = b._lastIn ?? 0;
  for (let n = 0; n < input.length; n++) {
    const cur = input[n]; let acc = 0;
    for (let k = 1; k <= os; k++) {
      const v = prev + ((cur - prev) * k) / os;
      acc += b.step(v * inVolts);
    }
    output[n] = acc / os / outVolts;
    prev = cur;
  }
  b._lastIn = prev;
}
