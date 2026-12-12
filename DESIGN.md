---
name: Falling sand
description: A clean dark sandbox workbench where the materials supply all the colour.
colors:
  bg: "#0d1117"
  panel: "#151b23"
  raised: "#1c232d"
  line: "#262e39"
  line-strong: "#353f4c"
  text: "#e6edf3"
  muted: "#8b96a3"
  faint: "#808b99"
  heat-amber: "#e3a13b"
  heat-amber-strong: "#f0b453"
  amber-ink: "#2b1a02"
  amber-selected-ground: "#3a2a10"
  focus-blue: "#6ca4f8"
typography:
  title:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, sans-serif"
    fontSize: "17px"
    fontWeight: 600
    letterSpacing: "-0.01em"
  body:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.45
  pane-heading:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, sans-serif"
    fontSize: "13px"
    fontWeight: 600
  tile-label:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, sans-serif"
    fontSize: "12px"
    fontWeight: 500
rounded:
  control: "6px"
  key: "3px"
spacing:
  pane-x: "16px"
  pane-y: "14px"
  tile-gap: "6px"
components:
  button-primary:
    backgroundColor: "{colors.heat-amber}"
    textColor: "{colors.amber-ink}"
    rounded: "{rounded.control}"
    padding: "9px 18px"
  button-primary-running:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.text}"
  button-quiet:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.text}"
    rounded: "{rounded.control}"
    padding: "6px 12px"
  material-tile:
    backgroundColor: "{colors.bg}"
    textColor: "{colors.text}"
    rounded: "{rounded.control}"
  material-tile-selected:
    backgroundColor: "{colors.amber-selected-ground}"
    textColor: "{colors.text}"
---

# Design System: Falling sand

## Overview
**Creative North Star: "The Instrument Bench"**

A workbench around one tank. The tank canvas is the largest thing on the page and the only place with real colour; the materials and the thermal ramp supply it. Around it sit quiet instruments: a top bar with play/pause and step, a status bar that reads out the cell under the pointer, and an inspector of live material tiles, tools and scenes. The craft bar is Chrome DevTools and Observable. The earlier glass-tank-on-a-limestone-bench look was replaced by this category standard.

**Key Characteristics:**
- Colour belongs to the materials; the UI is neutral.
- Amber marks the selected tool or scene, an echo of heat.
- Every material and toggle shows its keyboard key.

## Colors
Neutral blue-greys with one amber selection colour.

### Primary
- **Heat Amber** (#e3a13b): the selected material, tool and scene; the Play button when paused; switches when on.

### Neutral
- **Stage Black** (#0d1117), **Panel** (#151b23), **Raised** (#1c232d): ground, bars and inspector, buttons and tile labels.
- **Hairline** (#262e39), **Strong Hairline** (#353f4c): dividers and control borders.
- **Text** (#e6edf3), **Muted** (#8b96a3), **Faint** (#808b99).

### Named Rules
**The Materials Own the Colour Rule.** No UI surface uses a saturated colour except amber for selection and blue for focus.

## Typography
**UI font:** the system stack throughout, tabular figures for temperatures, cell coordinates and the brush size.

### Hierarchy
- **Title** (600, 17px): the project name.
- **Body** (400, 14px, 1.45): controls, scenes, readout.
- **Pane heading** (600, 13px).
- **Tile label** (500, 12px) with its key in Muted at 11px.

## Layout
Top bar, then a grid of stage (fluid) and a 340px inspector. The canvas keeps 16:9 and grows to whichever of width or height runs out first. Under 1000px everything stacks and the palette goes to five columns; under 560px back to three.

## Elevation & Depth
Flat, tonal layering only. The selected tile adds a 1px amber ring outside its amber border.

## Shapes
6px radius on controls and tiles, 3px on key caps, 2px on the tank's border.

## Components
- **Material tile:** a live 24×10 sample of the material on top, the name and key below on Raised; selected: amber border and ring, a dark amber label ground.
- **Scene row:** plain text row; selected tinted amber with an amber hairline.
- **Status bar:** the cell readout left, then brush slider, thermal view and liquids switches.
- **Temperature key:** the thermal ramp with four labelled stops, first in the inspector while the thermal view is on.

## Do's and Don'ts
### Do:
- **Do** keep the tank the largest surface at 16:9.
- **Do** show each control's keyboard key.
- **Do** keep temperatures in tabular figures with °C.

### Don't:
- **Don't** give UI chrome saturated colour; the materials need the contrast.
- **Don't** wrap panes in cards or shadows.
