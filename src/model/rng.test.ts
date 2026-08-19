import { createRng, hashSeed, pick, weightedIndex } from './rng'

describe('createRng', () => {
  test('the same seed produces the same sequence', () => {
    const a = createRng('anacredit')
    const b = createRng('anacredit')
    expect([a(), a(), a()]).toEqual([b(), b(), b()])
  })

  test('different seeds produce different sequences', () => {
    const a = createRng('anacredit')
    const b = createRng('finrep')
    expect(a()).not.toEqual(b())
  })

  test('values stay in [0, 1)', () => {
    const rng = createRng('coverage')
    for (let i = 0; i < 500; i += 1) {
      const value = rng()
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThan(1)
    }
  })
})

describe('hashSeed', () => {
  test('is stable for the same string', () => {
    expect(hashSeed('default-status')).toBe(hashSeed('default-status'))
  })
})

describe('pick', () => {
  test('returns an element of the list', () => {
    const rng = createRng('pick')
    const list = ['a', 'b', 'c']
    expect(list).toContain(pick(rng, list))
  })
})

describe('weightedIndex', () => {
  test('never returns an index whose weight is zero', () => {
    const rng = createRng('weights')
    for (let i = 0; i < 200; i += 1) {
      expect(weightedIndex(rng, [3, 0, 1])).not.toBe(1)
    }
  })

  test('returns the only non-zero index when there is one', () => {
    const rng = createRng('single')
    expect(weightedIndex(rng, [0, 5, 0])).toBe(1)
  })
})
