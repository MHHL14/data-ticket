import { describe, expect, test } from 'vitest'
import { TSHIRT_SIZES, isTshirtSize } from './types'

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
