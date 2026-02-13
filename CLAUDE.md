# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

DroneWall is a Monte Carlo simulation for analyzing distributed autonomous defense networks against FPV drone attacks. It models acoustic detection, optical tracking, classification, and weapon engagement chains with environmental factors (wind, visibility, noise).

## Build Commands

```bash
bun run dev       # Start dev server at localhost:5173
bun run build     # Production build to dist/
bun run preview   # Preview production build
```

## Source Structure

```
src/
  main.js                          # Vite entry point
  app.css                          # Global theme (CSS vars, font, reset)
  themes.css                       # Theme overrides (contrast, amber, phosphor, slate)
  App.svelte                       # Root component (state, layout, sim runner)
  lib/
    simulation.js                  # Pure JS simulation engine (no UI deps)
  components/
    ParamSlider.svelte             # Range input with label/value/unit
    StatBox.svelte                 # Metric display card
    WindIndicator.svelte           # SVG compass showing wind effects
    Histogram.svelte               # SVG bar chart (kill rate distribution)
    WaveDegradationChart.svelte    # SVG dual-line chart (kill rate + node health)
    BattlefieldView.svelte         # Main SVG tactical visualization
    ParamPanel.svelte              # 5-tab parameter controls
    ResultsDashboard.svelte        # Grid of 8 StatBox metrics
    EngagementAnalysis.svelte      # Narrative text analysis
    PerLineBreakdown.svelte        # Per-defense-line stats
reference/                         # Original React prototypes (preserved)
  drone_defense_sim.jsx            # V1 simulator
  drone_defense_sim_v2.jsx         # V2 simulator (ported to Svelte)
  DADDS-SPEC-001_Rev0.1.docx      # Formal specification document
history/
  chat.txt                         # Design conversation log
```

## Architecture

- **Framework**: Svelte 5 + Vite (plain SPA, no SvelteKit)
- **State**: Svelte 5 runes (`$state`, `$derived`, `$props`, `$bindable`) — all state local to App.svelte
- **Styling**: Scoped `<style>` blocks + CSS custom properties in `app.css` — no Tailwind or CSS-in-JS
- **Themes**: `themes.css` overrides CSS custom properties via `:root[data-theme="..."]`. Available themes: `default`, `contrast`, `amber`, `phosphor`, `slate`. Set via `?theme=` URL param or the debug panel switcher (`?debug`). Each theme only overrides tokens that differ from the default `:root`.
- **Simulation engine**: Pure JS module (`src/lib/simulation.js`) — `runSimulation(params)` runs N Monte Carlo trials, returns statistical aggregates. Zero UI dependencies, testable independently.
- **Charts**: Hand-built SVG (no charting libraries)

## Key Dependencies

- Svelte 5 (runes API)
- Vite 7
- @sveltejs/vite-plugin-svelte
- IBM Plex Mono (Google Fonts, loaded via `index.html`)

## Design Principles

- **Cost-asymmetric defense**: cheap distributed nodes ($2-3k) vs expensive drones ($300-1k)
- **Layered sensing**: acoustic array → parabolic dish → optical/IR → weapon
- **Graceful degradation**: functional even with 25-50% node casualties
- **Passive/low signature**: emissions discipline, suppressed weapons
- **No single point of failure**: distributed intelligence, commodity parts

## Planned Features

- **Story Mode** (`.claude/plans/story-mode.md`): A "making-of" presentation mode activated via `?story` URL param. Full-page overlay that plays back the project's git history commit-by-commit alongside Claude Code conversation transcripts as chat bubbles. Includes a timeline scrubber, commit info cards, and autoplay with speed control. Data is extracted at build time from git log and `.jsonl` session transcripts into a single `src/lib/timeline-data.json`. Not yet implemented.
