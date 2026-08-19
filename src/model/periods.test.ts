import { periods, CURRENT_PERIOD, periodIndex, periodLabel, periodsUpTo, isPeriod, isQuarterEnd } from './periods'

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

  // Uniqueness, order and count together still admit a value like '2022-13':
  // it is unique, it sorts between '2022-12' and '2023-01', and it keeps the
  // length at 54 while displacing a real month. Pin the shape as well.
  test('every period is a real calendar month', () => {
    expect(periods.every((period) => /^\d{4}-(0[1-9]|1[0-2])$/.test(period))).toBe(true)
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

describe('isPeriod', () => {
  test('is true for a period in range', () => {
    expect(isPeriod('2022-01')).toBe(true)
    expect(isPeriod('2026-06')).toBe(true)
  })

  test('is false for a month outside the range', () => {
    expect(isPeriod('2021-12')).toBe(false)
    expect(isPeriod('2026-07')).toBe(false)
  })

  test('is false for anything that is not a period at all', () => {
    expect(isPeriod('2026')).toBe(false)
    expect(isPeriod('')).toBe(false)
    expect(isPeriod('2026-6')).toBe(false)
    expect(isPeriod('2026-13')).toBe(false)
  })
})

describe('periodsUpTo', () => {
  test('includes the given period', () => {
    expect(periodsUpTo('2022-03')).toEqual(['2022-01', '2022-02', '2022-03'])
  })

  test('returns the full range for the last period', () => {
    expect(periodsUpTo('2026-06')).toEqual([...periods])
  })

  test('returns nothing for an unknown period', () => {
    expect(periodsUpTo('2021-12')).toEqual([])
    expect(periodsUpTo('2026')).toEqual([])
    expect(periodsUpTo('')).toEqual([])
  })
})

describe('periodLabel', () => {
  test('renders a short human label', () => {
    expect(periodLabel('2026-06')).toBe('Jun 2026')
  })

  test('names the first and last month correctly', () => {
    expect(periodLabel('2022-01')).toBe('Jan 2022')
    expect(periodLabel('2025-12')).toBe('Dec 2025')
  })

  // A template literal accepts undefined without complaint, so this is the only
  // thing standing between a malformed input and the word "undefined" on screen.
  test('returns the input unchanged when it is not a period', () => {
    expect(periodLabel('2026')).toBe('2026')
    expect(periodLabel('')).toBe('')
    expect(periodLabel('2026-13')).toBe('2026-13')
    expect(periodLabel('not a period')).toBe('not a period')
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
