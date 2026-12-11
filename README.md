# falling_sand

A falling-sand sandbox where every cell has a temperature. You draw sand, water, oil, lava, wood, ice, gunpowder and more into a tank and watch them react. Lava boils water into steam, steam rises, cools and rains back down, fire lights wood, and lava that loses enough heat sets into rock. It runs in the browser in plain JavaScript, with no libraries and no build step.

**Play it: https://cadenap210.github.io/falling_sand/**

![the app](results/app.jpg)

*The volcano scene a few seconds in. Lava from the vent runs down the cone and crusts over as it cools, and the chamber inside still glows.*

## Running it

```sh
python3 -m http.server 8000     # then open http://localhost:8000
npm test                        # 12 tests, a few seconds
node experiments/run.js         # the experiments below, about 90 s
```

Drag on the tank to draw. Each material has a key, shown on its tile. Space pauses, `.` steps one frame, `T` switches to the thermal view, and `[` and `]` change the brush size. The readout under the tank shows the material and temperature of the cell under the pointer.

## Materials

| material | kind | what it does |
|---|---|---|
| Sand | powder | falls and piles at 45°, sinks through liquids |
| Water | liquid | boils to steam at 100 °C, freezes to ice below 0 °C, puts out fire |
| Oil | liquid | floats on water, catches fire at 220 °C |
| Lava | liquid | starts at 1100 °C, sets into rock below 500 °C |
| Rock | solid | melts back into lava above 900 °C |
| Ice | solid | starts at −30 °C, melts above 0 °C |
| Steam | gas | rises, cools, and condenses back into water below 90 °C |
| Smoke | gas | rises and fades |
| Fire | — | burns at 800 °C, heats whatever it touches, goes out into smoke |
| Wood | solid | catches fire at 280 °C and burns for a long time |
| Plant | solid | slowly grows into water it touches, catches fire at 180 °C |
| Acid | liquid | eats anything except walls, water and other acid, and gets used up doing it |
| Gunpowder | powder | explodes at 160 °C, and the blast sets off the gunpowder next to it |
| Wall | solid | indestructible |

The Heat and Cool tools add or remove 40 °C per frame under the brush, which is how you melt rock, freeze a lake or set off gunpowder from a distance.

## How it works

The tank is a 320 × 180 grid. Each cell stores a material, a temperature, a shade (so grains have texture) and a life counter (for fire and smoke). Every frame does four passes:

1. **Movement.** Cells are scanned bottom to top, alternating left-to-right and right-to-left by row and frame so nothing drifts one way. Powders fall straight down or diagonally. Liquids also slide sideways up to a few cells. Gases rise. A cell can sink into a lighter fluid (that's how sand settles through water and oil ends up on top), and each cell moves at most once per frame.
2. **Pressure.** Plain falling-sand rules have no pressure: liquid only ever moves down or sideways, so water poured into one side of a U-tube never rises in the other side. This pass fixes that. It finds each connected body of a liquid and takes settled cells from its highest surface. It moves them to the lowest open spot next to the body that has something under it, but only when that spot is more than one cell lower. You can turn it off with the checkbox to see the difference.
3. **Heat.** Each cell exchanges heat with its four neighbours at a rate set by the lower of the two conductivities. The step is explicit, and the rate is capped so it stays stable. Empty air drifts back toward 20 °C, and steam and smoke do the same more slowly, which is what turns a steam cloud into rain.
4. **Reactions.** These are temperature thresholds: melting, freezing, boiling, condensing, catching fire, exploding. Plants growing and acid dissolving are small random chances each frame.

Fire gets one special rule. A flame heats a random flammable neighbour by 30 °C every frame on top of conduction, standing in for radiation and hot gas. By conduction alone, a flame warms wood by about 9 °C a frame. A flame lives 10 to 30 frames, so it goes out before the wood reaches 280 °C. Even with the rule, a small starting flame lit the bonfire scene in only 3 of 10 seeds, so the scene now heats its top logs past their ignition point instead.

Two other tuning problems were fixed by changing numbers. Lava froze almost the moment it left the vent until air and rock conducted less heat. Steam clouds collapsed into a single downpour until condensation became a small chance per frame.

## Experiments

Run with `node experiments/run.js`. The numbers below come from `results/results.json`.

### 1. Does water find its level?

The "Two tanks and a pipe" scene starts with the left tank full and the right one empty, joined at the bottom. I tracked the water height in each tank over 6000 frames, with the pressure pass on and off, for 5 seeds.

![water levels in the two tanks](results/levels.svg)

- **With pressure on**, the two levels meet within 2 cells after 700 to 775 frames (median 725, about 12 seconds at 60 frames a second) in all 5 seeds. They settle at 59 cells on the left and 57 or 58 on the right. That leftover gap of up to 2 cells is built in, because the pass only moves water down by more than one cell.
- **With pressure off**, the left level drops 5 cells as water runs along the pipe into the bottom of the right tank, and then everything stops. The right tank never fills above the pipe, and the left tank keeps 117 cells of water for good.

Real water in a U-tube overshoots and sloshes back and forth before it settles. Here the levels creep together without any overshoot, because cells have no momentum. That is a limit of the model.

### 2. How fast does a lava crust grow?

This experiment uses a column of lava 160 cells deep at 1100 °C, with its top row held at 20 °C, so rock forms where the lava has cooled below 500 °C. Pure conduction from a cold surface predicts a crust thickness of 2z√(κt). Here κ is the diffusivity (0.06 cells² per frame for lava and rock in this model) and z solves erf(z) = (500 − 20) / (1100 − 20), so z = 0.417.

![crust thickness over time](results/crust.svg)

The crust grows as t^0.503, close to the theoretical square root. After 30,000 frames it is 35 cells thick against 35.4 predicted. The simulation runs slightly behind the curve because the crust grows in whole cells while the formula is smooth.

This checks the heat solver, not volcanology. Real solidifying lava also gives off latent heat, which slows the crust, and this model has no latent heat.

### 3. Speed

Milliseconds per frame on a 320 × 180 grid, single-threaded, on an Apple M3:

| scene | ms per frame |
|---|---:|
| Empty tank | 0.72 |
| Hourglass | 0.85 |
| Bonfire in the rain | 0.91 |
| Volcano and lake | 1.18 |
| Two tanks and a pipe | 1.33 |
| Tank full to the brim with sand and water | 4.30 |

Even the worst case leaves plenty of a 16.7 ms frame for drawing. The pressure pass is most of the extra cost in the water-heavy scenes, because it flood-fills every liquid body every frame.

## Limits

- **No momentum.** Things fall one cell per frame at most, liquids never splash, and nothing gets thrown by explosions.
- **No convection.** Hot air doesn't rise, so heat only moves by conduction, by hot materials moving, and by the flame rule.
- **No latent heat.** Melting and boiling happen the instant a cell crosses its threshold, with no extra energy needed.
- **The pressure pass is a teleport.** It moves water from the top of a body to its lowest open edge in one frame, which looks right for tanks and pools but isn't how pressure really works.

## Layout

```
src/materials.js   the materials table and typed lookups for the hot loop
src/world.js       the grid and the four passes
src/render.js      normal and thermal colouring
src/scenes.js      the starting scenes
web/               the page: palette, brush, controls
experiments/       the experiments and their SVG figures
test/              node --test
```

## License

MIT
