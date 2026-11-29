import { BazzFuss, processBlock } from "./bazzfuss.js";
class Fuzz extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: "volume", defaultValue: 0.3, minValue: 0, maxValue: 1 },
      { name: "rs", defaultValue: 8000, minValue: 500, maxValue: 60000 },
      { name: "drive", defaultValue: 0.3, minValue: 0.005, maxValue: 2 },
      { name: "hfe", defaultValue: 416.4, minValue: 60, maxValue: 600 },
      { name: "r1", defaultValue: 100000, minValue: 1000, maxValue: 1000000 },
    ];
  }
  constructor() { super(); this.os = 4; this.b = new BazzFuss({ fs: sampleRate * this.os }); }
  process(inputs, outputs, p) {
    const inp = inputs[0][0], out = outputs[0][0];
    if (!inp) return true;
    this.b.setVolume(p.volume[0]); this.b.rs = p.rs[0]; this.b.p.BF = p.hfe[0]; this.b.p.R1 = p.r1[0];
    processBlock(this.b, inp, out, this.os, p.drive[0], 0.6);
    for (let c = 1; c < outputs[0].length; c++) outputs[0][c].set(out);
    return true;
  }
}
registerProcessor("bazz-fuss", Fuzz);
