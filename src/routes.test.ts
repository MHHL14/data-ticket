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

  /*
    The period is read only where the screen asks one. It used to be read
    everywhere, which is exactly what made it the frame rather than part of a
    question — see routes.asksAPeriod. An address carrying one into a screen
    that asks nothing still resolves; the parameter is dropped. Both halves are
    pinned in ui/period.test.tsx.
  */
  test('reads the period on a screen whose question has one in it', () => {
    expect(parseHash('#/quality?tab=period&period=2024-06').askedPeriod).toBe('2024-06')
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
    expect(parseHash('#/quality?tab=period&period=1999-01').askedPeriod).toBeUndefined()
  })

  test('ignores an unknown destination', () => {
    expect(parseHash('#/nonsense').destination).toBe(DEFAULT_VIEW.destination)
  })

  /**
   * THE FRONT DOOR IS THE DASHBOARD, AND THE OLD ONE STILL WORKS.
   *
   * The landing route was the requirements block, and links to it have been
   * shared. It resolves to the requirements block, exactly as it did — what
   * changed is only where a visitor with no address at all arrives.
   */
  test('an address with nothing in it lands on the dashboard', () => {
    expect(parseHash('').destination).toBe('home')
    expect(parseHash('#/').destination).toBe('home')
    expect(parseHash('#').destination).toBe('home')
  })

  test('the old landing route still resolves to the block it named', () => {
    expect(parseHash('#/requirements').destination).toBe('requirements')
    expect(parseHash('#/requirements?sel=default-status').selected).toBe('default-status')
  })

  test('reads the dashboard', () => {
    expect(parseHash('#/home').destination).toBe('home')
  })

  test('survives a malformed hash without throwing', () => {
    expect(() => parseHash('#/?????&&&')).not.toThrow()
  })
})

describe('toHash', () => {
  test('round-trips a full view state', () => {
    /*
      On its runs tab, because that is one of the five screens whose question
      has a month in it — a period on a screen that asks none is dropped rather
      than round-tripped, which is what keeps the switch from coming back.
    */
    const view = {
      destination: 'quality' as const,
      selected: 'sme-indicator',
      askedPeriod: '2025-03' as const,
      query: 'sme',
      about: false,
      tab: 'period',
    }
    expect(parseHash(toHash(view))).toEqual(view)
  })

  test('round-trips a tab within a block, alongside everything else', () => {
    const view = {
      destination: 'sourcing' as const,
      selected: 'arrears-register',
      askedPeriod: '2024-06' as const,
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
    /*
      The default landing route is the dashboard now rather than the
      requirements block. The rule under test is unchanged: a view carrying
      nothing but its destination writes no parameters at all.
    */
    expect(toHash({ ...DEFAULT_VIEW, selected: null, query: '' })).toBe('#/home')
  })

  test('round-trips a query containing a space', () => {
    const view = { ...DEFAULT_VIEW, query: 'default status' }
    expect(parseHash(toHash(view)).query).toBe('default status')
  })
  /**
   * A chain is a question asked of a datum — this one, walked this way, this
   * far — and three of those four answers are findings somebody would want to
   * forward. They ride in the URL for the same reason everything else does.
   */
  test('round-trips a chain, its direction, its depth and the missing switch', () => {
    const view = {
      ...DEFAULT_VIEW,
      destination: 'quality' as const,
      tab: 'lineage',
      node: 'attribute:default-status',
      direction: 'downstream' as const,
      depth: 3,
      missing: true,
    }

    expect(parseHash(toHash(view))).toEqual(view)
  })

  /**
   * The same rule the tab follows: the nav carries view state across a block
   * change, so a lineage control left over from the quality block must not
   * reach the address bar of a screen that draws no chain.
   */
  test('lineage controls are not written out on a block with no lineage tab', () => {
    expect(
      toHash({ ...DEFAULT_VIEW, destination: 'requirements', node: 'attribute:default-status', missing: true }),
    ).toBe('#/requirements')
  })

  /**
   * A depth is a number in an address anybody can edit, and a walk deep enough
   * to reach the whole estate is a hung tab rather than a chain. Out of range
   * falls back to the screen's own default rather than being honoured.
   */
  test('a depth outside the range the screen can draw is dropped', () => {
    expect(parseHash('#/quality?tab=lineage&depth=9999').depth).toBeUndefined()
    expect(parseHash('#/quality?tab=lineage&depth=0').depth).toBeUndefined()
    expect(parseHash('#/quality?tab=lineage&depth=3').depth).toBe(3)
  })

  test('a direction that names neither way round is dropped rather than guessed', () => {
    expect(parseHash('#/quality?tab=lineage&dir=sideways').direction).toBeUndefined()
    expect(parseHash('#/quality?tab=lineage&dir=upstream').direction).toBe('upstream')
  })
})

/**
 * THE CHANGE TRIGGER PUTS THREE MORE THINGS IN AN ADDRESS.
 *
 * Which of the three ways something arrives, which report is being raised, and
 * which of the eleven steps is open. All three ride in the URL under the rule
 * everything else does — a visitor who cannot send a colleague the step they
 * are standing on has nothing to send but a screenshot — and all three are
 * written only on the screen that draws them, so that carrying view state
 * across a nav click cannot leave `#/requirements?step=6` naming a control the
 * requirements screen has never heard of.
 */
describe('the change action in the URL', () => {
  /*
    Change is an action inside the requirements block now rather than a
    destination of its own, and `#/change` redirects there — see
    views/blockActions.test.tsx. The three parameters the intake adds belong to
    the action wherever it is addressed from, so an old link still carries a
    visitor to the step they were on.
  */
  test('carries the flow, the report and the step', () => {
    const view = parseHash('#/change?flow=new&demand=user-1&step=5')

    expect(view.destination).toBe('requirements')
    expect(view.do).toBe('change')
    expect(view.flow).toBe('new')
    expect(view.demand).toBe('user-1')
    expect(view.step).toBe(5)
  })

  test('round-trips', () => {
    const view = {
      ...DEFAULT_VIEW,
      destination: 'requirements' as const,
      do: 'change' as const,
      flow: 'delta' as const,
      demand: 'user-2',
      step: 3,
    }
    expect(parseHash(toHash(view))).toEqual(view)
  })

  test('drops a flow that names none of the three, and a step outside the eleven', () => {
    expect(parseHash('#/change?flow=sideways').flow).toBeUndefined()
    expect(parseHash('#/change?step=99').step).toBeUndefined()
    expect(parseHash('#/change?step=0').step).toBeUndefined()
  })

  test('is not written out on a screen that does not draw it', () => {
    expect(toHash({ ...DEFAULT_VIEW, destination: 'requirements', flow: 'new', demand: 'user-1', step: 4 })).toBe(
      '#/requirements',
    )
  })
})
