import { describe, expect, it } from 'vitest';
import { PERSON_SIZE, TABLE_H, TABLE_W } from './geometry';
import { addTable, removeTable, setTableCakes, setTableSides } from './mutations';
import { derive } from './scoring';
import { DEFAULT_CONFIG, createInitialState, step } from './simulation';
import type { SimConfig, SimState } from './types';

function run(state: SimState, config: SimConfig, ticks: number): SimState {
  let s = state;
  for (let i = 0; i < ticks; i++) s = step(s, config);
  return s;
}

function tableWithCake(seed = 1) {
  const config = { ...DEFAULT_CONFIG, seed };
  let state = createInitialState(config);
  state = addTable(state, 450, 220);
  state = setTableCakes(state, 1, ['chocolate', 'strawberry']);
  return { state, config };
}

describe('determinism', () => {
  it('produces byte-identical runs from the same seed', () => {
    const { state, config } = tableWithCake(42);
    const a = run(state, config, 400);
    const { state: state2 } = tableWithCake(42);
    const b = run(state2, config, 400);
    expect(JSON.stringify(a)).toEqual(JSON.stringify(b));
  });

  it('diverges with a different seed', () => {
    const a = run(tableWithCake(1).state, { ...DEFAULT_CONFIG, seed: 1 }, 400);
    const b = run(tableWithCake(2).state, { ...DEFAULT_CONFIG, seed: 2 }, 400);
    expect(JSON.stringify(a)).not.toEqual(JSON.stringify(b));
  });

  it('never calls Math.random / Date.now (frozen globals still run)', () => {
    const realRandom = Math.random;
    const realNow = Date.now;
    Math.random = () => {
      throw new Error('Math.random used in engine');
    };
    Date.now = () => {
      throw new Error('Date.now used in engine');
    };
    try {
      const { state, config } = tableWithCake(7);
      expect(() => run(state, config, 300)).not.toThrow();
    } finally {
      Math.random = realRandom;
      Date.now = realNow;
    }
  });
});

describe('serving', () => {
  it('serves people when a cake is available', () => {
    const { state, config } = tableWithCake(3);
    const after = run(state, config, 800);
    expect(after.stats.totalServed).toBeGreaterThan(0);
  });

  it('never serves at a table with no cake', () => {
    const config = { ...DEFAULT_CONFIG, seed: 5 };
    let state = createInitialState(config);
    state = addTable(state, 450, 220); // no cakes set
    const after = run(state, config, 600);
    expect(after.stats.totalServed).toBe(0);
  });

  it('double-sided tables serve at least as many as single-sided under load', () => {
    const config = { ...DEFAULT_CONFIG, seed: 11, spawnRatePerTick: 0.4 };

    let single = createInitialState(config);
    single = addTable(single, 450, 220);
    single = setTableCakes(single, 1, ['chocolate', 'strawberry', 'budapest']);
    single = run(single, config, 1500);

    let double = createInitialState(config);
    double = addTable(double, 450, 220);
    double = setTableCakes(double, 1, ['chocolate', 'strawberry', 'budapest']);
    double = setTableSides(double, 1, 'double');
    double = run(double, config, 1500);

    expect(double.stats.totalServed).toBeGreaterThan(single.stats.totalServed);
  });
});

describe('preference gag', () => {
  it('pear is rarely anyone’s preference', () => {
    // No tables: seekers churn via give-up, so thousands spawn over time while the
    // live population (and O(n²) separation cost) stays bounded.
    const config = { ...DEFAULT_CONFIG, seed: 99, spawnRatePerTick: 1, maxPeople: 200 };
    let state = createInitialState(config);
    state = run(state, config, 3000);
    const total = state.stats.totalSpawned;
    const pear = state.people.filter((p) => p.preference === 'pear').length;
    expect(total).toBeGreaterThan(500);
    // popularity 3 out of 100 total -> well under 10%
    expect(pear / total).toBeLessThan(0.1);
  });
});

describe('mutations', () => {
  it('removeTable detaches queuing people', () => {
    const { state, config } = tableWithCake(4);
    const populated = run(state, config, 300);
    expect(populated.people.some((p) => p.targetTable === 1)).toBe(true);
    const removed = removeTable(populated, 1);
    expect(removed.tables).toHaveLength(0);
    expect(removed.people.every((p) => p.targetTable === null)).toBe(true);
  });

  it('toggling sides preserves everyone in the queues', () => {
    const { state, config } = tableWithCake(6);
    const populated = run(state, config, 400);
    const before = populated.tables[0].lanes.flatMap((l) => l.queue).sort();
    const toggled = setTableSides(populated, 1, 'double');
    const after = toggled.tables[0].lanes.flatMap((l) => l.queue).sort();
    expect(toggled.tables[0].lanes).toHaveLength(2);
    expect(after).toEqual(before);
  });
});

describe('collision', () => {
  it('keeps people from ending a tick deeply inside a table', () => {
    const config = { ...DEFAULT_CONFIG, seed: 21, spawnRatePerTick: 0.4 };
    let state = createInitialState(config);
    state = addTable(state, 255, 100);
    state = addTable(state, 645, 100);
    state = setTableCakes(state, 1, ['chocolate', 'strawberry']);
    state = setTableCakes(state, 2, ['budapest', 'princess']);

    // Shrink each table box by a small margin: shallow, transient docking contact
    // is fine, but no one should be sitting well inside a table.
    const m = 4;
    let worstPenetration = 0;
    for (let i = 0; i < 1200; i++) {
      state = step(state, config);
      for (const p of state.people) {
        const cx = p.x + PERSON_SIZE / 2;
        const cy = p.y + PERSON_SIZE / 2;
        for (const t of state.tables) {
          const inside =
            cx > t.x + m && cx < t.x + TABLE_W - m && cy > t.y + m && cy < t.y + TABLE_H - m;
          if (inside) {
            const pen = Math.min(cx - t.x, t.x + TABLE_W - cx, cy - t.y, t.y + TABLE_H - cy);
            worstPenetration = Math.max(worstPenetration, pen);
          }
        }
      }
    }
    // Nobody parked in the middle of a table.
    expect(worstPenetration).toBeLessThan(TABLE_W / 3);
  });

  it('does not stall queues (people still get served with tables present)', () => {
    const config = { ...DEFAULT_CONFIG, seed: 21, spawnRatePerTick: 0.4 };
    let state = createInitialState(config);
    state = addTable(state, 255, 100);
    state = setTableCakes(state, 1, ['chocolate', 'strawberry']);
    state = run(state, config, 1200);
    expect(state.stats.totalServed).toBeGreaterThan(5);
  });
});

describe('scoring', () => {
  it('derives sane metrics', () => {
    const { state, config } = tableWithCake(8);
    const after = run(state, config, 1000);
    const m = derive(after, config);
    expect(m.serveRate).toBeGreaterThanOrEqual(0);
    expect(m.serveRate).toBeLessThanOrEqual(1);
    expect(m.score).toBeGreaterThanOrEqual(0);
    expect(m.throughput).toBeGreaterThan(0);
  });
});
