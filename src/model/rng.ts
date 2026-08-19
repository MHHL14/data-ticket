/**
 * A seeded generator, so the synthetic estate is reproducible. Every figure in
 * this environment that is not hand-authored comes from here, which means a
 * test can assert on a delivery three years in the past and a reviewer can
 * regenerate the identical world. Mulberry32: small, fast, and good enough for
 * dummy data — it is not, and must never be used as, a source of randomness for
 * anything that matters.
 */
export type Rng = () => number

export function hashSeed(seed: string): number {
  let hash = 2166136261
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

export function createRng(seed: string): Rng {
  let state = hashSeed(seed)
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function pick<T>(rng: Rng, list: readonly T[]): T {
  if (list.length === 0) throw new Error('pick: empty list')
  return list[Math.floor(rng() * list.length)]!
}

/** Picks an index in proportion to its weight. A zero weight is never chosen. */
export function weightedIndex(rng: Rng, weights: readonly number[]): number {
  const total = weights.reduce((sum, weight) => sum + weight, 0)
  if (total <= 0) throw new Error('weightedIndex: weights sum to zero')

  let threshold = rng() * total
  for (let index = 0; index < weights.length; index += 1) {
    threshold -= weights[index]!
    if (threshold < 0) return index
  }
  return weights.length - 1
}
