import { periods, CURRENT_PERIOD, periodIndex, periodLabel, periodsUpTo, isQuarterEnd } from './periods'

describe('periods', () => {
  test('runs from January 2022 to June 2026', () => {
    expect(periods[0]).toBe('2022-01')
    expect(periods[periods.length - 1]).toBe('2026-06')
  })

  test('has 54 months', () => {
    expect(periods).toHaveLength(54)
  })

  test('the current period is the last one', () => {
    expect(CURRENT_PERIOD).toBe('2026-06')
  })

  test('every period is unique and in order', () => {
    expect(new Set(periods).size).toBe(periods.length)
    expect([...periods].sort()).toEqual(periods)
  })
})

describe('periodIndex', () => {
  test('returns the position of a period', () => {
    expect(periodIndex('2022-01')).toBe(0)
    expect(periodIndex('2026-06')).toBe(53)
  })

  test('returns -1 for a period outside the range', () => {
    expect(periodIndex('2021-12')).toBe(-1)
  })
})

describe('periodsUpTo', () => {
  test('includes the given period', () => {
    expect(periodsUpTo('2022-03')).toEqual(['2022-01', '2022-02', '2022-03'])
  })
})

describe('periodLabel', () => {
  test('renders a short human label', () => {
    expect(periodLabel('2026-06')).toBe('Jun 2026')
  })
})

describe('isQuarterEnd', () => {
  test('is true for March, June, September and December', () => {
    expect(isQuarterEnd('2024-03')).toBe(true)
    expect(isQuarterEnd('2024-06')).toBe(true)
    expect(isQuarterEnd('2024-09')).toBe(true)
    expect(isQuarterEnd('2024-12')).toBe(true)
  })

  test('is false for other months', () => {
    expect(isQuarterEnd('2024-05')).toBe(false)
  })
})
