import { ID, KIND, MATERIALS, kindOf } from '../src/materials.js';
import { renderNormal, renderThermal, thermalColor } from '../src/render.js';
import { SCENES } from '../src/scenes.js';
import { World } from '../src/world.js';

const $ = (id) => document.getElementById(id);
const W = 320;
const H = 180;

const PALETTE = ['Sand', 'Water', 'Oil', 'Lava', 'Rock', 'Ice', 'Steam', 'Fire', 'Wood', 'Plant', 'Acid',
  'Gunpowder', 'Wall'].map((name) => MATERIALS[ID[name.toUpperCase()]]);
const TOOLS = [
  { id: 'erase', name: 'Erase', key: 'e' },
  { id: 'heat', name: 'Heat', key: 'h' },
  { id: 'cool', name: 'Cool', key: 'k' },
];

const state = {
  world: new World(W, H, { seed: Date.now() & 0xffff }),
  running: true,
  tool: { kind: 'material', id: ID.SAND },
  brush: 5,
  pointer: null, // { x, y, down }
  last: null,
};

const canvas = $('world');
canvas.width = W;
canvas.height = H;
const ctx = canvas.getContext('2d');
const image = ctx.createImageData(W, H);

// ---------- palette tiles: each one is a small live sample of its material

const tiles = [];

function makeTile(container, { label, key, onPick, sample }) {
  const b = document.createElement('button');
  b.className = 'tile';
  b.setAttribute('aria-pressed', 'false');
  b.setAttribute('aria-keyshortcuts', key.toUpperCase());
  const c = document.createElement('canvas');
  c.width = 24;
  c.height = 10;
  c.setAttribute('aria-hidden', 'true');
  const name = document.createElement('span');
  name.className = 'name';
  name.innerHTML = `<span></span><kbd></kbd>`;
  name.firstChild.textContent = label;
  name.lastChild.textContent = key.toUpperCase();
  b.append(c, name);
  b.addEventListener('click', onPick);
  container.append(b);
  const t = { button: b, ctx: c.getContext('2d'), sample, onPick, key };
  tiles.push(t);
  return t;
}

function materialSample(id) {
  const w = new World(24, 10, { seed: id + 7 });
  for (let y = 0; y < 10; y++) for (let x = 0; x < 24; x++) w.set(x, y, id);
  return (img) => {
    w.frame++;
    if (id === ID.FIRE) for (let i = 0; i < w.life.length; i++) w.life[i] = 5 + Math.floor(Math.random() * 26);
    renderNormal(w, img.data);
  };
}

function rampSample(from, to) {
  return (img) => {
    for (let y = 0; y < 10; y++) {
      for (let x = 0; x < 24; x++) {
        const c = thermalColor(from + ((to - from) * x) / 23);
        const p = (y * 24 + x) * 4;
        img.data.set([c[0], c[1], c[2], 255], p);
      }
    }
  };
}

for (const m of PALETTE) {
  makeTile($('palette'), {
    label: m.name, key: m.key, sample: materialSample(m.id),
    onPick: () => pick({ kind: 'material', id: m.id }),
  });
}
for (const t of TOOLS) {
  const sample = t.id === 'heat' ? rampSample(20, 1100) : t.id === 'cool' ? rampSample(20, -60) : materialSample(ID.EMPTY);
  makeTile($('tools'), { label: t.name, key: t.key, sample, onPick: () => pick({ kind: t.id }) });
}
const tileImage = new ImageData(24, 10);

function pick(tool) {
  state.tool = tool;
  const names = [...PALETTE.map((m) => m.id), ...TOOLS.map((t) => t.id)];
  tiles.forEach((t, k) => {
    const on = tool.kind === 'material' ? names[k] === tool.id : names[k] === tool.kind;
    t.button.setAttribute('aria-pressed', String(on));
  });
}

function drawTiles() {
  for (const t of tiles) {
    t.sample(tileImage);
    t.ctx.putImageData(tileImage, 0, 0);
  }
}

// ---------- scenes

function loadScene(key) {
  const world = new World(W, H, { seed: Date.now() & 0xffff, pressure: $('pressure').checked });
  SCENES[key].build(world);
  state.world = world;
  state.scene = SCENES[key];
  for (const b of $('scenes').children) b.setAttribute('aria-pressed', String(b.dataset.scene === key));
}

for (const [key, s] of Object.entries(SCENES)) {
  const b = document.createElement('button');
  b.type = 'button';
  b.dataset.scene = key;
  b.textContent = s.label;
  b.addEventListener('click', () => loadScene(key));
  $('scenes').append(b);
}

// ---------- drawing with the pointer

function cellAt(e) {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
}

