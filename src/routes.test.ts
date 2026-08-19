import { parseHash, toHash, DEFAULT_VIEW } from './routes'

describe('parseHash', () => {
  test('an empty hash gives the default view', () => {
    expect(parseHash('')).toEqual(DEFAULT_VIEW)
  })

  test('reads the block', () => {
    expect(parseHash('#/sourcing').block).toBe('sourcing')
  })

  test('reads the selected attribute', () => {
    expect(parseHash('#/requirements?sel=default-status').selected).toBe('default-status')
  })

  test('reads the period', () => {
    expect(parseHash('#/requirements?period=2024-06').period).toBe('2024-06')
  })

  test('reads the query', () => {
    expect(parseHash('#/requirements?q=default').query).toBe('default')
  })

  test('reads the provenance panel flag', () => {
    expect(parseHash('#/requirements?about=1').about).toBe(true)
    expect(parseHash('#/requirements').about).toBe(false)
  })

  test('ignores a period outside the range', () => {
    expect(parseHash('#/requirements?period=1999-01').period).toBe(DEFAULT_VIEW.period)
  })

  test('ignores an unknown block', () => {
    expect(parseHash('#/nonsense').block).toBe(DEFAULT_VIEW.block)
  })

  test('survives a malformed hash without throwing', () => {
    expect(() => parseHash('#/?????&&&')).not.toThrow()
  })
})

describe('toHash', () => {
  test('round-trips a full view state', () => {
    const view = { block: 'quality' as const, selected: 'sme-indicator', period: '2025-03', query: 'sme', about: false }
    expect(parseHash(toHash(view))).toEqual(view)
  })

  test('round-trips the provenance panel', () => {
    expect(parseHash(toHash({ ...DEFAULT_VIEW, about: true })).about).toBe(true)
  })

  test('omits empty parts', () => {
    expect(toHash({ ...DEFAULT_VIEW, selected: null, query: '' })).toBe('#/requirements')
  })

  test('round-trips a query containing a space', () => {
    const view = { ...DEFAULT_VIEW, query: 'default status' }
    expect(parseHash(toHash(view)).query).toBe('default status')
  })
})
