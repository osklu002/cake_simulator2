import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CAKE_TYPES, TABLE_H, TABLE_W, getCake, laneCount, type CakeId, type Table } from '../engine';
import { CakePicker } from './CakePicker';
import styles from './TableView.module.css';

interface Props {
  table: Table;
  onToggleCake: (cake: CakeId) => void;
  onRemove: () => void;
  onCycleSides: () => void;
}

const SLOTS = [0, 1, 2];

export function TableView({ table, onToggleCake, onRemove, onCycleSides }: Props) {
  const [picking, setPicking] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const lanes = laneCount(table);
  const available = CAKE_TYPES.filter((c) => !table.cakes.includes(c.id)).map((c) => c.id);

  // Close the picker when clicking elsewhere.
  useEffect(() => {
    if (!picking) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setPicking(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [picking]);

  return (
    <motion.div
      ref={rootRef}
      className={styles.table}
      style={{ left: table.x, top: table.y, width: TABLE_W, height: TABLE_H }}
      data-double={lanes === 2 || undefined}
      initial={{ scale: 0, rotate: -8 }}
      animate={{ scale: 1, rotate: 0 }}
      exit={{ scale: 0, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 260, damping: 22 }}
    >
      <div className={styles.toolbar}>
        <button className={styles.tool} onClick={onCycleSides} title="Toggle single / double sided">
          {lanes === 2 ? '⇄' : '→'}
        </button>
        <button className={`${styles.tool} ${styles.remove}`} onClick={onRemove} title="Remove table">
          ×
        </button>
      </div>

      <div className={styles.slots}>
        {SLOTS.map((i) => {
          const id = table.cakes[i];
          if (id) {
            const cake = getCake(id);
            return (
              <button
                key={i}
                className={styles.filled}
                title={`${cake.name} — click to remove`}
                onClick={() => onToggleCake(id)}
              >
                {cake.emoji}
              </button>
            );
          }
          return (
            <button
              key={i}
              className={styles.empty}
              title="Add cake"
              onClick={() => setPicking(true)}
              disabled={available.length === 0}
            >
              +
            </button>
          );
        })}
      </div>

      {Array.from({ length: lanes }).map((_, i) => {
        const len = table.lanes[i].queue.length;
        if (len === 0) return null;
        return (
          <span key={i} className={styles.badge} data-side={i === 0 ? 'right' : 'left'}>
            {len}
          </span>
        );
      })}

      <span className={styles.sides}>{lanes === 2 ? 'double' : 'single'}</span>

      <AnimatePresence>
        {picking && (
          <CakePicker
            available={available}
            onSelect={(cake) => {
              onToggleCake(cake);
              setPicking(false);
            }}
            onClose={() => setPicking(false)}
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
}
