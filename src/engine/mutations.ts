import { createTable } from './simulation';
import type { CakeId, Lane, Person, SimState, TableSides } from './types';

/**
 * Player-driven edits to the layout. These are pure (return a new state) and run
 * outside the tick. They keep `people` consistent with the tables so the next
 * tick starts from a valid state — the normal assignment logic re-homes anyone
 * displaced, so we don't reimplement the reassignment mess the original had.
 */

const MAX_CAKES = 3;

function detachFromTable(people: Person[], tableId: number): Person[] {
  return people.map((p) =>
    p.targetTable === tableId
      ? { ...p, targetTable: null, targetLane: null, arrived: false, status: 'walking' as const }
      : p,
  );
}

export function addTable(state: SimState, x: number, y: number): SimState {
  const table = createTable(state.nextTableId, x, y);
  return { ...state, tables: [...state.tables, table], nextTableId: state.nextTableId + 1 };
}

export function removeTable(state: SimState, id: number): SimState {
  return {
    ...state,
    tables: state.tables.filter((t) => t.id !== id),
    people: detachFromTable(state.people, id),
  };
}

export function moveTable(state: SimState, id: number, x: number, y: number): SimState {
  return {
    ...state,
    tables: state.tables.map((t) => (t.id === id ? { ...t, x, y } : t)),
  };
}

export function setTableCakes(state: SimState, id: number, cakes: CakeId[]): SimState {
  return {
    ...state,
    tables: state.tables.map((t) =>
      t.id === id ? { ...t, cakes: cakes.slice(0, MAX_CAKES) } : t,
    ),
  };
}

export function toggleCake(state: SimState, id: number, cake: CakeId): SimState {
  const table = state.tables.find((t) => t.id === id);
  if (!table) return state;
  const has = table.cakes.includes(cake);
  const cakes = has ? table.cakes.filter((c) => c !== cake) : [...table.cakes, cake];
  return setTableCakes(state, id, cakes);
}

export function setTableSides(state: SimState, id: number, sides: TableSides): SimState {
  const table = state.tables.find((t) => t.id === id);
  if (!table || table.sides === sides) return state;

  // Rebuild lanes, redistributing existing queue members round-robin, and remap
  // each affected person's lane index.
  const ids = table.lanes.flatMap((l) => l.queue);
  const count = sides === 'double' ? 2 : 1;
  const lanes: Lane[] = Array.from({ length: count }, () => ({
    queue: [],
    serveProgress: 0,
    servingId: null,
  }));
  const laneOf = new Map<number, number>();
  ids.forEach((pid, i) => {
    const li = i % count;
    lanes[li].queue.push(pid);
    laneOf.set(pid, li);
  });

  return {
    ...state,
    tables: state.tables.map((t) => (t.id === id ? { ...t, sides, lanes } : t)),
    people: state.people.map((p) =>
      laneOf.has(p.id)
        ? { ...p, targetLane: laneOf.get(p.id) ?? null, arrived: false, status: 'walking' as const }
        : p,
    ),
  };
}
