import { laneCount } from './geometry';
import type { SimConfig, SimState } from './types';

/**
 * Read-only metrics derived from a SimState. Kept separate from the tick so the
 * UI can compute whatever it wants without touching simulation logic.
 */
export interface DerivedMetrics {
  /** People served per simulated minute (from the rolling window). */
  throughput: number;
  /** Mean wait of everyone served so far, in ticks. */
  avgWaitTicks: number;
  /** Fraction of spawned people who have been served (0..1). */
  serveRate: number;
  /** People currently queuing (arrived or walking to a table). */
  queuing: number;
  /** Longest single lane across all tables. */
  longestQueue: number;
  /** Fraction of lanes actively serving someone right now (0..1). */
  utilization: number;
  /** Composite strategy score — higher is a better layout. */
  score: number;
}

const WINDOW = 600; // ticks, matches simulation SERVE_WINDOW
const TICKS_PER_SECOND = 30; // presentation constant (see useSimulation)

export function derive(state: SimState, _config: SimConfig): DerivedMetrics {
  const { stats } = state;

  // serves in the window, projected to a per-minute rate
  const throughput = (stats.serveLog.length / WINDOW) * TICKS_PER_SECOND * 60;
  const avgWaitTicks = stats.totalServed > 0 ? stats.totalWaitTicks / stats.totalServed : 0;
  const serveRate =
    stats.totalSpawned > 0 ? stats.totalServed / stats.totalSpawned : 0;

  const queuing = state.people.filter((p) => p.targetTable != null && p.status !== 'served').length;

  let longestQueue = 0;
  let activeLanes = 0;
  let totalLanes = 0;
  for (const table of state.tables) {
    const lanes = laneCount(table);
    for (let i = 0; i < lanes; i++) {
      totalLanes++;
      const len = table.lanes[i].queue.length;
      if (len > longestQueue) longestQueue = len;
      if (table.lanes[i].servingId != null) activeLanes++;
    }
  }
  const utilization = totalLanes > 0 ? activeLanes / totalLanes : 0;

  // Reward throughput and served-share, penalise long average waits. Scaled to a
  // friendly ~0..1000 range so players can chase a high score.
  const score = Math.round(throughput * 6 * serveRate * (1 - Math.min(avgWaitTicks / 300, 0.9)));

  return {
    throughput,
    avgWaitTicks,
    serveRate,
    queuing,
    longestQueue,
    utilization,
    score,
  };
}
