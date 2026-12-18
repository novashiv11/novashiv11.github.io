# Linework: design plan

Shiv's professional app, at `/pro/`. One original world, planned before any code.

## The world
**Linework** is a city that is still being drawn. Everything is ink on paper: black silhouettes against a pale,
foggy sky, with grey layers of scaffolding, cranes, chimneys and kites fading into the distance. Nothing is finished;
the city is built as you walk through it, which is the point: it's a portfolio of work in progress.

**The walker: the Surveyor.** A small figure in a wide, flat-brimmed hat with a pale band, a long coat, and a rolled
drawing tube slung across the back so it sticks up over one shoulder. No face, no glowing eyes: you read the character
by the hat and the tube. The walk cycle is two legs and a coat hem that swings.

## Levels (left to right, one per section)
| # | Level | Section | What you see | Puzzle to open the gate |
|---|---|---|---|---|
| 1 | The Yard | CV | Sign posts for each role, a stack of labelled crates (skills), a schoolhouse sign (education) | **Pull the lever** by the gate: a drawbridge drops |
| 2 | The Works | Projects | One machine-building per app: a chimney, a dial, a gear. Each has a sign with what it is, its stack and a link | **Push the crate** onto the pressure plate: the gate lifts |
| 3 | The Kites | Ideas | Kites on strings, one per phase of the public plan; their tails hold the ideas | **Find the switch** hidden in the dark under the last kite's anchor |
| 4 | The Lighthouse | Mind | Standing stones, one per principle, leading to a lighthouse | **Light the lamp**: the only colour in the whole app (one warm accent) |

Signs: walk up to one and its full text appears in a panel above the world (a live region, so screen readers read it).

## Monochrome rules
- Palette: `#0b0b0b` ink, `#f2f1ee` paper, greys `#2a2a2a #555 #8a8a8a #bdbdbd #dcdbd7`.
- One accent, used once: the lighthouse lamp (`#ffb347`), only after you light it.
- Depth = value: the farther the layer, the lighter the grey. 3 parallax layers + fog + foreground.
- Subtle film grain (prerendered noise tiles, swapped every few frames) and a CSS vignette.

## Reading mode (always one tap away)
- A **Reading mode** button is always in the top bar. It shows everything as a clean document: CV, Projects, Ideas, Mind,
  with real headings, lists and links. Works with screen readers and keyboard only.
- `prefers-reduced-motion` opens in reading mode. `?read` forces it. The choice is remembered on the device.

## Controls
- PC: ←/→ or A/D walk, Space/↑/W jump, E/Enter/↓ use (lever, switch, lamp). R = reading mode.
- Phone: on-screen ◀ ▶ ⤒ ✋ buttons; or drag on the world to walk, swipe up to jump, tap to use.
- Sound is off by default (tiny generated blips, no files). Toggle in the bar.

## Tech
- Plain HTML/CSS/JS, zero dependencies, no CDN, system fonts only.
- Canvas 2D: device pixel ratio capped at 2, culling by view, background layers drawn once to offscreen canvases.
- Strict CSP + no-referrer. Data: `cv.json`, `projects.json`, `mind.json` here; ideas read live from `/manager/plan.json`
  (public file). Text goes in with `textContent`, never `innerHTML`.
- PWA: own `sw.js`, caches named `pro-*`, deletes only `pro-*` caches.

## Content rules
- CV is a **sample** until Shiv adds his own (`cv.json` has `"sample": true`, and the app shows a badge). No invented
  employers, dates or degrees. Skills listed are only the ones visible in his public repos.
- Nothing private: no family, health, money, email or phone. Contact = GitHub link only.
