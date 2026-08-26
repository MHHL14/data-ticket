import {
  demandApprovals,
  demandAvailability,
  demandBuild,
  demandConflicts,
  demandControls,
  demandGaps,
  deriveRequirements,
  pilesOf,
  requirementProposals,
} from './intake'
import { PILE_LABELS, type RaisedDemand } from '../model/demand'
import { attributeById } from '../model/attributes'
import { useCasesForAttribute } from '../model/requirements'

const AT = '2026-06'

/**
 * The demand the whole path is walked with: an internal credit risk report,
 * raised under the internal steering clause rather than under the prudential
 * article — which is the reasonable thing for an internal report to do and is
 * exactly how a fourth definition of default gets created.
 */
const STEERING: RaisedDemand = {
  id: 'user-1',
  name: 'Internal credit risk MI — concentration and early warning',
  kind: 'internal',
  cadence: 'Monthly',
  granularity: 'Portfolio',
  purpose: 'Steering the book against the concentration limits, monthly.',
  wording: 'A monthly view of default status and collateral value across the book, with days past due behind it.',
  basis: [
    { kind: 'policy', id: 'credit-risk-definitions-policy', articleId: 'credit-risk-definitions-policy:cl-5-1' },
    { kind: 'regulation', id: 'statistical-credit-reporting', articleId: 'statistical-credit-reporting:art-14' },
  ],
  inheritsFrom: null,
  scope: { entityIds: ['mainbank', 'ics'], portfolioIds: ['commercial-real-estate'], fromPeriod: '2026-01' },
  imported: null,
  added: [],
  raisedAt: AT,
}

/** The same demand raised the other way: inheriting a report's definitions rather than writing its own. */
const INHERITING: RaisedDemand = {
  ...STEERING,
  id: 'user-2',
  basis: [{ kind: 'inheritance', id: 'corep-credit' }],
  inheritsFrom: 'corep-credit',
}

const rowsFor = (demand: RaisedDemand) => deriveRequirements(demand, AT)
const attributeIds = (demand: RaisedDemand) => rowsFor(demand).map((row) => row.attributeId)

/* --------------------------------------------- step 3 · deriving the rows */

describe('the agent derives requirements out of what the person supplied', () => {
  test('proposes a row for every term the selected articles settle', () => {
    expect(attributeIds(STEERING)).toContain('default-status')
    expect(attributeIds(STEERING)).toContain('collateral-value')
  })

  test('reads the free text as well as the selections, and says which put the row there', () => {
    const daysPastDue = rowsFor(STEERING).find((row) => row.attributeId === 'days-past-due')

    expect(daysPastDue).toBeDefined()
    expect(daysPastDue!.from).toBe('wording')
  })

  test('inherits the definitions of the report it was told to follow', () => {
    const inherited = rowsFor(INHERITING).filter((row) => row.from === 'inherited')

    expect(inherited.length).toBeGreaterThan(0)
    for (const row of inherited) {
      expect(useCasesForAttribute(row.attributeId, AT)).toContain('corep-credit')
    }
  })

  test('never proposes the same attribute twice', () => {
    const ids = attributeIds(STEERING)
    expect(new Set(ids).size).toBe(ids.length)
  })

  test('sorts every row into exactly one of the three piles', () => {
    const rows = rowsFor(STEERING)
    const piles = pilesOf(rows)

    expect(Object.keys(PILE_LABELS)).toHaveLength(3)
    expect(piles['term-exists'].length + piles['needs-derivation'].length + piles['new-term'].length).toBe(rows.length)
  })

  /**
   * The citation carrier. A requirement derived under a selected article shows
   * the article it came from — that is the entire reason the basis is a
   * selection out of a library rather than a sentence somebody typed.
   */
  test('carries the citation of the basis it was derived under', () => {
    const row = rowsFor(STEERING).find((candidate) => candidate.attributeId === 'collateral-value')!
    const citation = row.citations.find((candidate) => candidate.citable)!

    expect(citation.where).toContain('Article 14')
    expect(citation.label).toContain('Statistical credit and credit risk reporting regulation')
  })

  /**
   * And the honest half of it. A basis the library does not hold cannot be
   * cited, and the requirement derived under it says so rather than borrowing
   * the nearest reference it can find.
   */
  test('says it cannot cite a basis the library does not hold', () => {
    const outside: RaisedDemand = {
      ...STEERING,
      basis: [{ kind: 'outside-library', id: '', text: 'A term sheet the desk keeps.' }],
      wording: 'default status',
    }

    const row = deriveRequirements(outside, AT).find((candidate) => candidate.attributeId === 'default-status')!
    expect(row.citations.every((citation) => !citation.citable)).toBe(true)
  })

  test('every row renders as a proposal with a basis and an uncertainty', () => {
    const proposals = requirementProposals(STEERING, AT)

    expect(proposals).toHaveLength(rowsFor(STEERING).length)
    for (const proposal of proposals) {
      expect(proposal.basis.length).toBeGreaterThan(0)
      expect(proposal.confidence.because).not.toBe('')
      expect(proposal.effect.kind).toBe('take-requirement')
    }
  })

  /* Step 4 · a row a person wrote is never counted as one an agent produced. */
  test('counts a hand-added requirement apart from the agent’s', () => {
    const added = deriveRequirements({ ...STEERING, added: ['ifrs9-stage'] }, AT)
    const row = added.find((candidate) => candidate.attributeId === 'ifrs9-stage')!

    expect(row.from).toBe('added-by-hand')
    expect(row.citations.every((citation) => !citation.citable)).toBe(true)
  })
})

