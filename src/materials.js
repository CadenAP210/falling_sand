// The materials. Behaviour comes from a few shared kinds (powder, liquid, gas)
// plus temperature thresholds, so most of the interesting reactions are just
// heat moving around: lava boils water, fire lights wood, ice melts.

export const AMBIENT = 20; // °C

// kind: empty | solid | powder | liquid | gas | fire
// density: heavier things sink through lighter fluids (empty air is 1)
// k: thermal conductivity, 0..1 (the heat step scales it into a stable rate)
// temp: temperature a freshly placed cell starts at
// hot / cold: [threshold °C, material it turns into]
// ignite: temperature at which it catches fire; burn: how long its fire lasts (frames)
// color: [r, g, b] base, vary: how much each grain's shade varies
const defs = [
  { name: 'Empty', kind: 'empty', density: 1, k: 0.005, color: [24, 26, 31], vary: 0 },
  { name: 'Wall', kind: 'solid', density: 99, k: 0.1, color: [92, 96, 104], vary: 10, key: 'w' },
  { name: 'Sand', kind: 'powder', density: 5, k: 0.2, color: [222, 190, 120], vary: 26, key: 's' },
  { name: 'Water', kind: 'liquid', density: 2, k: 0.3, color: [52, 118, 214], vary: 10, spread: 4,
    hot: [100, 'Steam'], cold: [0, 'Ice'], key: 'a' },
  { name: 'Oil', kind: 'liquid', density: 1.6, k: 0.15, color: [92, 66, 40], vary: 8, spread: 2,
    ignite: 220, burn: 70, key: 'o' },
  { name: 'Lava', kind: 'liquid', density: 4, k: 0.25, color: [255, 96, 24], vary: 30, spread: 2, temp: 1100,
    cold: [500, 'Rock'], key: 'l' },
  { name: 'Rock', kind: 'solid', density: 99, k: 0.25, color: [70, 62, 60], vary: 14,
    hot: [900, 'Lava'], key: 'r' },
  { name: 'Ice', kind: 'solid', density: 99, k: 0.4, color: [178, 224, 240], vary: 14, temp: -30,
    hot: [0, 'Water'], key: 'i' },
  { name: 'Steam', kind: 'gas', density: 0.3, k: 0.05, color: [196, 206, 220], vary: 20, temp: 110,
    cold: [90, 'Water'], key: 'm' },
  { name: 'Smoke', kind: 'gas', density: 0.5, k: 0.02, color: [88, 88, 92], vary: 16, life: [60, 160] },
  { name: 'Fire', kind: 'fire', density: 0.2, k: 0.5, color: [255, 160, 40], vary: 60, temp: 800, life: [10, 30],
    key: 'f' },
  { name: 'Wood', kind: 'solid', density: 99, k: 0.05, color: [128, 84, 46], vary: 18, ignite: 280, burn: 160,
    key: 'd' },
  { name: 'Plant', kind: 'solid', density: 99, k: 0.1, color: [70, 160, 72], vary: 30, ignite: 180, burn: 40,
    key: 'p' },
  { name: 'Acid', kind: 'liquid', density: 2.2, k: 0.3, color: [150, 236, 60], vary: 20, spread: 3, key: 'c' },
  { name: 'Gunpowder', kind: 'powder', density: 4, k: 0.1, color: [60, 56, 64], vary: 20, ignite: 160, explode: 5,
    key: 'g' },
];

export const MATERIALS = defs.map((d, id) => ({
  id, temp: AMBIENT, vary: 0, spread: 0, ...d,
}));
export const ID = Object.fromEntries(MATERIALS.map((m) => [m.name.toUpperCase(), m.id]));
for (const m of MATERIALS) {
  if (m.hot) m.hot = [m.hot[0], ID[m.hot[1].toUpperCase()]];
  if (m.cold) m.cold = [m.cold[0], ID[m.cold[1].toUpperCase()]];
}

// small typed lookup tables for the hot loop
const N = MATERIALS.length;
export const KIND = { empty: 0, solid: 1, powder: 2, liquid: 3, gas: 4, fire: 5 };
export const kindOf = Uint8Array.from(MATERIALS, (m) => KIND[m.kind]);
export const densityOf = Float32Array.from(MATERIALS, (m) => m.density);
export const condOf = Float32Array.from(MATERIALS, (m) => m.k);
export const spreadOf = Uint8Array.from(MATERIALS, (m) => m.spread);
export const igniteOf = Float32Array.from(MATERIALS, (m) => m.ignite ?? Infinity);
export const hotAt = Float32Array.from(MATERIALS, (m) => (m.hot ? m.hot[0] : Infinity));
export const hotTo = Uint8Array.from(MATERIALS, (m) => (m.hot ? m.hot[1] : m.id));
export const coldAt = Float32Array.from(MATERIALS, (m) => (m.cold ? m.cold[0] : -Infinity));
export const coldTo = Uint8Array.from(MATERIALS, (m) => (m.cold ? m.cold[1] : m.id));
export const COUNT = N;
