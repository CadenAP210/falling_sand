// Experiments behind the README numbers.
//
//   node experiments/run.js            run everything (about a minute) and redraw the figures
//   node experiments/run.js --figures  redraw the figures from results/results.json
//
// 1. Finding the level: two tanks joined by a pipe, the left one full. With the
//    pressure pass on, do the levels meet, and how fast? With it off, what happens?
// 2. Lava crust: a deep pool of lava with its top held cold. How fast does the
//    rock crust grow, and does it match the textbook square-root-of-time law?
// 3. Speed: milliseconds per step for each scene on a 320×180 grid.

import { writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { cpus } from 'node:os';
import { ID, MATERIALS } from '../src/materials.js';
import { SCENES } from '../src/scenes.js';
import { World, HEAT_RATE } from '../src/world.js';
import { panel, svgDoc, text } from './svg.js';

const OUT = new URL('../results/', import.meta.url);
mkdirSync(OUT, { recursive: true });
const W = 320;
const H = 180;

function columnTop(world, x, id) {
  for (let y = 0; y < world.h; y++) if (world.get(x, y) === id) return y;
  return world.h;
}

// ---------- 1. two tanks

function tanks(pressure, seed, frames = 6000, every = 25) {
  const w = new World(W, H, { seed, pressure });
  SCENES.tanks.build(w);
  const lx = Math.round(W * 0.3);
  const rx = Math.round(W * 0.7);
  const trace = [];
  let settled = null;
  for (let f = 0; f <= frames; f++) {
    if (f % every === 0) {
      // heights measured up from the floor of the tanks, in cells
      const floor = H - 12;
      const left = Math.max(0, floor - columnTop(w, lx, ID.WATER));
      const right = Math.max(0, floor - columnTop(w, rx, ID.WATER));
      trace.push([f, left, right]);
      if (settled === null && Math.abs(left - right) <= 2) settled = f;
    }
    w.step();
  }
  return { trace, settled };
}

// ---------- 2. lava crust

// erf by Abramowitz and Stegun 7.1.26 (error under 1.5e-7), inverted by bisection
function erf(x) {
  const t = 1 / (1 + 0.3275911 * x);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) *
    t * Math.exp(-x * x);
  return x >= 0 ? y : -y;
}
function erfinv(v) {
  let lo = 0;
  let hi = 5;
  for (let k = 0; k < 60; k++) {
    const m = (lo + hi) / 2;
    if (erf(m) < v) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

function crust(frames = 30000, every = 250) {
  const depth = 160;
  const w = new World(4, depth, { seed: 1, pressure: false });
  for (let y = 0; y < depth; y++) for (let x = 0; x < 4; x++) w.set(x, y, y === 0 ? ID.ROCK : ID.LAVA);
  const cold = 20;
  const trace = [];
  for (let f = 0; f <= frames; f++) {
    for (let x = 0; x < 4; x++) w.temp[x] = cold; // the top row is held cold
    if (f % every === 0 && f > 0) {
      let y = 1;
      while (y < depth && w.get(1, y) === ID.ROCK) y++;
      trace.push([f, y - 1]);
    }
    w.step();
  }
  const lava = MATERIALS[ID.LAVA];
  const kappa = HEAT_RATE * lava.k; // cells² per frame; rock and lava conduct alike
  const z = erfinv((lava.cold[0] - cold) / (lava.temp - cold));
  // thickness predicted by the continuum solution; the cold boundary sits at row 0
  const theory = trace.map(([f]) => [f, 2 * z * Math.sqrt(kappa * f)]);
  // power-law fit on the second half, where the crust is many cells thick
  const pts = trace.filter(([f, d]) => f >= frames / 2 && d > 0);
  const lx = pts.map(([f]) => Math.log(f));
  const ly = pts.map(([, d]) => Math.log(d));
  const mx = lx.reduce((a, b) => a + b) / lx.length;
  const my = ly.reduce((a, b) => a + b) / ly.length;
  let num = 0;
  let den = 0;
  for (let k = 0; k < lx.length; k++) {
    num += (lx[k] - mx) * (ly[k] - my);
    den += (lx[k] - mx) ** 2;
  }
  const final = trace[trace.length - 1][1];
  return { trace, theory, exponent: num / den, kappa, z, final, predicted: theory[theory.length - 1][1] };
}

// ---------- 3. speed

function speed() {
  const rows = [];
  for (const [key, scene] of Object.entries(SCENES)) {
    const w = new World(W, H, { seed: 1 });
    scene.build(w);
    for (let s = 0; s < 200; s++) {
      scene.tick?.(w);
      w.step();
    }
    const n = 2000;
    const t0 = performance.now();
    for (let s = 0; s < n; s++) {
      scene.tick?.(w);
      w.step();
    }
    rows.push({ scene: scene.label, key, ms: (performance.now() - t0) / n });
  }
  // a tank full to the brim with sand and water: the slowest case
  const w = new World(W, H, { seed: 1 });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) w.set(x, y, (x + y) % 3 ? ID.WATER : ID.SAND);
  const t0 = performance.now();
  for (let s = 0; s < 500; s++) w.step();
  rows.push({ scene: 'Full of sand and water', key: 'full', ms: (performance.now() - t0) / 500 });
  return rows;
}

// ---------- figures

function figures(res) {
  const blue = '#3476d6';
  const ink = '#22303a';
  const red = '#d4492a';
  const on = res.tanks.on[0].trace;
  const off = res.tanks.off[0].trace;
  let body = panel({
    x: 0, y: 0, w: 405, h: 260, title: 'Liquids find their level (pressure on)',
    xlabel: 'frame', ylabel: 'water height (cells)', ymin: 0, ymax: 175,
    series: [
      { points: on.map(([f, l]) => [f, l]), color: ink, label: 'left tank' },
      { points: on.map(([f, , r]) => [f, r]), color: blue, label: 'right tank' },
    ],
  });
  body += `<g transform="translate(440,0)">${panel({
    x: 0, y: 0, w: 405, h: 260, title: 'Plain falling-sand rules (pressure off)',
    xlabel: 'frame', ylabel: 'water height (cells)', ymin: 0, ymax: 175,
    series: [
      { points: off.map(([f, l]) => [f, l]), color: ink, label: 'left tank' },
      { points: off.map(([f, , r]) => [f, r]), color: blue, label: 'right tank' },
    ],
  })}</g>`;
  writeFileSync(new URL('levels.svg', OUT), svgDoc(860, 260, body));

  const c = res.crust;
  body = panel({
    x: 0, y: 0, w: 540, h: 300, title: 'Rock crust on a lava pool with a cold top',
    xlabel: 'frame', ylabel: 'crust thickness (cells)', ymin: 0, ymax: 45,
    series: [
      { points: c.trace, color: ink, width: 2.5, label: 'simulation' },
      { points: c.theory, color: red, dash: '6 4', label: 'conduction theory, 2z√(κt)' },
    ],
  });
  body += text(110, 250, `fitted growth exponent ${c.exponent.toFixed(3)} (theory 0.5)`, { color: '#52606a' });
  writeFileSync(new URL('crust.svg', OUT), svgDoc(560, 300, body));
}

// ---------- main

if (process.argv.includes('--figures')) {
  figures(JSON.parse(readFileSync(new URL('results.json', OUT), 'utf8')));
} else {
  const t0 = performance.now();
  const seeds = [1, 2, 3, 4, 5];
  const res = {
    machine: cpus()[0].model,
    tanks: { on: seeds.map((s) => tanks(true, s)), off: seeds.map((s) => tanks(false, s)) },
    crust: crust(),
    speed: speed(),
  };
  const settle = res.tanks.on.map((r) => r.settled);
  const gapOff = res.tanks.off.map((r) => r.trace.at(-1)[1] - r.trace.at(-1)[2]);
  console.log('tanks, pressure on: frames until levels within 2 cells', settle);
  console.log('tanks, pressure off: final left minus right (cells)', gapOff);
  console.log(`crust: exponent ${res.crust.exponent.toFixed(3)}, final ${res.crust.final} cells, ` +
    `theory ${res.crust.predicted.toFixed(1)} (kappa ${res.crust.kappa}, z ${res.crust.z.toFixed(3)})`);
  for (const r of res.speed) console.log(`speed: ${r.scene.padEnd(24)} ${r.ms.toFixed(2)} ms/step`);
  writeFileSync(new URL('results.json', OUT), `${JSON.stringify(res)}\n`);
  figures(res);
  console.log(`done in ${((performance.now() - t0) / 1000).toFixed(0)} s on ${res.machine}`);
}
