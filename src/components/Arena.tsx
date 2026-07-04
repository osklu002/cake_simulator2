import { AnimatePresence } from 'motion/react';
import type { CakeId, SimState } from '../engine';
import { PersonView } from './PersonView';
import { TableView } from './TableView';
import styles from './Arena.module.css';

interface Props {
  state: SimState;
  width: number;
  height: number;
  onRemoveTable: (id: number) => void;
  onToggleCake: (id: number, cake: CakeId) => void;
  onCycleSides: (id: number) => void;
}

export function Arena({
  state,
  width,
  height,
  onRemoveTable,
  onToggleCake,
  onCycleSides,
}: Props) {
  return (
    <div className={styles.arena} style={{ width, height }}>
      {state.tables.length === 0 && (
        <div className={styles.hint}>Press “➕ Add table” to get started 🍰</div>
      )}

      <div className={styles.entrance}>entrance</div>

      <AnimatePresence>
        {state.tables.map((table) => (
          <TableView
            key={table.id}
            table={table}
            onToggleCake={(cake) => onToggleCake(table.id, cake)}
            onRemove={() => onRemoveTable(table.id)}
            onCycleSides={() => onCycleSides(table.id)}
          />
        ))}
      </AnimatePresence>

      <AnimatePresence>
        {state.people.map((p) => (
          <PersonView key={p.id} person={p} />
        ))}
      </AnimatePresence>
    </div>
  );
}