function applyBrush(x, y) {
  const w = state.world;
  const t = state.tool;
  const r = state.brush;
  if (t.kind === 'erase') w.paint(x, y, r, ID.EMPTY);
  else if (t.kind === 'heat') w.heat(x, y, r, 40);
  else if (t.kind === 'cool') w.heat(x, y, r, -40);
  else {
    // loose materials go on as a scatter, so a held brush pours rather than stamps
    const k = kindOf[t.id];
    const chance = k === KIND.powder ? 0.35 : k === KIND.liquid || k === KIND.gas ? 0.5 : 1;
    w.paint(x, y, r, t.id, { chance });
  }
}

function strokeTo(p) {
  const from = state.last ?? p;
  const dist = Math.hypot(p.x - from.x, p.y - from.y);
  const steps = Math.max(1, Math.ceil(dist / Math.max(1, state.brush * 0.5)));
  for (let s = 1; s <= steps; s++) {
    applyBrush(from.x + ((p.x - from.x) * s) / steps, from.y + ((p.y - from.y) * s) / steps);
  }
  state.last = p;
}

canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  state.pointer = { ...cellAt(e), down: true };
  state.last = null;
  strokeTo(state.pointer);
});
canvas.addEventListener('pointermove', (e) => {
  const p = cellAt(e);
  state.pointer = { ...p, down: state.pointer?.down ?? false };
  if (state.pointer.down) strokeTo(p);
});
const lift = () => {
  if (state.pointer) state.pointer.down = false;
  state.last = null;
};
canvas.addEventListener('pointerup', lift);
canvas.addEventListener('pointercancel', lift);
canvas.addEventListener('pointerleave', () => {
  if (!state.pointer?.down) state.pointer = null;
});

function readout() {
  const p = state.pointer;
  if (!p) return 'Point at the tank to read a cell';
  const x = Math.floor(p.x);
  const y = Math.floor(p.y);
  const w = state.world;
  if (!w.inside(x, y)) return 'Point at the tank to read a cell';
  const i = w.idx(x, y);
  const name = w.type[i] === ID.EMPTY ? 'Air' : MATERIALS[w.type[i]].name;
  return `${name}, ${Math.round(w.temp[i])} °C at cell ${x}, ${y}`;
}

// ---------- controls

function setRunning(on) {
  state.running = on;
  const b = $('play');
  b.classList.toggle('running', on);
  b.querySelector('span').textContent = on ? 'Pause' : 'Play';
}

$('play').addEventListener('click', () => setRunning(!state.running));
$('step').addEventListener('click', () => {
  setRunning(false);
  state.world.step();
});
$('brush').addEventListener('input', (e) => {
  state.brush = Number(e.target.value);
  $('brush-out').textContent = e.target.value;
});
$('pressure').addEventListener('change', (e) => {
  state.world.pressure = e.target.checked;
});
$('thermal').addEventListener('change', (e) => {
  $('thermal-key').hidden = !e.target.checked;
});

function setBrush(v) {
  state.brush = Math.max(1, Math.min(20, v));
  $('brush').value = state.brush;
  $('brush-out').textContent = state.brush;
}

window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const tag = e.target.tagName;
  if (tag === 'INPUT' && e.target.type !== 'checkbox' && e.target.type !== 'range') return;
  const k = e.key.toLowerCase();
  if (k === ' ' && tag !== 'BUTTON') {
    e.preventDefault();
    setRunning(!state.running);
  } else if (k === 't') {
    $('thermal').click();
  } else if (k === '[') setBrush(state.brush - 1);
  else if (k === ']') setBrush(state.brush + 1);
  else if (k === '.') $('step').click();
  else {
    const t = tiles.find((q) => q.key === k);
    if (t) t.onPick();
  }
});

// thermal colour key
(() => {
  const c = $('ramp');
  const g = c.getContext('2d');
  for (let x = 0; x < c.width; x++) {
    // piecewise scale so the interesting range gets room: -60..20..400..1200
    const u = x / (c.width - 1);
    const t = u < 1 / 3 ? -60 + 80 * (u * 3) : u < 2 / 3 ? 20 + 380 * ((u - 1 / 3) * 3) : 400 + 800 * ((u - 2 / 3) * 3);
    const col = thermalColor(t);
    g.fillStyle = `rgb(${col[0] | 0}, ${col[1] | 0}, ${col[2] | 0})`;
    g.fillRect(x, 0, 1, c.height);
  }
})();

// ---------- main loop

let lastReadout = 0;
function frame(now) {
  if (state.pointer?.down) strokeTo(state.pointer); // a held brush keeps pouring
  if (state.running) {
    state.scene?.tick?.(state.world);
    state.world.step();
  }
  if ($('thermal').checked) renderThermal(state.world, image.data);
  else renderNormal(state.world, image.data);
  ctx.putImageData(image, 0, 0);
  drawTiles();
  if (now - lastReadout > 120) {
    $('readout').textContent = readout();
    lastReadout = now;
  }
  requestAnimationFrame(frame);
}

pick(state.tool);
setRunning(true);
loadScene('volcano');
requestAnimationFrame(frame);
