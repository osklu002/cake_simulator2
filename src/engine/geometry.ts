import type { Person, Table } from './types';

/** Shared layout constants used by BOTH the engine (arrival/serving) and the renderer. */
export const TABLE_W = 74;
export const TABLE_H = 96;
export const PERSON_SIZE = 30;
export const SLOT_GAP = 34;
export const MAX_QUEUE = 8;
export const ARRIVE_EPSILON = 6;

export interface Point {
  x: number;
  y: number;
}

/**
 * Fixed table positions (like the original's slots). Spaced so double-sided lanes
 * never overlap and the cake menu always fits inside the arena.
 */
export const TABLE_SLOTS: readonly Point[] = [
  { x: 60, y: 100 },
  { x: 255, y: 100 },
  { x: 450, y: 100 },
  { x: 645, y: 100 },
  { x: 840, y: 100 },
];

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** How many serving lanes a table has. */
export function laneCount(table: Table): number {
  return table.sides === 'double' ? 2 : 1;
}

/** Screen position of a given queue slot on a given lane. */
export function slotPosition(table: Table, laneIndex: number, slotIndex: number): Point {
  // Queues hang straight DOWN below the table so people approach from the
  // entrance without crossing any table, and joiners never pass through the line.
  const double = table.sides === 'double';
  let x: number;
  if (!double) {
    x = table.x + (TABLE_W - PERSON_SIZE) / 2;
  } else {
    x = laneIndex === 0 ? table.x + TABLE_W - PERSON_SIZE - 2 : table.x + 2;
  }
  const y = table.y + TABLE_H + 10 + slotIndex * SLOT_GAP;
  return { x, y };
}

/** Where a person waits/heads for, based on their current status. */
export function targetPosition(person: Person, table: Table | undefined, arena: Point): Point {
  if (person.status === 'served') {
    // Head back down and off the bottom, away from the table.
    return { x: person.x, y: arena.y + PERSON_SIZE + 40 };
  }
  if (table && person.targetLane != null) {
    const slot = table.lanes[person.targetLane].queue.indexOf(person.id);
    return slotPosition(table, person.targetLane, Math.max(0, slot));
  }
  // Seeking: mill about near the entrance (bottom-center), spread by id.
  const spread = ((person.id * 37) % 200) - 100;
  return { x: arena.x * 0.5 + spread, y: arena.y - PERSON_SIZE - 10 };
}

/** Deterministic spawn point along the bottom entrance. */
export function spawnPosition(id: number, arena: Point): Point {
  const spread = ((id * 71) % 240) - 120;
  return { x: arena.x * 0.5 + spread, y: arena.y - PERSON_SIZE };
}
