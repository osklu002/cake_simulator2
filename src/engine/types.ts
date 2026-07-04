export type CakeId =
  | 'chocolate'
  | 'strawberry'
  | 'budapest'
  | 'princess'
  | 'pear';

export interface CakeType {
  id: CakeId;
  name: string;
  emoji: string;
  color: string;
  /**
   * Relative preference weight. Higher = more people crave it. Pear is the running
   * gag: a very low weight means almost nobody prefers it, so a pear-only table gets
   * avoided naturally — no hardcoded special-casing like the original had.
   */
  popularity: number;
}

export type TableSides = 'single' | 'double';

/** One serving side of a table. A double-sided table has two of these. */
export interface Lane {
  /** Person ids waiting, front (being served) first. */
  queue: number[];
  /** Ticks the current front person has been served for. */
  serveProgress: number;
  /** Id the serve timer is currently tracking (resets progress when the front changes). */
  servingId: number | null;
}

export interface Table {
  id: number;
  x: number;
  y: number;
  cakes: CakeId[];
  sides: TableSides;
  lanes: Lane[];
}

export type PersonStatus = 'walking' | 'queuing' | 'served';

export interface Person {
  id: number;
  preference: CakeId;
  status: PersonStatus;
  /** Current logical position (rendering smooths between ticks). */
  x: number;
  y: number;
  targetTable: number | null;
  /** Index into the target table's `lanes`. */
  targetLane: number | null;
  arrived: boolean;
  waitTicks: number;
  seekTicks: number;
  switches: number;
  spawnTick: number;
  servedTick: number | null;
  leaveTicks: number;
  /** Cake actually received (for consumption stats). */
  gotCake: CakeId | null;
}

export interface Stats {
  totalSpawned: number;
  totalServed: number;
  totalWaitTicks: number;
  totalSwitches: number;
  totalLeftUnserved: number;
  servedByCake: Record<CakeId, number>;
  /** Ticks at which serves happened, pruned to a rolling window (for throughput). */
  serveLog: number[];
}

export interface SimConfig {
  seed: number;
  /** Probability a new person spawns on a given tick. */
  spawnRatePerTick: number;
  /** Logical pixels a person moves per tick. */
  walkSpeed: number;
  /** Ticks required to serve one person. */
  servingTicks: number;
  maxPeople: number;
  arenaWidth: number;
  arenaHeight: number;
}

export interface SimState {
  tick: number;
  rngState: number;
  nextPersonId: number;
  nextTableId: number;
  tables: Table[];
  people: Person[];
  stats: Stats;
}
