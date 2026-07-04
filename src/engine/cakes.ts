import type { CakeId, CakeType } from './types';

export const CAKE_TYPES: readonly CakeType[] = [
  { id: 'chocolate', name: 'Chocolate Cake', emoji: '🍫', color: '#8B5A2B', popularity: 30 },
  { id: 'strawberry', name: 'Strawberry Cake', emoji: '🍓', color: '#FF7EB0', popularity: 26 },
  { id: 'budapest', name: 'Budapest Roll', emoji: '🌀', color: '#F0A63C', popularity: 22 },
  { id: 'princess', name: 'Princess Cake', emoji: '👸', color: '#79D67A', popularity: 19 },
  // The gag, made data-driven: pear is almost never anyone's craving.
  { id: 'pear', name: 'Green Pear Cake', emoji: '🍐', color: '#CFDB55', popularity: 3 },
];

const BY_ID: Record<CakeId, CakeType> = Object.fromEntries(
  CAKE_TYPES.map((c) => [c.id, c]),
) as Record<CakeId, CakeType>;

export function getCake(id: CakeId): CakeType {
  return BY_ID[id];
}

export function emptyServedByCake(): Record<CakeId, number> {
  return Object.fromEntries(CAKE_TYPES.map((c) => [c.id, 0])) as Record<CakeId, number>;
}
