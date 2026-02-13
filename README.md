# DroneWall

Monte Carlo simulation for analyzing distributed autonomous defense networks against FPV drone attacks. Models acoustic detection, optical tracking, classification, and weapon engagement chains with environmental factors (wind, visibility, noise).

## Quick Start

```bash
bun install
bun run dev
```

Open [localhost:5173](http://localhost:5173).

## URL Parameters

| Parameter | Example | Description |
|-----------|---------|-------------|
| `theme`   | `?theme=amber` | Set the color theme |
| `debug`   | `?debug` | Show the debug panel |

Combine them: `?debug&theme=phosphor`

## Themes

| Theme | Description |
|-------|-------------|
| *default* | Dark green military |
| `contrast` | High-contrast dark green |
| `amber` | Warm amber/gold, desert ops |
| `phosphor` | Bright green CRT monochrome |
| `slate` | Cool steel-blue, desaturated |

Switch themes from the debug panel or by setting the `?theme=` URL parameter.

## What It Simulates

- **Layered defense lines** — drones must pass through sequential detection and engagement zones
- **Node attrition** — defense nodes can be destroyed, degrading capability over successive waves
- **Wind dynamics** — wind speed and direction affect drone approach speed and detection probability
- **Monte Carlo trials** — runs thousands of randomized trials to produce statistical distributions

## Tech Stack

- **Svelte 5** (runes API) + **Vite**
- Pure JS simulation engine (no UI dependencies)
- Hand-built SVG charts (no charting libraries)
- CSS custom properties for theming
- IBM Plex Mono

## Build

```bash
bun run build     # Production build to dist/
bun run preview   # Preview production build
```
