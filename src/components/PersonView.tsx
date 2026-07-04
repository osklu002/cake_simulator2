import { memo } from 'react';
import { motion } from 'motion/react';
import { getCake, PERSON_SIZE, type Person } from '../engine';
import styles from './PersonView.module.css';

function emojiFor(p: Person): string {
  if (p.status === 'served') return '😋';
  if (p.status === 'queuing') return p.waitTicks > 120 ? '😖' : '😐';
  return '🙂';
}

function PersonViewImpl({ person }: { person: Person }) {
  const cake = getCake(person.preference);
  const secs = Math.round(person.waitTicks / 30);

  return (
    <motion.div
      className={styles.person}
      style={{
        width: PERSON_SIZE,
        height: PERSON_SIZE,
        left: person.x,
        top: person.y,
        borderColor: cake.color,
      }}
      initial={{ scale: 0, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      exit={{ scale: 0, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 400, damping: 24 }}
    >
      <span className={styles.face}>{emojiFor(person)}</span>

      {person.status === 'walking' && person.targetTable == null && (
        <span className={styles.crave} style={{ background: cake.color }}>
          {cake.emoji}
        </span>
      )}

      {person.status === 'queuing' && secs > 0 && (
        <span className={styles.wait} data-impatient={secs > 4 || undefined}>
          {secs}s
        </span>
      )}

      {person.status === 'served' && <span className={styles.happy}>🎉</span>}
    </motion.div>
  );
}

export const PersonView = memo(PersonViewImpl);
