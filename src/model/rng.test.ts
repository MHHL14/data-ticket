import { chance, createRng, hashSeed, int, pick } from './rng'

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

/**
 * The literals below are pinned on purpose, and they are the only tests in this
 * repository that can catch the generator moving.
 *
 * Everything else about the estate is a pure function of these draws, so every
 * other test moves with the implementation and stays green: assert that two
 * generators built from the same seed agree and the test passes for *any* pair
 * of constants; assert that hashSeed(x) === hashSeed(x) and the test passes for
 * any hash at all. Change a multiplier in hashSeed or a shift in createRng and
 * the whole suite would still pass while every generated figure in the
 * environment — every lead time, every coverage percentage, every date on the
 * drift timeline — silently became a different number.
 *
 * These literals are therefore the contract: the synthetic estate does not
 * change underneath everyone without someone deciding that it should. If a
 * refactor moves them, that is not a stale expectation to update. It means the
 * world has moved, and the reviewer who regenerates it no longer gets the world
 * the tests and the screenshots were written against.
 */
describe('the generator is pinned', () => {
  test('hashSeed returns its recorded value', () => {
    expect(hashSeed('default-status')).toBe(3091712363)
  })

  test('createRng returns its recorded sequence', () => {
    const rng = createRng('anacredit')
    expect([rng(), rng(), rng(), rng(), rng()]).toEqual([
      0.7147107138298452, 0.4316471361089498, 0.10637470381334424, 0.9024949211161584, 0.577839836012572,
    ])
  })
})

describe('pick', () => {
  test('returns an element of the list', () => {
    const rng = createRng('pick')
    const list = ['a', 'b', 'c']
    expect(list).toContain(pick(rng, list))
  })
})

describe('int', () => {
  test('stays within [0, maxExclusive)', () => {
    const rng = createRng('int')
    for (let i = 0; i < 500; i += 1) {
      const value = int(rng, 7)
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThan(7)
      expect(Number.isInteger(value)).toBe(true)
    }
  })
})

describe('chance', () => {
  test('is never true at probability 0 and always true at probability 1', () => {
    const rng = createRng('chance')
    for (let i = 0; i < 200; i += 1) {
      expect(chance(rng, 0)).toBe(false)
      expect(chance(rng, 1)).toBe(true)
    }
  })
})
