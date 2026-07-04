import { motion } from 'motion/react';
import { getCake, type CakeId } from '../engine';
import styles from './CakePicker.module.css';

interface Props {
  available: CakeId[];
  onSelect: (cake: CakeId) => void;
  onClose: () => void;
}

export function CakePicker({ available, onSelect, onClose }: Props) {
  return (
    <motion.div
      className={styles.picker}
      initial={{ scale: 0.8, opacity: 0, y: -6 }}
      animate={{ scale: 1, opacity: 1, y: 0 }}
      exit={{ scale: 0.8, opacity: 0, y: -6 }}
      transition={{ type: 'spring', stiffness: 400, damping: 26 }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className={styles.head}>
        <span>Add a cake</span>
        <button className={styles.close} onClick={onClose} aria-label="Close">
          ×
        </button>
      </div>
      {available.length === 0 ? (
        <div className={styles.full}>All slots filled</div>
      ) : (
        <div className={styles.grid}>
          {available.map((id) => {
            const cake = getCake(id);
            return (
              <button
                key={id}
                className={styles.cake}
                onClick={() => onSelect(id)}
                title={`${cake.name} · popularity ${cake.popularity}`}
              >
                <span className={styles.emoji}>{cake.emoji}</span>
                <span className={styles.name}>{cake.name.replace(' Cake', '')}</span>
              </button>
            );
          })}
        </div>
      )}
    </motion.div>
  );
}
