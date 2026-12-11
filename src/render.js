// Turning the grid into pixels: a normal view, where hot things glow, and a
// thermal view that shows the temperature field the reactions run on.

import { ID, MATERIALS } from './materials.js';

const { EMPTY, FIRE, LAVA, WATER, ACID } = ID;

// per material: base colour and how much a grain's shade moves it
const base = MATERIALS.map((m) => m.color);
const vary = MATERIALS.map((m) => m.vary);

/** Incandescence: how much a hot cell glows (0 below 450 °C, 1 at 1100 °C). */
function glow(t) {
  return Math.max(0, Math.min(1, (t - 450) / 650));
}

export function renderNormal(world, data) {
  const { type, shade, temp, life } = world;
  const n = type.length;
  const f = world.frame;
  for (let i = 0, p = 0; i < n; i++, p += 4) {
    const a = type[i];
    const c = base[a];
    let s = ((shade[i] - 128) / 128) * vary[a];
    let r, g, b;
    if (a === FIRE) {
      // flames fade from yellow to deep red as they burn out
      const k = Math.min(1, life[i] / 30);
      r = 255;
      g = 70 + 170 * k + s * 0.5;
      b = 20 + 40 * k;
    } else if (a === EMPTY) {
      r = c[0]; g = c[1]; b = c[2];
    } else {
      if (a === WATER || a === ACID) s += 6 * Math.sin((i % world.w) * 0.35 + f * 0.08 + (shade[i] >> 5));
      r = c[0] + s; g = c[1] + s; b = c[2] + s;
      if (a === LAVA) g += (temp[i] - 1000) * 0.25;
    }
    // anything hot enough glows orange-white, so cooling rock fades out visibly
    const h = a === EMPTY ? 0 : glow(temp[i]);
    if (h > 0 && a !== FIRE) {
      r += (255 - r) * h;
      g += (120 + 80 * h - g) * h;
      b += (30 - b) * h * 0.8;
    }
    data[p] = r;
    data[p + 1] = g;
    data[p + 2] = b;
    data[p + 3] = 255;
  }
}

// thermal ramp: cold blue → room-temperature slate → magenta → orange → white-hot
const STOPS = [
  [-60, [40, 90, 255]],
  [0, [60, 150, 220]],
  [20, [30, 34, 44]],
  [100, [140, 40, 150]],
  [400, [230, 50, 50]],
  [800, [255, 160, 30]],
  [1200, [255, 250, 220]],
];

export function thermalColor(t) {
  if (t <= STOPS[0][0]) return STOPS[0][1];
  for (let k = 1; k < STOPS.length; k++) {
    const [t1, c1] = STOPS[k];
    if (t <= t1) {
      const [t0, c0] = STOPS[k - 1];
      const u = (t - t0) / (t1 - t0);
      return [c0[0] + (c1[0] - c0[0]) * u, c0[1] + (c1[1] - c0[1]) * u, c0[2] + (c1[2] - c0[2]) * u];
    }
  }
  return STOPS[STOPS.length - 1][1];
}

export function renderThermal(world, data) {
  const { type, temp } = world;
  for (let i = 0, p = 0; i < type.length; i++, p += 4) {
    const c = thermalColor(temp[i]);
    // materials show faintly as outlines of brightness so you can still see what is where
    const lift = type[i] === EMPTY ? 0 : 18;
    data[p] = c[0] + lift;
    data[p + 1] = c[1] + lift;
    data[p + 2] = c[2] + lift;
    data[p + 3] = 255;
  }
}

export { STOPS as THERMAL_STOPS };
