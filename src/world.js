// The world: a grid of cells, each holding a material, a temperature, a
// per-grain shade (for texture) and a life counter (for fire and smoke).
//
// One step does four things in order:
//   1. movement   powders fall and pile, liquids fall and spread, gases rise
//   2. pressure   (optional) settled liquid flows from the highest surface of
//                 a connected body to the lowest open spot next to it, so
//                 water finds its level, which plain falling sand rules can't do
//   3. heat       conduction between neighbours, plus air relaxing to room temperature
//   4. reactions  melting, freezing, boiling, burning, growing, dissolving, exploding

import {
  AMBIENT, COUNT, ID, KIND, MATERIALS, coldAt, coldTo, condOf, densityOf, hotAt, hotTo, igniteOf, kindOf,
  spreadOf,
} from './materials.js';
import { rng } from './rng.js';

const { EMPTY, WATER, FIRE, SMOKE, STEAM, WALL, ACID, PLANT } = ID;
const SOLID = KIND.solid;
const POWDER = KIND.powder;
const LIQUID = KIND.liquid;
const GAS = KIND.gas;
const FIREK = KIND.fire;

export const HEAT_RATE = 0.24; // per neighbour; four neighbours stay under 1, so the explicit step is stable
const AIR_RELAX = 0.02; // empty air drifts back to room temperature
const GAS_RELAX = 0.002; // so do steam and smoke, more slowly: that is what makes clouds rain
const FIRE_TEMP = 800;
const FLAME_HEAT = 30; // °C a flame adds to one flammable neighbour per frame
const FIRE_MOVES_BELOW = 25; // long-burning fire (wood) stays put until it is nearly out

const lifeRange = MATERIALS.map((m) => m.life ?? [0, 0]);
const explodeOf = Float32Array.from(MATERIALS, (m) => m.explode ?? 0);
const burnOf = Float32Array.from(MATERIALS, (m) => m.burn ?? 0);

export class World {
  constructor(width, height, { seed = 1, pressure = true } = {}) {
    this.w = width;
    this.h = height;
    this.pressure = pressure;
    this.r = rng(seed);
    const n = width * height;
    this.type = new Uint8Array(n);
    this.shade = new Uint8Array(n);
    this.life = new Uint16Array(n);
    this.temp = new Float32Array(n).fill(AMBIENT);
    this.next = new Float32Array(n);
    this.stamp = new Uint32Array(n); // frame on which the cell last moved
    this.label = new Int32Array(n); // scratch for the pressure pass
    this.stack = new Int32Array(n);
    this.frame = 0;
  }

  idx(x, y) {
    return y * this.w + x;
  }

