import assert from 'node:assert/strict';
import test from 'node:test';
import { AMBIENT, ID, MATERIALS } from '../src/materials.js';
import { renderNormal, renderThermal } from '../src/render.js';
import { rng } from '../src/rng.js';
import { SCENES } from '../src/scenes.js';
import { World } from '../src/world.js';

function columnTop(world, x, id) {
  for (let y = 0; y < world.h; y++) if (world.get(x, y) === id) return y;
  return world.h;
}

test('random numbers repeat for a seed', () => {
  const a = rng(5);
  const b = rng(5);
  for (let k = 0; k < 50; k++) assert.equal(a.next(), b.next());
});

test('moving things around never creates or destroys material', () => {
  const w = new World(80, 60, { seed: 2 });
  w.paint(20, 10, 8, ID.SAND);
  w.paint(40, 15, 8, ID.WATER);
  w.paint(60, 12, 6, ID.OIL);
  w.paint(30, 40, 5, ID.WALL);
  const before = w.counts();
  for (let s = 0; s < 1500; s++) w.step();
  assert.deepEqual(w.counts(), before);
});

test('sand piles at 45 degrees: neighbouring columns differ by at most one cell', () => {
  const w = new World(120, 80, { seed: 3 });
  for (let s = 0; s < 1200; s++) {
    w.paint(60, 2, 1.5, ID.SAND);
    w.step();
  }
  for (let s = 0; s < 400; s++) w.step();
  const tops = [];
  for (let x = 0; x < w.w; x++) tops.push(columnTop(w, x, ID.SAND));
  for (let x = 1; x < w.w; x++) {
    if (tops[x] === w.h || tops[x - 1] === w.h) continue;
    assert.ok(Math.abs(tops[x] - tops[x - 1]) <= 1, `step of ${tops[x] - tops[x - 1]} at x=${x}`);
  }
  // and it really is a pile, not a flat layer
  assert.ok(w.h - Math.min(...tops) > 10);
});

test('oil floats on water', () => {
  const w = new World(40, 60, { seed: 4 });
  // stir them together: alternating stripes
  for (let y = 10; y < 50; y++) for (let x = 0; x < 40; x++) w.set(x, y, y % 2 ? ID.OIL : ID.WATER);
  for (let s = 0; s < 3000; s++) w.step();
  for (let x = 0; x < 40; x++) {
    let lowestOil = -1;
    let highestWater = w.h;
    for (let y = 0; y < w.h; y++) {
      if (w.get(x, y) === ID.OIL) lowestOil = y;
      if (w.get(x, y) === ID.WATER) highestWater = Math.min(highestWater, y);
    }
    assert.ok(lowestOil < highestWater, `column ${x}: oil down to ${lowestOil}, water up to ${highestWater}`);
  }
});

function tankLevels(world) {
  // the topmost water row in the middle column of each tank
  const left = Math.round(world.w * 0.3);
  const right = Math.round(world.w * 0.7);
  return [columnTop(world, left, ID.WATER), columnTop(world, right, ID.WATER)];
}

test('with pressure, water in two joined tanks finds one level; without, it cannot', () => {
  const run = (pressure) => {
    const w = new World(160, 90, { seed: 5, pressure });
    SCENES.tanks.build(w);
    for (let s = 0; s < 4000; s++) w.step();
    return tankLevels(w);
  };
  const [l1, r1] = run(true);
  assert.ok(Math.abs(l1 - r1) <= 2, `levels ${l1} and ${r1}`);
  const [l0, r0] = run(false);
  assert.ok(r0 - l0 > 20, `without pressure the right tank should stay low: ${l0} vs ${r0}`);
});

test('heat conduction conserves heat in a sealed solid block', () => {
  const w = new World(30, 20, { seed: 6 });
  for (let y = 0; y < 20; y++) for (let x = 0; x < 30; x++) w.set(x, y, ID.WALL);
  w.heat(10, 10, 3, 500);
  const total = () => w.temp.reduce((a, b) => a + b, 0);
  const before = total();
  for (let s = 0; s < 500; s++) w.step();
  assert.ok(Math.abs(total() - before) / before < 1e-4);
  // and it spread out
  assert.ok(w.temp[w.idx(10, 10)] < 300);
});

