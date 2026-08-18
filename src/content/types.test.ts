import { describe, expect, test } from 'vitest'
import { TSHIRT_SIZES, isTshirtSize, DELIVERING_ENTITIES } from './types'

describe('t-shirt sizes', () => {
  test('exposes the four sizes in ascending order', () => {
    expect(TSHIRT_SIZES).toEqual(['S', 'M', 'L', 'XL'])
  })

  test('recognises a valid size', () => {
    expect(isTshirtSize('L')).toBe(true)
  })

  test('rejects an unknown size', () => {
    expect(isTshirtSize('XXL')).toBe(false)
  })
})

describe('delivering entities', () => {
  test('exposes all eight delivering entities, including ABF and Bethmann', () => {
    expect(DELIVERING_ENTITIES).toHaveLength(8)
    expect([...DELIVERING_ENTITIES].sort()).toEqual(
      ['Mainbank', 'AAHG', 'ABF', 'ICS', 'Neuflize', 'Bethmann', 'Clearing', 'New10'].sort(),
    )
  })
})