  inside(x, y) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }

  get(x, y) {
    return this.inside(x, y) ? this.type[y * this.w + x] : WALL;
  }

  /** Put a fresh cell of material `id` at (x, y). */
  set(x, y, id, temp) {
    if (!this.inside(x, y)) return;
    const i = y * this.w + x;
    this.place(i, id);
    if (temp !== undefined) this.temp[i] = temp;
  }

  place(i, id) {
    const m = MATERIALS[id];
    this.type[i] = id;
    this.shade[i] = Math.floor(this.r.next() * 256);
    if (id === EMPTY) {
      // leave the air as hot or cold as it was
    } else if (m.temp !== AMBIENT) {
      this.temp[i] = m.temp;
    } else {
      this.temp[i] = AMBIENT;
    }
    const [a, b] = lifeRange[id];
    this.life[i] = b ? a + Math.floor(this.r.next() * (b - a)) : 0;
  }

  /** Brush: a filled disc. By default only fills empty cells; erasing (id 0) clears anything but walls' edges. */
  paint(cx, cy, radius, id, { replace = false, chance = 1 } = {}) {
    const r2 = radius * radius;
    for (let y = Math.floor(cy - radius); y <= cy + radius; y++) {
      for (let x = Math.floor(cx - radius); x <= cx + radius; x++) {
        if (!this.inside(x, y) || (x - cx) ** 2 + (y - cy) ** 2 > r2) continue;
        if (chance < 1 && this.r.next() > chance) continue;
        const i = y * this.w + x;
        if (id === EMPTY || replace || this.type[i] === EMPTY) this.place(i, id);
      }
    }
  }

  /** Heat brush: add `delta` degrees to every cell in the disc. */
  heat(cx, cy, radius, delta) {
    const r2 = radius * radius;
    for (let y = Math.floor(cy - radius); y <= cy + radius; y++) {
      for (let x = Math.floor(cx - radius); x <= cx + radius; x++) {
        if (!this.inside(x, y) || (x - cx) ** 2 + (y - cy) ** 2 > r2) continue;
        const i = y * this.w + x;
        this.temp[i] = Math.max(-273, this.temp[i] + delta);
      }
    }
  }

  clear() {
    this.type.fill(EMPTY);
    this.life.fill(0);
    this.temp.fill(AMBIENT);
  }

  count(id) {
    let c = 0;
    for (let i = 0; i < this.type.length; i++) if (this.type[i] === id) c++;
    return c;
  }

  counts() {
    const c = new Array(COUNT).fill(0);
    for (let i = 0; i < this.type.length; i++) c[this.type[i]]++;
    return c;
  }

  step() {
    this.frame++;
    this.move();
    if (this.pressure) this.level();
    this.conduct();
    this.react();
  }

  // ---------- 1. movement

  swap(i, j) {
    const { type, shade, life, temp, stamp } = this;
    let t = type[i]; type[i] = type[j]; type[j] = t;
    t = shade[i]; shade[i] = shade[j]; shade[j] = t;
    t = life[i]; life[i] = life[j]; life[j] = t;
    t = temp[i]; temp[i] = temp[j]; temp[j] = t;
    stamp[j] = this.frame;
    if (type[i] !== EMPTY) stamp[i] = this.frame;
  }

  /** Can a cell of material `a` sink into cell j? (empty, or a lighter fluid) */
  sinkInto(a, j) {
    const b = this.type[j];
    if (b === EMPTY) return true;
    const kb = kindOf[b];
    return (kb === LIQUID || kb === GAS || kb === FIREK) && densityOf[b] < densityOf[a];
  }

  /** Can a cell of material `a` rise into cell j? (empty, or a heavier fluid) */
  riseInto(a, j) {
    const b = this.type[j];
    if (b === EMPTY) return true;
    const kb = kindOf[b];
    return (kb === LIQUID || kb === GAS) && densityOf[b] > densityOf[a];
  }

  move() {
    const { w, h, type, stamp, r } = this;
    const f = this.frame;
    for (let y = h - 1; y >= 0; y--) {
      const ltr = ((y + f) & 1) === 0;
      for (let k = 0; k < w; k++) {
        const x = ltr ? k : w - 1 - k;
        const i = y * w + x;
        const a = type[i];
        if (a === EMPTY || stamp[i] === f) continue;
        const kind = kindOf[a];
        if (kind === POWDER) this.movePowder(i, x, y, a, r);
        else if (kind === LIQUID) this.moveLiquid(i, x, y, a, r);
        else if (kind === GAS) this.moveGas(i, x, y, a, r);
        else if (kind === FIREK) this.moveFire(i, x, y, r);
      }
    }
  }

  movePowder(i, x, y, a, r) {
    const { w, h } = this;
    if (y + 1 >= h) return;
    const below = i + w;
    if (this.sinkInto(a, below)) {
      // grains sink through liquid at half speed
      if (this.type[below] === EMPTY || r.next() < 0.5) this.swap(i, below);
      return;
    }
    const d = r.next() < 0.5 ? -1 : 1;
    for (const dx of [d, -d]) {
      const nx = x + dx;
      if (nx < 0 || nx >= w) continue;
      const j = below + dx;
      // the side cell must be open too, so grains don't slip through diagonal cracks
      if (this.sinkInto(a, j) && this.sinkInto(a, i + dx)) {
        this.swap(i, j);
        return;
      }
    }
  }

  moveLiquid(i, x, y, a, r) {
    const { w, h } = this;
    if (y + 1 < h) {
      const below = i + w;
      if (this.sinkInto(a, below)) {
        this.swap(i, below);
        return;
      }
      const d = r.next() < 0.5 ? -1 : 1;
      for (const dx of [d, -d]) {
        const nx = x + dx;
        if (nx < 0 || nx >= w) continue;
        if (this.sinkInto(a, below + dx) && this.sinkInto(a, i + dx)) {
          this.swap(i, below + dx);
          return;
        }
      }
    }
    // spread sideways: slide up to `spread` cells in one direction, stopping at anything in the way
    const d = r.next() < 0.5 ? -1 : 1;
    const reach = spreadOf[a];
    for (const dx of [d, -d]) {
      let best = -1;
      for (let s = 1; s <= reach; s++) {
        const nx = x + dx * s;
        if (nx < 0 || nx >= w) break;
        const j = i + dx * s;
        if (!this.sinkInto(a, j)) break;
        best = j;
        // stop early where it can fall
        if (y + 1 < h && this.sinkInto(a, j + w)) break;
      }
      if (best >= 0) {
        this.swap(i, best);
        return;
      }
    }
  }

  moveGas(i, x, y, a, r) {
    const { w } = this;
    if (a === SMOKE) {
      if (--this.life[i] === 0) {
        this.type[i] = EMPTY;
        return;
      }
    }
    if (r.next() < 0.3) return; // gases drift, they don't race
    const dx = r.int(3) - 1;
    const nx = x + dx;
    if (y > 0 && nx >= 0 && nx < w) {
      const j = i - w + dx;
      if (this.riseInto(a, j)) {
        this.swap(i, j);
        return;
      }
    }
    const sx = x + (r.next() < 0.5 ? -1 : 1);
    if (sx >= 0 && sx < w && this.riseInto(a, i - x + sx)) this.swap(i, i - x + sx);
  }

  moveFire(i, x, y, r) {
    const { w } = this;
    if (--this.life[i] === 0) {
      if (r.next() < 0.35) this.place(i, SMOKE);
      else this.type[i] = EMPTY;
      return;
    }
    if (this.life[i] > FIRE_MOVES_BELOW || r.next() < 0.5) return;
    const dx = r.int(3) - 1;
    const nx = x + dx;
    if (y > 0 && nx >= 0 && nx < w && this.type[i - w + dx] === EMPTY) this.swap(i, i - w + dx);
  }

  // ---------- 2. pressure: liquids find their level

  level() {
    const { w, h, type, stamp, label, stack } = this;
    const f = this.frame;
    label.fill(0);
    let comp = 0;
    const srcs = [];
    const dsts = [];
    for (let s = 0; s < type.length; s++) {
      const a = type[s];
      if (kindOf[a] !== LIQUID || label[s]) continue;
      comp++;
      srcs.length = 0;
      dsts.length = 0;
      let sp = 0;
      stack[sp++] = s;
      label[s] = comp;
      let size = 0;
      while (sp) {
        const i = stack[--sp];
        size++;
        const x = i % w;
        const y = (i - x) / w;
        // a settled surface cell (nothing of the same liquid on top) can be a source
        if (stamp[i] !== f && (y === 0 || type[i - w] !== a)) srcs.push(i);
        for (let n = 0; n < 4; n++) {
          const nx = n === 0 ? x - 1 : n === 1 ? x + 1 : x;
          const ny = n === 2 ? y - 1 : n === 3 ? y + 1 : y;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const j = ny * w + nx;
          const b = type[j];
          if (b === a) {
            if (!label[j]) {
              label[j] = comp;
              stack[sp++] = j;
            }
          } else if (b === EMPTY && label[j] !== -comp) {
            // an open spot next to the body, resting on something
            label[j] = -comp;
            const below = ny + 1 < h ? kindOf[type[j + w]] : SOLID;
            if (ny + 1 >= h || (below !== KIND.empty && below !== GAS && below !== FIREK)) dsts.push(j);
          }
        }
      }
      if (!srcs.length || !dsts.length) continue;
      srcs.sort((p, q) => p - q); // highest (smallest y) first
      dsts.sort((p, q) => q - p); // lowest first
      const moves = Math.min(srcs.length, dsts.length, 1 + (size >> 7));
      for (let m = 0; m < moves; m++) {
        const si = srcs[m];
        const di = dsts[m];
        if (Math.floor(di / w) <= Math.floor(si / w) + 1) break;
        this.swap(si, di);
      }
    }
  }

  // ---------- 3. heat

  conduct() {
    const { w, h, type, temp, next } = this;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const a = type[i];
        const ka = condOf[a];
        const t = temp[i];
        let dt = 0;
        if (x > 0) dt += HEAT_RATE * Math.min(ka, condOf[type[i - 1]]) * (temp[i - 1] - t);
        if (x + 1 < w) dt += HEAT_RATE * Math.min(ka, condOf[type[i + 1]]) * (temp[i + 1] - t);
        if (y > 0) dt += HEAT_RATE * Math.min(ka, condOf[type[i - w]]) * (temp[i - w] - t);
        if (y + 1 < h) dt += HEAT_RATE * Math.min(ka, condOf[type[i + w]]) * (temp[i + w] - t);
        if (a === EMPTY) dt += AIR_RELAX * (AMBIENT - t);
        else if (kindOf[a] === GAS) dt += GAS_RELAX * (AMBIENT - t);
        next[i] = t + dt;
      }
    }
    this.temp = next;
    this.next = temp;
  }

  // ---------- 4. reactions

  react() {
    const { w, h, type, temp, life, r } = this;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const a = type[i];
        if (a === EMPTY || a === WALL) continue;
        const t = temp[i];
        if (a === FIRE) {
          if (t < FIRE_TEMP) temp[i] = FIRE_TEMP;
          // water puts fire out
          if (this.touches(x, y, WATER) && r.next() < 0.5) {
            this.place(i, STEAM);
            continue;
          }
          if (y > 0 && type[i - w] === EMPTY && r.next() < 0.03) this.place(i - w, SMOKE);
          // flames heat what they touch by radiation and hot gas, much faster than
          // conduction alone would, which is what lets a small flame light a log
          const [nx, ny] = this.neighbour(x, y);
          if (this.inside(nx, ny)) {
            const j = ny * w + nx;
            if (igniteOf[type[j]] < Infinity) temp[j] += FLAME_HEAT;
          }
          continue;
        }
        if (t >= igniteOf[a]) {
          if (explodeOf[a]) this.explode(x, y, explodeOf[a]);
          else {
            const fuel = burnOf[a];
            this.type[i] = FIRE;
            life[i] = Math.max(2, Math.round(fuel * (0.7 + 0.6 * r.next())));
          }
          continue;
        }
        if (t > hotAt[a]) {
          this.convert(i, hotTo[a]);
          continue;
        }
        if (t < coldAt[a]) {
          // steam only condenses now and then, so clouds drizzle rather than collapse
          if (a !== STEAM || r.next() < 0.004) this.convert(i, coldTo[a]);
          continue;
        }
        if (a === PLANT && r.next() < 0.02) this.grow(x, y);
        else if (a === ACID && r.next() < 0.15) this.dissolve(i, x, y);
      }
    }
  }

  /** Change material but keep the temperature (so melted ice is cold water). */
  convert(i, id) {
    const t = this.temp[i];
    this.place(i, id);
    this.temp[i] = t;
  }

  touches(x, y, id) {
    return this.get(x - 1, y) === id || this.get(x + 1, y) === id || this.get(x, y - 1) === id ||
      this.get(x, y + 1) === id;
  }

  neighbour(x, y) {
    const n = this.r.int(4);
    return n === 0 ? [x - 1, y] : n === 1 ? [x + 1, y] : n === 2 ? [x, y - 1] : [x, y + 1];
  }

  grow(x, y) {
    const [nx, ny] = this.neighbour(x, y);
    if (this.get(nx, ny) === WATER) this.convert(this.idx(nx, ny), PLANT);
  }

  dissolve(i, x, y) {
    const [nx, ny] = this.neighbour(x, y);
    const b = this.get(nx, ny);
    if (b === EMPTY || b === WALL || b === ACID || b === WATER) return;
    this.place(this.idx(nx, ny), this.r.next() < 0.3 ? SMOKE : EMPTY);
    if (this.r.next() < 0.4) this.place(i, EMPTY);
  }

  explode(cx, cy, radius) {
    const r2 = radius * radius;
    for (let y = cy - radius; y <= cy + radius; y++) {
      for (let x = cx - radius; x <= cx + radius; x++) {
        if (!this.inside(x, y) || (x - cx) ** 2 + (y - cy) ** 2 > r2) continue;
        const i = y * this.w + x;
        const b = this.type[i];
        if (b === WALL) continue;
        // a fireball: air, loose grains and plants go up in flame; other gunpowder is
        // only heated, so it goes off a frame later and the blast travels as a chain
        const loose = b === EMPTY || b === PLANT || (kindOf[b] === POWDER && b !== ID.GUNPOWDER);
        if (loose || (x === cx && y === cy)) {
          this.place(i, FIRE);
          this.life[i] = 6 + this.r.int(14);
        }
        this.temp[i] = Math.max(this.temp[i], 600);
      }
    }
  }
}