/* --------------------------------------------------- step 5 · the conflict */

describe('the conflict, stated the moment the demand asks for the term', () => {
  const taken = ['default-status', 'collateral-value', 'days-past-due']

  test('names the term, and says which reading of it this demand would be', () => {
    const conflict = demandConflicts(STEERING, AT, taken).find((row) => row.termId === 'default-status')

    expect(conflict).toBeDefined()
    /*
      The lexicon's reading, the supervisory return's window, the accounting
      standard's trigger — and now this one. Four.
    */
    expect(conflict!.ordinal).toBe(4)
    expect(conflict!.existing).toHaveLength(3)
    expect(conflict!.says).toContain('fourth definition')
  })

  test('names which other reports stop reconciling, and when', () => {
    const conflict = demandConflicts(STEERING, AT, taken).find((row) => row.termId === 'default-status')!
    const broken = conflict.breaks.map((row) => row.useCaseId)

    expect(broken).toContain('finrep-f18')
    expect(broken).toContain('ifrs9-ecl')
    expect(broken).toContain('anacredit')
    expect(conflict.since).toBe(STEERING.scope.fromPeriod)

    const finrep = conflict.breaks.find((row) => row.useCaseId === 'finrep-f18')!
    expect(finrep.theirsSince).toBe('2023-03')
  })

  /**
   * As at the period, like everything else. A reading that took effect in
   * January 2025 is not one of the definitions in force in June 2022, and a
   * conflict count that ignored that would be reporting a divergence nine
   * months into a visitor's own future.
   */
  test('counts only the readings in force at the period the visitor is standing in', () => {
    const early = demandConflicts({ ...STEERING, raisedAt: '2024-06', scope: { ...STEERING.scope, fromPeriod: '2024-06' } }, '2024-06', taken).find(
      (row) => row.termId === 'default-status',
    )!

    expect(early.ordinal).toBe(3)
    expect(early.breaks.some((row) => row.useCaseId === 'ifrs9-ecl' && row.theirsSince === '2025-01')).toBe(false)
  })

  /**
   * INHERITANCE IS THE FASTEST ROUTE TO CONSISTENCY, AND THIS IS THE PROOF.
   *
   * A demand that follows an existing report's definitions creates no new
   * reading of anything. That is the whole argument for the third level of the
   * library, and it is worth nothing unless the environment can be shown not
   * raising a conflict where none was created.
   */
  test('raises nothing where the demand inherits the definitions it uses', () => {
    expect(demandConflicts(INHERITING, AT, taken)).toEqual([])
  })

  test('raises nothing about a row the visitor did not take', () => {
    expect(demandConflicts(STEERING, AT, ['collateral-value'])).toEqual([])
  })
})

/* ---------------------------------------------- step 6 · the availability */

