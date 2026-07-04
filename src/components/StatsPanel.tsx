import { CAKE_TYPES } from '../engine';
import type { SimController } from '../sim/useSimulation';
import { ThroughputChart } from './ThroughputChart';
import styles from './StatsPanel.module.css';

const TPS = 30;

function Stat({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <div className={styles.stat}>
      <div className={styles.value} style={accent ? { color: accent } : undefined}>
        {value}
      </div>
      <div className={styles.label}>{label}</div>
    </div>
  );
}

export function StatsPanel({ sim }: { sim: SimController }) {
  const { state, metrics, history } = sim;
  const { stats } = state;

  const maxCake = Math.max(1, ...CAKE_TYPES.map((c) => stats.servedByCake[c.id]));

  return (
    <div className={`panel ${styles.panel}`}>
      <div className={styles.scoreRow}>
        <div>
          <div className={styles.scoreLabel}>Strategy score</div>
          <div className={styles.score}>{metrics.score}</div>
        </div>
        <div className={styles.tickCount}>tick {state.tick.toLocaleString()}</div>
      </div>

      <div className={styles.grid}>
        <Stat label="Served /min" value={metrics.throughput.toFixed(0)} accent="var(--c-good)" />
        <Stat label="Avg wait" value={`${(metrics.avgWaitTicks / TPS).toFixed(1)}s`} accent="var(--c-warn)" />
        <Stat label="Served" value={`${stats.totalServed}`} />
        <Stat
          label="Serve rate"
          value={`${(metrics.serveRate * 100).toFixed(0)}%`}
          accent={metrics.serveRate > 0.8 ? 'var(--c-good)' : 'var(--c-bad)'}
        />
        <Stat label="Queuing" value={`${metrics.queuing}`} accent="var(--c-info)" />
        <Stat label="Longest Q" value={`${metrics.longestQueue}`} />
        <Stat label="Utilization" value={`${(metrics.utilization * 100).toFixed(0)}%`} />
        <Stat label="Switches" value={`${stats.totalSwitches}`} accent="var(--c-accent)" />
        <Stat label="Gave up" value={`${stats.totalLeftUnserved}`} accent="var(--c-bad)" />
      </div>

      <ThroughputChart history={history} />

      <div className={styles.cakes}>
        <div className={styles.cakesHead}>Cakes served</div>
        {CAKE_TYPES.map((c) => {
          const n = stats.servedByCake[c.id];
          return (
            <div key={c.id} className={styles.cakeRow}>
              <span className={styles.cakeEmoji}>{c.emoji}</span>
              <div className={styles.bar}>
                <div
                  className={styles.barFill}
                  style={{ width: `${(n / maxCake) * 100}%`, background: c.color }}
                />
              </div>
              <span className={styles.cakeNum}>{n}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
