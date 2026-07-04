import { useMemo } from 'react';
import type { HistorySample } from '../sim/useSimulation';
import styles from './ThroughputChart.module.css';

const W = 320;
const H = 90;
const PAD = 4;

function buildPath(values: number[], max: number): string {
  if (values.length < 2) return '';
  const stepX = (W - PAD * 2) / (values.length - 1);
  return values
    .map((v, i) => {
      const x = PAD + i * stepX;
      const y = H - PAD - (v / max) * (H - PAD * 2);
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

export function ThroughputChart({ history }: { history: HistorySample[] }) {
  const { thrPath, quePath, max } = useMemo(() => {
    const thr = history.map((h) => h.throughput);
    const que = history.map((h) => h.queuing);
    const max = Math.max(1, ...thr, ...que);
    return {
      thrPath: buildPath(thr, max),
      quePath: buildPath(que, max),
      max,
    };
  }, [history]);

  return (
    <div className={styles.wrap}>
      <div className={styles.head}>
        <span>Over time</span>
        <span className={styles.legend}>
          <i className={styles.dotThr} /> throughput
          <i className={styles.dotQue} /> queuing
        </span>
      </div>
      <svg className={styles.svg} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
        <line x1={PAD} y1={H - PAD} x2={W - PAD} y2={H - PAD} className={styles.axis} />
        {history.length < 2 ? (
          <text x={W / 2} y={H / 2} className={styles.placeholder}>
            press play to collect data…
          </text>
        ) : (
          <>
            <path d={quePath} className={styles.que} />
            <path d={thrPath} className={styles.thr} />
          </>
        )}
      </svg>
      <div className={styles.scale}>peak {max.toFixed(0)}</div>
    </div>
  );
}
