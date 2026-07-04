import { useEffect, useRef, useState } from 'react';
import { useSimulation } from './sim/useSimulation';
import { Arena } from './components/Arena';
import { Controls } from './components/Controls';
import { StatsPanel } from './components/StatsPanel';
import {
  fromLayout,
  initialLayout,
  saveLocal,
  shareUrl,
  toLayout,
} from './sim/persistence';
import { PRESETS } from './sim/presets';
import styles from './App.module.css';

export default function App() {
  const sim = useSimulation();
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  const bootstrapped = useRef(false);

  // Load a shared/stored layout once on mount.
  useEffect(() => {
    if (bootstrapped.current) return;
    bootstrapped.current = true;
    const layout = initialLayout();
    if (layout) {
      const { state, config } = fromLayout(layout);
      sim.loadState(state, config);
    }
  }, [sim]);

  const flash = (msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2200);
  };

  const onSave = () => {
    saveLocal(toLayout(sim.state, sim.config));
    flash('Layout saved to this browser');
  };

  const onShare = async () => {
    const url = shareUrl(toLayout(sim.state, sim.config));
    try {
      await navigator.clipboard.writeText(url);
      flash('Share link copied to clipboard');
    } catch {
      flash('Copy failed — check console');
      console.log('Share URL:', url);
    }
  };

  const onPreset = (index: number) => {
    if (index < 0) return;
    const { state, config } = fromLayout(PRESETS[index]);
    sim.loadState(state, config);
    flash(`Loaded “${PRESETS[index].name}”`);
  };

  return (
    <div className={styles.app}>
      <header className={styles.header}>
        <h1 className={styles.title}>🍰 Cake Queuing Simulator</h1>
        <div className={styles.actions}>
          <select
            className={styles.select}
            defaultValue="-1"
            onChange={(e) => {
              onPreset(Number(e.target.value));
              e.target.value = '-1';
            }}
          >
            <option value="-1" disabled>
              Load preset…
            </option>
            {PRESETS.map((p, i) => (
              <option key={p.name} value={i}>
                {p.name}
              </option>
            ))}
          </select>
          <button className="btn" onClick={onSave}>
            💾 Save
          </button>
          <button className="btn" onClick={onShare}>
            🔗 Share
          </button>
        </div>
      </header>

      <p className={styles.tagline}>
        Deterministic sim — same seed &amp; layout always play out identically, so you can actually
        optimise your strategy. Add tables, fill their three cake slots, and toggle
        single/double-sided serving.
      </p>

      <div className={styles.body}>
        <div className={styles.left}>
          <Controls sim={sim} />
          <Arena
            state={sim.state}
            width={sim.config.arenaWidth}
            height={sim.config.arenaHeight}
            onRemoveTable={sim.removeTable}
            onToggleCake={sim.toggleCake}
            onCycleSides={sim.cycleSides}
          />
        </div>
        <StatsPanel sim={sim} />
      </div>

      {toast && <div className={styles.toast}>{toast}</div>}
    </div>
  );
}
