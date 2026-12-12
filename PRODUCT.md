# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Portfolio viewers: college admissions readers, internship and job recruiters, and other engineers who open the link from Caden's GitHub or résumé, mostly on a laptop or desktop. They give it a few minutes to judge whether the work is real, interesting and well made.

## Product Purpose
A falling-sand sandbox where every cell has a temperature. Visitors draw 13 materials and three tools into a 320 × 180 tank and watch them react: lava boils water, steam rains back down, fire lights wood, lava crusts into rock. Success is a visitor who sees the volcano scene running, draws something within seconds, and notices the thermal view and the liquids-find-their-level behaviour that set it apart.

## Positioning
Plain JavaScript, no libraries: a per-cell heat solver with conduction, temperature-threshold reactions, and a pressure pass so liquids find their level (which plain falling-sand rules can't do), with measured experiments in the README (U-tube levels, lava crust growing as √t).

## Operating Context
Opened as a GitHub Pages link (https://cadenap210.github.io/falling_sand/) next to the README. Desktop browsers with mouse and keyboard first (keyboard shortcuts for every material); touch should still work.

## Capabilities and Constraints
- Materials: Sand, Water, Oil, Lava, Rock, Ice, Steam, Fire, Wood, Plant, Acid, Gunpowder, Wall, each with a key. Tools: Erase, Heat, Cool.
- Scenes: Empty tank, Volcano and lake, Hourglass, Two tanks and a pipe, Bonfire in the rain.
- Controls: play/pause (Space), step (.), brush size ([ ]), thermal view (T) with its colour key, liquids-find-their-level toggle, a readout of the material and temperature under the pointer.
- Static site, no build step; `npm test` must keep passing.

## Brand Commitments
Author: Caden Pitcher (CadenAP210). Copy is plain and honest; no hype, no invented claims.

Standing preference (chosen 2026-12-12): the category standard, executed with full craft. Quality bar: Observable / Distill and Chrome DevTools. Conventional treatment across all of Caden's project front ends ("Conventional for all"), each tuned to its own subject; no themed visual worlds.

## Evidence on Hand
README results and figures in results/ (levels.svg, crust.svg, speed table, app.jpg). Real measured numbers only.

## Product Principles
- The tank is the hero; the materials supply the colour.
- Everything reachable from the keyboard, with keys shown.
- The temperature field is a first-class view, not a hidden debug mode.

## Accessibility & Inclusion
Keyboard reachable controls with visible focus, readable contrast, respect prefers-reduced-motion. No formal standard set.