describe('the availability answer over the whole demand', () => {
  const taken = ['default-status', 'collateral-value', 'days-past-due', 'ifrs9-stage']

  test('puts every taken row in exactly one of the seven degrees', () => {
    const answer = demandAvailability(STEERING, AT, taken)
    const total = Object.values(answer.counts).reduce((sum, count) => sum + count, 0)

    expect(total).toBe(taken.length)
    expect(answer.rows).toHaveLength(taken.length)
  })

  /**
   * The portfolio picture stands above any zoom, and it is one sentence: how
   * much of this is usable tomorrow, how much needs a decision, how much needs
   * a delivery agreement. That is the question that costs six weeks today.
   */
  test('summarises the portfolio in one line, in three buckets that add up', () => {
    const answer = demandAvailability(STEERING, AT, taken)

    expect(answer.summary.usable + answer.summary.decision + answer.summary.agreement).toBe(taken.length)
    expect(answer.says).toContain('usable')
  })

  /**
   * AND THE LINE HOLDS ONLY THE BUCKETS THAT HAVE SOMETHING IN THEM.
   *
   * *4 of these are usable tomorrow, 0 need a decision, and 0 need a delivery
   * agreement* spends a reader's attention twice on nothing, and the three-way
   * split is at its most useful exactly when two of the three are absent —
   * that is the finding. `listOf` in `actions/shared.ts` was written for this
   * sentence and its docstring quotes it; the situations layer has used it for
   * some time and the derivation that feeds the intake flow never did.
   *
   * The fixture is chosen so a bucket really is empty, and that is asserted
   * before the sentence is, so a record in which all three fill up fails here
   * rather than quietly stopping.
   */
  test('the summary line carries no clause about an empty bucket', () => {
    const answer = demandAvailability(STEERING, AT, taken)
    const buckets = [answer.summary.usable, answer.summary.decision, answer.summary.agreement]

    expect(buckets.some((count) => count === 0)).toBe(true)
    expect(answer.says).not.toMatch(/\b0 \w+/)
    for (const [count, clause] of [
      [answer.summary.usable, 'usable tomorrow'],
      [answer.summary.decision, 'a decision'],
      [answer.summary.agreement, 'a delivery agreement'],
    ] as const) {
      if (count === 0) expect(answer.says).not.toContain(clause)
      else expect(answer.says).toContain(clause)
    }
  })

  test('says nothing at all when nothing has been taken yet', () => {
    expect(demandAvailability(STEERING, AT, []).rows).toEqual([])
  })
})

/* ---------------------------------------------------- step 7 · the gaps */

describe('the gaps, and what would be proposed for them', () => {
  test('proposes a register for a gap, or says plainly that none is registered', () => {
    const gaps = demandGaps(STEERING, AT, ['default-status', 'collateral-value', 'days-past-due'])

    for (const gap of gaps) {
      expect(gap.draftChange).not.toBe('')
      expect(gap.because).not.toBe('')
    }
  })

  /** A gap is a row nothing arrives for. A row that arrives is not a gap, whatever else is wrong with it. */
  test('holds only the rows nothing arrives for', () => {
    const unsourced = 'pd-ifrs9-lifetime'
    const gaps = demandGaps(STEERING, AT, ['days-past-due', unsourced])

    expect(gaps.some((gap) => gap.attributeId === 'days-past-due')).toBe(false)
  })
})

/* ---------------------------- steps 8 and 9 · quality, criticality, build */

describe('what the demand would inherit in control and in build', () => {
  const taken = ['default-status', 'collateral-value', 'days-past-due']

  test('says which of the rows are critical, and what regime follows', () => {
    const controls = demandControls(STEERING, AT, taken)

    expect(controls).toHaveLength(taken.length)
    for (const row of controls) {
      expect(row.cde).toBe(attributeById(row.attributeId).cde)
      expect(row.regime).not.toBe('')
    }
  })

  test('names the products the rows already land in, and the ones nothing holds', () => {
    const build = demandBuild(STEERING, AT, taken)
    const held = build.products.flatMap((product) => product.attributeIds)

    expect([...held, ...build.notModelled].sort()).toEqual([...taken].sort())
    expect(build.dataSetName).toContain(STEERING.name)
  })
})

/* ------------------------------------------------- step 10 · the handover */

describe('approval as a workflow rather than a button', () => {
  const taken = ['default-status', 'collateral-value', 'pd-ifrs9-lifetime']

  test('raises a request against a named role for every term not yet agreed', () => {
    const approvals = demandApprovals(STEERING, AT, taken)

    expect(approvals.length).toBeGreaterThan(0)
    for (const approval of approvals) {
      expect(approval.waitingOn).not.toBe('')
      expect(approval.what).not.toBe('')
    }
  })

  /**
   * THE ONE THAT MAKES THE LEAD TIME REAL.
   *
   * Nothing here resolves at the moment it is asked for. A request that came
   * back approved on the same click would have deleted the handover, which is
   * where every week of the six actually goes.
   */
  test('leaves every request waiting rather than resolving it', () => {
    for (const approval of demandApprovals(STEERING, AT, taken)) {
      expect(approval.status).toBe('requested')
    }
  })

  test('sends a delivery agreement to a different desk than a definition', () => {
    const desks = new Set(demandApprovals(STEERING, AT, taken).map((approval) => approval.waitingOn))
    expect(desks.size).toBeGreaterThan(1)
  })
})
