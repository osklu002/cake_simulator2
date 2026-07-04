import type { SimController } from '../sim/useSimulation';
import styles from './Controls.module.css';

const SPEEDS = [1, 2, 4, 8];
const TPS = 30;

function Slider({
  label,
  value,
  min,
  max,
  step,
  format,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
  onChange: (v: number) => void;
}) {
  return (
    <label className={styles.slider}>
      <span className={styles.sliderLabel}>
        {label}
        <b>{format(value)}</b>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  );
}

export function Controls({ sim }: { sim: SimController }) {
  const { config, running, speed } = sim;

  return (
    <div className={`panel ${styles.controls}`}>
      <div className={styles.row}>
        <button className="btn" onClick={sim.addTable} title="Add a cake table">
          ➕ Add table
        </button>
        <button className="btn btn-primary" onClick={sim.toggleRun}>
          {running ? '⏸ Pause' : '▶ Play'}
        </button>
        <button className="btn" onClick={sim.stepOnce} disabled={running} title="Advance one tick">
          ⏭ Step
        </button>
        <button className="btn" onClick={sim.reset} title="Clear people & stats, keep layout">
          ↻ Reset
        </button>

        <div className={styles.speeds}>
          {SPEEDS.map((s) => (
            <button
              key={s}
              className={styles.speed}
              data-on={speed === s || undefined}
              onClick={() => sim.setSpeed(s)}
            >
              {s}×
            </button>
          ))}
        </div>

        <label className={styles.seed}>
          seed
          <input
            type="number"
            value={config.seed}
            onChange={(e) => sim.patchConfig({ seed: Number(e.target.value) | 0 })}
          />
        </label>
      </div>

      <div className={styles.row}>
        <Slider
          label="Arrival rate"
          value={config.spawnRatePerTick}
          min={0.01}
          max={0.6}
          step={0.01}
          format={(v) => `${(v * TPS).toFixed(1)}/s`}
          onChange={(v) => sim.patchConfig({ spawnRatePerTick: v })}
        />
        <Slider
          label="Walk speed"
          value={config.walkSpeed}
          min={1}
          max={12}
          step={1}
          format={(v) => `${v}`}
          onChange={(v) => sim.patchConfig({ walkSpeed: v })}
        />
        <Slider
          label="Serve time"
          value={config.servingTicks}
          min={4}
          max={60}
          step={1}
          format={(v) => `${(v / TPS).toFixed(1)}s`}
          onChange={(v) => sim.patchConfig({ servingTicks: v })}
        />
      </div>
    </div>
  );
}
