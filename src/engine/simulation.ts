import { CAKE_TYPES, emptyServedByCake } from './cakes';
import {
  ARRIVE_EPSILON,
  MAX_QUEUE,
  PERSON_SIZE,
  TABLE_H,
  TABLE_W,
  distance,
  laneCount,
  spawnPosition,
  targetPosition,
} from './geometry';
import { Rng } from './rng';
import type {
  CakeId,
  Lane,
  Person,
  SimConfig,
  SimState,
  Stats,
  Table,
  TableSides,
} from './types';

// --- Tunable model constants -------------------------------------------------
// Table-choice scoring: lower score = more attractive. These weights are the
// single source of truth for queuing behaviour (the original repeated this logic
// in four places with drifting numbers).
const QUEUE_WEIGHT = 14; // cost per person already in the lane
const PREF_PENALTY = 45; // cost of a table lacking your preferred cake
const DIST_WEIGHT = 0.04; // cost per pixel of walking

const SWITCH_THRESHOLD = 22; // must be this much better elsewhere to defect
const SWITCH_INTERVAL = 8; // re-evaluate switching every N ticks (staggered by id)
const PATIENCE_TICKS = 12; // ticks queued before a person considers switching

const LEAVE_TICKS = 24; // how long a served person lingers before removal
const GIVE_UP_TICKS = 500; // seeking this long with nowhere to go -> leaves unserved
const SERVE_WINDOW = 600; // rolling window (ticks) used for throughput

// Precomputed weighting arrays for spawn preference (immutable).
const CAKE_WEIGHT_IDS: readonly CakeId[] = CAKE_TYPES.map((c) => c.id);
const CAKE_WEIGHTS: readonly number[] = CAKE_TYPES.map((c) => c.popularity);

export const DEFAULT_CONFIG: SimConfig = {
  seed: 1,
  spawnRatePerTick: 0.09,
  walkSpeed: 5,
  servingTicks: 22,
  maxPeople: 120,
  arenaWidth: 1000,
  arenaHeight: 560,
};

// --- Factories ---------------------------------------------------------------

export function emptyStats(): Stats {
  return {
    totalSpawned: 0,
    totalServed: 0,
    totalWaitTicks: 0,
    totalSwitches: 0,
    totalLeftUnserved: 0,
    servedByCake: emptyServedByCake(),
    serveLog: [],
  };
}

export function createInitialState(config: SimConfig): SimState {
  return {
    tick: 0,
    rngState: config.seed | 0,
    nextPersonId: 1,
    nextTableId: 1,
    tables: [],
    people: [],
    stats: emptyStats(),
  };
}

function makeLanes(sides: TableSides): Lane[] {
  const count = sides === 'double' ? 2 : 1;
  return Array.from({ length: count }, () => ({
    queue: [],
    serveProgress: 0,
    servingId: null,
  }));
}

export function createTable(id: number, x: number, y: number, cakes: CakeId[] = [], sides: TableSides = 'single'): Table {
  return { id, x, y, cakes: cakes.slice(0, 3), sides, lanes: makeLanes(sides) };
}

// --- Cloning (keeps step() pure) ---------------------------------------------

function cloneLane(l: Lane): Lane {
  return { queue: [...l.queue], serveProgress: l.serveProgress, servingId: l.servingId };
}
function cloneTable(t: Table): Table {
  return { ...t, cakes: [...t.cakes], lanes: t.lanes.map(cloneLane) };
}
function cloneStats(s: Stats): Stats {
  return { ...s, servedByCake: { ...s.servedByCake }, serveLog: [...s.serveLog] };
}

// --- Lane helpers ------------------------------------------------------------

function shortestLaneIndex(table: Table): number {
  let best = 0;
  for (let i = 1; i < table.lanes.length; i++) {
    if (table.lanes[i].queue.length < table.lanes[best].queue.length) best = i;
  }
  return best;
}

function removeFromLane(table: Table, personId: number): void {
  for (const lane of table.lanes) {
    const idx = lane.queue.indexOf(personId);
    if (idx !== -1) {
      lane.queue.splice(idx, 1);
      return;
    }
  }
}

interface Candidate {
  tableId: number;
  lane: number;
  score: number;
}

/** Best (lowest-score) table+lane a person could join, or null if none available. */
function bestTableFor(person: Person, tables: Table[]): Candidate | null {
  let best: Candidate | null = null;
  for (const t of tables) {
    if (t.cakes.length === 0) continue;
    const lane = shortestLaneIndex(t);
    const len = t.lanes[lane].queue.length;
    if (len >= MAX_QUEUE) continue;
    const hasPref = t.cakes.includes(person.preference);
    const d = distance(person, t);
    const score = len * QUEUE_WEIGHT + (hasPref ? 0 : PREF_PENALTY) + d * DIST_WEIGHT;
    if (best === null || score < best.score) best = { tableId: t.id, lane, score };
  }
  return best;
}

