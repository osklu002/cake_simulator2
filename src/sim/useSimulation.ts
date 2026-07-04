import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_CONFIG,
  TABLE_SLOTS,
  addTable as addTableFn,
  createInitialState,
  derive,
  removeTable as removeTableFn,
  setTableSides as setTableSidesFn,
  step,
  toggleCake as toggleCakeFn,
} from '../engine';
import type { CakeId, SimConfig, SimState, TableSides } from '../engine';

/** Logical ticks per second at 1× speed. Decoupled from framerate for fairness. */
const TICKS_PER_SECOND = 30;
const TICK_MS = 1000 / TICKS_PER_SECOND;
const MAX_STEPS_PER_FRAME = 240; // safety clamp after a long pause / tab switch
const HISTORY_LEN = 200;

export interface HistorySample {
  tick: number;
  throughput: number;
  queuing: number;
}

export interface SimController {
  state: SimState;
  config: SimConfig;
  metrics: ReturnType<typeof derive>;
  history: HistorySample[];
  running: boolean;
  speed: number;
  toggleRun: () => void;
  reset: () => void;
  stepOnce: () => void;
  setSpeed: (s: number) => void;
  patchConfig: (patch: Partial<SimConfig>) => void;
  addTable: () => void;
  removeTable: (id: number) => void;
  toggleCake: (id: number, cake: CakeId) => void;
  cycleSides: (id: number) => void;
  loadState: (state: SimState, config: SimConfig) => void;
}

export function useSimulation(initialConfig: SimConfig = DEFAULT_CONFIG): SimController {
  const [config, setConfig] = useState<SimConfig>(initialConfig);
  const [state, setState] = useState<SimState>(() => createInitialState(initialConfig));
  const [running, setRunning] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [history, setHistory] = useState<HistorySample[]>([]);

  // Refs mirror state for the animation loop so it never reads stale closures.
  const stateRef = useRef(state);
  const configRef = useRef(config);
  const runningRef = useRef(running);
  const speedRef = useRef(speed);
  stateRef.current = state;
  configRef.current = config;
  runningRef.current = running;
  speedRef.current = speed;

  // The single rAF loop, mounted once.
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let historyAcc = 0;

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = now - last;
      last = now;
      if (!runningRef.current) {
        acc = 0;
        return;
      }
      acc += dt;
      let steps = Math.floor(acc / TICK_MS) * speedRef.current;
      if (steps <= 0) return;
      acc = 0;
      if (steps > MAX_STEPS_PER_FRAME) steps = MAX_STEPS_PER_FRAME;

      let s = stateRef.current;
      for (let i = 0; i < steps; i++) s = step(s, configRef.current);
      stateRef.current = s;
      setState(s);

      historyAcc += steps;
      if (historyAcc >= TICKS_PER_SECOND / 2) {
        historyAcc = 0;
        const m = derive(s, configRef.current);
        setHistory((h) => {
          const next = [...h, { tick: s.tick, throughput: m.throughput, queuing: m.queuing }];
          return next.length > HISTORY_LEN ? next.slice(next.length - HISTORY_LEN) : next;
        });
      }
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  const metrics = useMemo(() => derive(state, config), [state, config]);

  const apply = useCallback((next: SimState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  const toggleRun = useCallback(() => setRunning((r) => !r), []);

  const reset = useCallback(() => {
    setRunning(false);
    const fresh = createInitialState(configRef.current);
    // Keep the current table layout; just clear people/stats/tick.
    fresh.tables = stateRef.current.tables.map((t) => ({
      ...t,
      lanes: t.lanes.map(() => ({ queue: [], serveProgress: 0, servingId: null })),
    }));
    fresh.nextTableId = stateRef.current.nextTableId;
    apply(fresh);
    setHistory([]);
  }, [apply]);

  const stepOnce = useCallback(() => {
    apply(step(stateRef.current, configRef.current));
  }, [apply]);

  const patchConfig = useCallback((patch: Partial<SimConfig>) => {
    setConfig((c) => {
      const next = { ...c, ...patch };
      configRef.current = next;
      // Reseeding restarts the run for reproducibility.
      if (patch.seed !== undefined && patch.seed !== c.seed) {
        setRunning(false);
        const fresh = createInitialState(next);
        fresh.tables = stateRef.current.tables.map((t) => ({
          ...t,
          lanes: t.lanes.map(() => ({ queue: [], serveProgress: 0, servingId: null })),
        }));
        fresh.nextTableId = stateRef.current.nextTableId;
        stateRef.current = fresh;
        setState(fresh);
        setHistory([]);
      }
      return next;
    });
  }, []);

  // Place each new table in the next free fixed slot.
  const addTable = useCallback(() => {
    const used = new Set(stateRef.current.tables.map((t) => `${t.x},${t.y}`));
    const slot = TABLE_SLOTS.find((s) => !used.has(`${s.x},${s.y}`));
    if (!slot) return;
    apply(addTableFn(stateRef.current, slot.x, slot.y));
  }, [apply]);
  const removeTable = useCallback((id: number) => apply(removeTableFn(stateRef.current, id)), [apply]);
  const toggleCake = useCallback((id: number, cake: CakeId) => apply(toggleCakeFn(stateRef.current, id, cake)), [apply]);
  const cycleSides = useCallback(
    (id: number) => {
      const table = stateRef.current.tables.find((t) => t.id === id);
      if (!table) return;
      const next: TableSides = table.sides === 'single' ? 'double' : 'single';
      apply(setTableSidesFn(stateRef.current, id, next));
    },
    [apply],
  );

  const loadState = useCallback((next: SimState, nextConfig: SimConfig) => {
    setRunning(false);
    setConfig(nextConfig);
    configRef.current = nextConfig;
    apply(next);
    setHistory([]);
  }, [apply]);

  return {
    state,
    config,
    metrics,
    history,
    running,
    speed,
    toggleRun,
    reset,
    stepOnce,
    setSpeed,
    patchConfig,
    addTable,
    removeTable,
    toggleCake,
    cycleSides,
    loadState,
  };
}
