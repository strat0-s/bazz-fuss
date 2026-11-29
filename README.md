# BAZZ-FUSS

A simple one-transistor fuzz pedal, built from easy-to-find parts. This repo is the site for it: an interactive schematic, a video of the real pedal, and a model of the circuit you can plug a guitar into.

Live: https://strat0-s.github.io/bazz-fuss/

## Circuit

| Ref | Part | Role |
|-----|------|------|
| Q1 | 2N3904 | Gain stage. Emitter to ground. |
| D1 | 1N914 | Anode on the collector, cathode (stripe) on the base. It biases Q1 and sets the clipping. |
| R1 | 100 kΩ | Collector load to +9 V |
| C1 | 2.2 µF electrolytic | Input coupling |
| C2 | 100 nF film | Output coupling |
| RV1 | 100 kΩ linear pot | Volume |
| R2 | 22 kΩ | Wiper to ground lug. Bends the linear pot toward a log taper. |

## The model

- `sim/bazzfuss.js` solves the circuit with Newton's method: Ebers-Moll 2N3904, Shockley diode, trapezoidal capacitors, five unknown voltages. It runs in Node and in a browser AudioWorklet (`sim/worklet.js`).
- At rest it gives base 0.60 V and collector 0.80 V. Small-signal gain is about 25.
- The page's diagram shows these numbers live, and the hFE slider and R1 dropdown change them.
- `spice/bazz_fuss.cir` is the same circuit for ngspice. I have not compared the two yet.
- Left out: transistor capacitances, the Early effect, a real pickup (it is a resistor here), component tolerances. Oversampling is a cheap 4x, so some aliasing remains.

## Run it locally

```
node tools/serve.mjs 8000
```

Then open http://localhost:8000. Use this server, since Python's `http.server` has no range support and video seeking breaks. AudioWorklet and microphone access need http://localhost or https.

## Files

- `index.html` is the whole site.
- `assets/wall.jpg` is the intro backdrop, an abstract swirl made by `tools/make_wall.py` from a private set of images that are not in this repo.
- `media/` holds the demo video and the guitar sample the model plays by default.
