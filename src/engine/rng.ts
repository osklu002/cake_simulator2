/**
 * Deterministic seeded PRNG (mulberry32).
 *
 * The whole point of the rewrite: no `Math.random`, no `Date.now`. Randomness is
 * carried as a single 32-bit integer in the simulation state so any run is exactly
 * reproducible from its seed — which is what lets the player actually optimize a
 * strategy instead of fighting noise.
 */
export class Rng {
  state: number;

  constructor(seed: number) {
    // Coerce to a 32-bit integer so behaviour is identical across platforms.
    this.state = seed | 0;
  }

  /** Next float in [0, 1). Advances internal state. */
  next(): number {
    this.state = (this.state + 0x6d2b79f5) | 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Integer in [0, maxExclusive). */
  int(maxExclusive: number): number {
    return Math.floor(this.next() * maxExclusive);
  }

  /** Float in [min, max). */
  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  /** True with probability p. */
  chance(p: number): boolean {
    return this.next() < p;
  }

  /** Pick one item from `items` proportionally to `weights` (same length). */
  weighted<T>(items: readonly T[], weights: readonly number[]): T {
    const total = weights.reduce((a, b) => a + b, 0);
    let r = this.next() * total;
    for (let i = 0; i < items.length; i++) {
      r -= weights[i];
      if (r < 0) return items[i];
    }
    return items[items.length - 1];
  }
}

/** Turn an arbitrary seed string into a stable 32-bit integer (FNV-1a). */
export function hashSeed(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h | 0;
}
