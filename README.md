# 🍰 Cake Queuing Simulator v2

A React + TypeScript simulation of people queuing for cake — a ground-up rewrite of the
original `cake_simulator`, built around one central idea the first version lacked:
**determinism**. Same seed + same layout ⇒ the exact same run, every time, so you can
actually *optimise* a strategy instead of fighting randomness.

## What it does

People arrive at the bottom, pick a table based on their cake preference, the queue length,
and the walking distance, then wait to be served and leave happy. You lay out the room:
place tables, stock each with up to three cakes, drag them around, and toggle tables between
**single-** and **double-sided** serving. A live score, throughput chart and per-cake
breakdown tell you how good your layout is.

The "nobody likes pear" gag survives — but now it's data-driven: pear simply has a very low
popularity weight, so almost no one prefers it and pear-only tables get avoided naturally
(no hardcoded special cases like v1 had).

## Run it

```bash
npm install
npm run dev        # start the dev server
npm test           # run the engine + smoke tests
npm run build      # typecheck + production build
```

## Why it's better than v1

| | v1 | v2 |
|---|---|---|
| Determinism | `Math.random` + `Date.now` everywhere — unrepeatable | Seeded PRNG + tick counter; runs are reproducible & shareable |
| Architecture | One 690-line `App.js`; sim fused to React state | Pure, framework-agnostic engine; React only renders |
| Queue logic | Copy-pasted ~4× with drifting numbers | One scoring function, single source of truth |
| Types / tests | None | TypeScript strict + Vitest (determinism, serving, gag, mutations) |
| Tooling | Deprecated `react-scripts` | Vite 6 |
| Tables | Fixed slots, max 5 | Fixed slots + single/double-sided serving |
| Insight | 4 static counters | Score, live chart, utilization, per-cake stats |
| Sharing | — | localStorage + shareable URL + presets |

## Architecture

```
src/
  engine/          # pure TypeScript, zero React, fully unit-tested
    rng.ts         # seeded PRNG (mulberry32)
    types.ts       # SimState, SimConfig, Table, Person, ...
    cakes.ts       # cake definitions + popularity weights (the pear gag)
    geometry.ts    # shared layout math (used by engine AND renderer)
    simulation.ts  # step(state, config) -> state — one deterministic tick
    mutations.ts   # pure layout edits (add/remove/stock/move/toggle tables)
    scoring.ts     # derived read-only metrics
  sim/
    useSimulation.ts  # hook: drives the engine via rAF, speed multiplier
    persistence.ts    # localStorage + URL encode/decode
    presets.ts        # starter scenarios
  components/         # Arena, TableView, PersonView, CakePicker,
                      # Controls, StatsPanel, ThroughputChart
  styles/tokens.css  # design tokens (CSS custom properties)
```

The engine never touches the DOM, React, wall-clock time, or `Math.random`. That's what
makes it testable and reproducible — and keeps the simulation loosely coupled from the view.

## Controls

- **➕ Add table** to place a table in the next fixed slot; **click a cake slot** to stock it (menu closes on pick).
- **⇄ / →** toggles a table between double- and single-sided serving.
- **Play / Step / Reset**, a **speed** multiplier, and a **seed** field.
- **Sliders** for arrival rate, walk speed and serving time.
- **Save** (localStorage), **Share** (URL), and **presets**.
