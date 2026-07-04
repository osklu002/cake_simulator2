import { DEFAULT_CONFIG } from '../engine';
import type { Layout } from './persistence';

export interface Preset extends Layout {
  name: string;
  blurb: string;
}

/** Starter scenarios. All share a seed so layouts can be compared fairly. */
export const PRESETS: Preset[] = [
  {
    name: 'Two crowd-pleasers',
    blurb: 'A tidy pair of popular tables — a solid baseline to beat.',
    config: { ...DEFAULT_CONFIG, seed: 7 },
    tables: [
      { x: 255, y: 100, cakes: ['chocolate', 'strawberry'], sides: 'single' },
      { x: 645, y: 100, cakes: ['budapest', 'princess'], sides: 'single' },
    ],
  },
  {
    name: 'Rush hour',
    blurb: 'Heavy arrivals. Can one double-sided mega-table keep up?',
    config: { ...DEFAULT_CONFIG, seed: 7, spawnRatePerTick: 0.35 },
    tables: [
      { x: 60, y: 100, cakes: ['princess'], sides: 'single' },
      { x: 450, y: 100, cakes: ['chocolate', 'strawberry', 'budapest'], sides: 'double' },
      { x: 840, y: 100, cakes: ['chocolate'], sides: 'single' },
    ],
  },
  {
    name: 'The pear trap',
    blurb: 'Someone stocked pear. Watch nobody pick it — the classic gag.',
    config: { ...DEFAULT_CONFIG, seed: 7 },
    tables: [
      { x: 255, y: 100, cakes: ['pear'], sides: 'single' },
      { x: 645, y: 100, cakes: ['chocolate', 'strawberry'], sides: 'single' },
    ],
  },
];
