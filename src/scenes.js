// Starting scenes. Each one sets up a small experiment you can poke at.
// build() lays it out; an optional tick() runs every frame (the volcano uses it to erupt).

import { ID } from './materials.js';

function box(world, x0, y0, x1, y1, id) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) world.set(x, y, id);
}

function walls(world) {
  const { w, h } = world;
  box(world, 0, h - 2, w - 1, h - 1, ID.WALL);
}

export const SCENES = {
  empty: {
    label: 'Empty tank',
    build(world) {
      walls(world);
    },
  },
  volcano: {
    label: 'Volcano and lake',
    build(world) {
      const { w, h } = world;
      walls(world);
      const cx = Math.round(w * 0.3);
      // a rock cone with a lava chamber, next to a lake held back by a rock bank
      for (let y = Math.round(h * 0.45); y < h - 2; y++) {
        const half = Math.round((y - h * 0.45) * 1.1) + 4;
        for (let x = cx - half; x <= cx + half; x++) world.set(x, y, ID.ROCK);
      }
      box(world, cx - 3, Math.round(h * 0.45), cx + 3, h - 8, ID.LAVA);
      box(world, cx - 12, h - 22, cx + 12, h - 8, ID.LAVA);
      world.vent = { x: cx, y: Math.round(h * 0.45) - 3 };
      const lake = Math.round(w * 0.62);
      box(world, lake, h - 40, w - 1, h - 3, ID.WATER);
      box(world, lake - 4, h - 44, lake - 1, h - 3, ID.ROCK);
      // a tree of wood with a plant crown above the lake shore
      const tx = Math.round(w * 0.85);
      box(world, tx, h - 70, tx + 2, h - 41, ID.WOOD);
      world.paint(tx + 1, h - 76, 9, ID.PLANT);
    },
    // the vent erupts for the first ten seconds or so
    tick(world) {
      if (world.frame < 700 && world.vent) world.paint(world.vent.x, world.vent.y, 2.5, ID.LAVA, { chance: 0.4 });
    },
  },
  hourglass: {
    label: 'Hourglass',
    build(world) {
      const { w, h } = world;
      walls(world);
      const cx = Math.round(w / 2);
      const top = 10;
      const mid = Math.round(h / 2);
      const bot = h - 6;
      for (let y = top; y <= bot; y++) {
        const half = Math.round(Math.abs(y - mid) * 0.9) + 2;
        world.set(cx - half - 1, y, ID.WALL);
        world.set(cx + half + 1, y, ID.WALL);
        world.set(cx - half - 2, y, ID.WALL);
        world.set(cx + half + 2, y, ID.WALL);
      }
      for (let x = cx - 72; x <= cx + 72; x++) {
        world.set(x, top - 1, ID.WALL);
        world.set(x, bot + 1, ID.WALL);
      }
      for (let y = top; y < mid - 8; y++) {
        const half = Math.round(Math.abs(y - mid) * 0.9) + 1;
        for (let x = cx - half; x <= cx + half; x++) world.set(x, y, ID.SAND);
      }
    },
  },
  tanks: {
    label: 'Two tanks and a pipe',
    build(world) {
      const { w, h } = world;
      walls(world);
      // two tanks joined at the bottom; the left one starts full
      const y0 = Math.round(h * 0.2);
      const y1 = h - 12;
      const l0 = Math.round(w * 0.2);
      const r1 = Math.round(w * 0.8);
      const gap = Math.round(w * 0.2);
      const mid0 = Math.round(w / 2 - gap / 2);
      const mid1 = Math.round(w / 2 + gap / 2);
      for (let y = y0; y <= y1 + 6; y++) {
        world.set(l0, y, ID.WALL);
        world.set(r1, y, ID.WALL);
      }
      for (let y = y0; y <= y1; y++) {
        world.set(mid0, y, ID.WALL);
        world.set(mid1, y, ID.WALL);
      }
      box(world, mid0, y1, mid1, y1, ID.WALL);
      box(world, l0, y1 + 6, r1, y1 + 6, ID.WALL);
      box(world, l0 + 1, y0 + 10, mid0 - 1, y1 + 5, ID.WATER);
      box(world, mid0, y1 + 1, mid1, y1 + 5, ID.WATER);
    },
  },
  bonfire: {
    label: 'Bonfire in the rain',
    build(world) {
      const { w, h } = world;
      walls(world);
      const cx = Math.round(w / 2);
      for (let k = 0; k < 6; k++) box(world, cx - 30 + k * 4, h - 5 - k * 3, cx + 30 - k * 4, h - 3 - k * 3, ID.WOOD);
      world.heat(cx, h - 19, 3, 400); // kindling: the top logs start above their ignition point
      box(world, 20, 8, w - 21, 14, ID.STEAM);
      box(world, 10, h - 6, 40, h - 3, ID.GUNPOWDER);
    },
  },
};