function attach(person: Person, table: Table, laneIndex: number): void {
  table.lanes[laneIndex].queue.push(person.id);
  person.targetTable = table.id;
  person.targetLane = laneIndex;
  person.status = 'walking';
  person.arrived = false;
  person.seekTicks = 0;
}

function detach(person: Person, table: Table | undefined): void {
  if (table) removeFromLane(table, person.id);
  person.targetTable = null;
  person.targetLane = null;
  person.arrived = false;
  person.status = 'walking';
}

// --- The one deterministic tick ---------------------------------------------

export function step(state: SimState, config: SimConfig): SimState {
  const rng = new Rng(state.rngState);
  const tick = state.tick + 1;
  const tables = state.tables.map(cloneTable);
  let people = state.people.map((p) => ({ ...p }));
  const stats = cloneStats(state.stats);

  const tableById = new Map<number, Table>(tables.map((t) => [t.id, t]));
  const peopleById = new Map<number, Person>(people.map((p) => [p.id, p]));
  const arena = { x: config.arenaWidth, y: config.arenaHeight };
  let nextPersonId = state.nextPersonId;
  const toRemove = new Set<number>();

  // Phase A: spawn (the only place, alongside preference, that consumes rng).
  if (people.length < config.maxPeople && rng.chance(config.spawnRatePerTick)) {
    const id = nextPersonId++;
    const spawn = spawnPosition(id, arena);
    const preference = rng.weighted(
      // weights come from cake popularity; pear stays rare -> the gag
      CAKE_WEIGHT_IDS,
      CAKE_WEIGHTS,
    );
    const person: Person = {
      id,
      preference,
      status: 'walking',
      x: spawn.x,
      y: spawn.y,
      targetTable: null,
      targetLane: null,
      arrived: false,
      waitTicks: 0,
      seekTicks: 0,
      switches: 0,
      spawnTick: tick,
      servedTick: null,
      leaveTicks: 0,
      gotCake: null,
    };
    people.push(person);
    peopleById.set(id, person);
    stats.totalSpawned++;
  }

  // Phase B: detach anyone whose table vanished or ran out of cake.
  for (const person of people) {
    if (person.status === 'served') continue;
    if (person.targetTable == null) continue;
    const table = tableById.get(person.targetTable);
    if (!table || table.cakes.length === 0) {
      detach(person, table);
    }
  }

  // Phase C: assign seeking people to their best available table.
  for (const person of people) {
    if (person.status === 'served' || person.targetTable != null) continue;
    const candidate = bestTableFor(person, tables);
    if (candidate) {
      attach(person, tableById.get(candidate.tableId)!, candidate.lane);
    } else {
      person.seekTicks++;
      if (person.seekTicks > GIVE_UP_TICKS) {
        toRemove.add(person.id);
        stats.totalLeftUnserved++;
      }
    }
  }

  // Phase D: voluntary switching to a meaningfully better table.
  for (const person of people) {
    if (person.status !== 'queuing' || person.targetTable == null) continue;
    if (person.waitTicks < PATIENCE_TICKS) continue;
    if ((tick + person.id) % SWITCH_INTERVAL !== 0) continue;
    const current = tableById.get(person.targetTable);
    if (!current || person.targetLane == null) continue;
    const posInLane = current.lanes[person.targetLane].queue.indexOf(person.id);
    if (posInLane <= 0) continue; // front-of-line never bails

    const hasPref = current.cakes.includes(person.preference);
    const currentScore =
      posInLane * QUEUE_WEIGHT + (hasPref ? 0 : PREF_PENALTY) + distance(person, current) * DIST_WEIGHT;

    let best: Candidate | null = null;
    for (const t of tables) {
      if (t.id === current.id || t.cakes.length === 0) continue;
      const lane = shortestLaneIndex(t);
      if (t.lanes[lane].queue.length >= MAX_QUEUE) continue;
      const pref = t.cakes.includes(person.preference);
      const score =
        t.lanes[lane].queue.length * QUEUE_WEIGHT +
        (pref ? 0 : PREF_PENALTY) +
        distance(person, t) * DIST_WEIGHT;
      if (best === null || score < best.score) best = { tableId: t.id, lane, score };
    }

    if (best && best.score + SWITCH_THRESHOLD < currentScore) {
      removeFromLane(current, person.id);
      attach(person, tableById.get(best.tableId)!, best.lane);
      person.switches++;
      stats.totalSwitches++;
    }
  }

  // Phase E: movement (with basic collision), arrival, waiting, leaving.
  const PR = PERSON_SIZE;
  const overlapsTable = (x: number, y: number): boolean =>
    tables.some((t) => x < t.x + TABLE_W && x + PR > t.x && y < t.y + TABLE_H && y + PR > t.y);

  for (const person of people) {
    if (toRemove.has(person.id)) continue;
    const table = person.targetTable != null ? tableById.get(person.targetTable) : undefined;
    const target = targetPosition(person, table, arena);
    const d = distance(person, target);
    const nx = d <= config.walkSpeed ? target.x : person.x + ((target.x - person.x) / d) * config.walkSpeed;
    const ny = d <= config.walkSpeed ? target.y : person.y + ((target.y - person.y) / d) * config.walkSpeed;

    // Walkers slide around tables (axis-separated so they glide along edges).
    // Disabled within the final approach so docking into a queue slot beside a
    // table always completes — otherwise a stuck front-of-lane person stalls it.
    if (person.status === 'walking' && d > 40) {
      if (!overlapsTable(nx, person.y)) person.x = nx;
      if (!overlapsTable(person.x, ny)) person.y = ny;
    } else {
      person.x = nx;
      person.y = ny;
    }

    if (person.status === 'served') {
      person.leaveTicks++;
      if (person.leaveTicks > LEAVE_TICKS) toRemove.add(person.id);
    } else if (person.status === 'walking' && person.targetTable != null && d <= ARRIVE_EPSILON) {
      person.arrived = true;
      person.status = 'queuing';
    } else if (person.status === 'queuing') {
      person.waitTicks++;
    }
  }

  // Phase E2: separate overlapping walkers (one soft pass; queuing/served people
  // act as fixed anchors so queues stay tidy).
  for (const person of people) {
    if (toRemove.has(person.id) || person.status !== 'walking') continue;
    for (const other of people) {
      if (other.id === person.id || toRemove.has(other.id)) continue;
      const dx = person.x - other.x;
      const dy = person.y - other.y;
      const dist2 = dx * dx + dy * dy;
      if (dist2 >= PR * PR) continue;
      let ux: number;
      let uy: number;
      let push: number;
      if (dist2 > 0) {
        const dist = Math.sqrt(dist2);
        ux = dx / dist;
        uy = dy / dist;
        push = PR - dist;
      } else {
        // Coincident: nudge deterministically by id parity.
        ux = person.id % 2 === 0 ? 1 : -1;
        uy = 0;
        push = PR;
      }
      const ox = person.x + ux * push;
      const oy = person.y + uy * push;
      if (!overlapsTable(ox, oy)) {
        person.x = ox;
        person.y = oy;
      }
    }
  }

  // Phase F: serving. Each lane serves its arrived front person over servingTicks.
  for (const table of tables) {
    const lanes = laneCount(table);
    for (let li = 0; li < lanes; li++) {
      const lane = table.lanes[li];
      if (lane.queue.length === 0) {
        lane.serveProgress = 0;
        lane.servingId = null;
        continue;
      }
      const frontId = lane.queue[0];
      if (lane.servingId !== frontId) {
        lane.servingId = frontId;
        lane.serveProgress = 0;
      }
      const front = peopleById.get(frontId);
      if (!front || !front.arrived) continue;

      lane.serveProgress++;
      if (lane.serveProgress >= config.servingTicks) {
        const eaten: CakeId = table.cakes.includes(front.preference)
          ? front.preference
          : table.cakes[0];
        front.status = 'served';
        front.servedTick = tick;
        front.gotCake = eaten;
        front.leaveTicks = 0;
        front.targetTable = null;
        front.targetLane = null;
        front.arrived = false;
        stats.totalServed++;
        stats.totalWaitTicks += front.waitTicks;
        stats.servedByCake[eaten]++;
        stats.serveLog.push(tick);
        lane.queue.shift();
        lane.serveProgress = 0;
        lane.servingId = null;
      }
    }
  }

  // Phase G: removals + rolling-window prune.
  if (toRemove.size > 0) people = people.filter((p) => !toRemove.has(p.id));
  stats.serveLog = stats.serveLog.filter((t) => tick - t < SERVE_WINDOW);

  return {
    tick,
    rngState: rng.state,
    nextPersonId,
    nextTableId: state.nextTableId,
    tables,
    people,
    stats,
  };
}