test('ice melts in a warm room and water boils on lava', () => {
  const w = new World(40, 40, { seed: 7 });
  w.paint(10, 30, 3, ID.ICE);
  for (let s = 0; s < 6000 && w.count(ID.ICE); s++) w.step();
  assert.equal(w.count(ID.ICE), 0);

  const v = new World(40, 40, { seed: 8 });
  for (let x = 0; x < 40; x++) for (let y = 30; y < 40; y++) v.set(x, y, ID.LAVA);
  for (let x = 0; x < 40; x++) for (let y = 26; y < 30; y++) v.set(x, y, ID.WATER);
  for (let s = 0; s < 400; s++) v.step();
  assert.ok(v.count(ID.STEAM) > 0, 'some water turned to steam');
  assert.ok(v.temp[v.idx(20, 30)] < 1000, 'the lava surface lost heat to the water');

  const u = new World(40, 40, { seed: 9 });
  for (let x = 0; x < 40; x++) u.set(x, 39, ID.WALL);
  u.paint(20, 35, 3, ID.LAVA);
  for (let s = 0; s < 20000 && u.count(ID.LAVA); s++) u.step();
  assert.equal(u.count(ID.LAVA), 0, 'left in the open, lava cools into rock');
  assert.ok(u.count(ID.ROCK) > 0);
});

test('a fire burns a log away and then goes out', () => {
  const w = new World(60, 40, { seed: 9 });
  for (let x = 10; x < 50; x++) for (let y = 30; y < 34; y++) w.set(x, y, ID.WOOD);
  w.heat(12, 31, 2, 400);
  for (let s = 0; s < 6000 && (w.count(ID.FIRE) || w.count(ID.WOOD)); s++) w.step();
  assert.equal(w.count(ID.WOOD), 0);
  assert.equal(w.count(ID.FIRE), 0);
});

test('lighting one end of a gunpowder trail sets off the whole trail', () => {
  const w = new World(100, 20, { seed: 10 });
  for (let x = 0; x < 100; x++) w.set(x, 19, ID.WALL);
  for (let x = 5; x < 95; x++) w.set(x, 18, ID.GUNPOWDER);
  w.heat(5, 18, 1, 300);
  for (let s = 0; s < 400; s++) w.step();
  assert.equal(w.count(ID.GUNPOWDER), 0);
});

test('plants grow into water and acid eats sand but not walls', () => {
  const w = new World(30, 30, { seed: 11 });
  for (let y = 20; y < 30; y++) for (let x = 0; x < 30; x++) w.set(x, y, ID.WATER);
  w.set(15, 25, ID.PLANT);
  for (let s = 0; s < 500; s++) w.step();
  assert.ok(w.count(ID.PLANT) > 5);

  const a = new World(30, 30, { seed: 12 });
  for (let x = 0; x < 30; x++) a.set(x, 29, ID.WALL);
  for (let x = 0; x < 30; x++) for (let y = 20; y < 29; y++) a.set(x, y, ID.SAND);
  a.paint(15, 8, 4, ID.ACID);
  const sand = a.count(ID.SAND);
  for (let s = 0; s < 1500; s++) a.step();
  assert.ok(a.count(ID.SAND) < sand);
  assert.equal(a.count(ID.WALL), 30);
});

test('the same seed gives the same world', () => {
  const make = () => {
    const w = new World(64, 48, { seed: 13 });
    SCENES.volcano.build(w);
    for (let s = 0; s < 300; s++) {
      SCENES.volcano.tick(w);
      w.step();
    }
    return w;
  };
  const a = make();
  const b = make();
  assert.deepEqual(a.type, b.type);
  assert.deepEqual(a.temp, b.temp);
});

test('every scene builds, and the renderer fills every pixel', () => {
  for (const scene of Object.values(SCENES)) {
    const w = new World(160, 90, { seed: 14 });
    scene.build(w);
    for (let s = 0; s < 30; s++) w.step();
    const px = new Uint8ClampedArray(w.w * w.h * 4);
    renderNormal(w, px);
    for (let i = 3; i < px.length; i += 4) assert.equal(px[i], 255);
    renderThermal(w, px);
  }
  // hot lava glows brighter than cold rock
  const w = new World(2, 1);
  w.set(0, 0, ID.LAVA);
  w.set(1, 0, ID.ROCK);
  const px = new Uint8ClampedArray(8);
  renderNormal(w, px);
  assert.ok(px[0] + px[1] > px[4] + px[5]);
  assert.equal(MATERIALS[ID.EMPTY].temp, AMBIENT);
});
