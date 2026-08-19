import { parseHash, toHash, DEFAULT_VIEW } from './routes'

describe('parseHash', () => {
  test('an empty hash gives the default view', () => {
    expect(parseHash('')).toEqual(DEFAULT_VIEW)
  })

  test('reads the block', () => {
    expect(parseHash('#/sourcing').destination).toBe('sourcing')
  })

  test('reads the three destinations underneath', () => {
    expect(parseHash('#/to-be-built').destination).toBe('to-be-built')
    expect(parseHash('#/architecture').destination).toBe('architecture')
    expect(parseHash('#/initiatives').destination).toBe('initiatives')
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

  /**
   * A tab is a place inside a block, and a source found in a session is worth
   * nothing if the link back to it lands on the other tab.
   */
  test('reads the tab within a block', () => {
    expect(parseHash('#/sourcing?tab=entities').tab).toBe('entities')
    expect(parseHash('#/sourcing?tab=sources').tab).toBe('sources')
  })

  test('a tab the block does not have is dropped rather than carried', () => {
    expect(parseHash('#/sourcing?tab=nonsense').tab).toBeUndefined()
    expect(parseHash('#/requirements?tab=entities').tab).toBeUndefined()
  })

  test('ignores a period outside the range', () => {
    expect(parseHash('#/requirements?period=1999-01').period).toBe(DEFAULT_VIEW.period)
  })

  test('ignores an unknown destination', () => {
    expect(parseHash('#/nonsense').destination).toBe(DEFAULT_VIEW.destination)
  })

  test('survives a malformed hash without throwing', () => {
    expect(() => parseHash('#/?????&&&')).not.toThrow()
  })
})

describe('toHash', () => {
  test('round-trips a full view state', () => {
    const view = {
      destination: 'quality' as const,
      selected: 'sme-indicator',
      period: '2025-03' as const,
      query: 'sme',
      about: false,
    }
    expect(parseHash(toHash(view))).toEqual(view)
  })

  test('round-trips a tab within a block, alongside everything else', () => {
    const view = {
      destination: 'sourcing' as const,
      selected: 'arrears-register',
      period: '2024-06' as const,
      query: 'arrears',
      about: false,
      tab: 'entities',
    }
    expect(parseHash(toHash(view))).toEqual(view)
  })

  test('a view on a block’s first tab carries no tab in the URL', () => {
    expect(toHash({ ...DEFAULT_VIEW, destination: 'sourcing' })).toBe('#/sourcing')
  })

  /**
   * The nav carries the rest of the view across a block change and drops only
   * the selection, so a tab left over from the block before must not reach the
   * address bar of a screen that has never heard of it.
   */
  test('a tab left over from another block is not written out', () => {
    expect(toHash({ ...DEFAULT_VIEW, destination: 'requirements', tab: 'entities' })).toBe('#/requirements')
    expect(toHash({ ...DEFAULT_VIEW, destination: 'sourcing', tab: 'entities' })).toContain('tab=entities')
  })

  test('round-trips a selected capability underneath', () => {
    const view = { ...DEFAULT_VIEW, destination: 'to-be-built' as const, selected: 'structured-lexicon-index' }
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
