import { describe, expect, test } from 'vitest'
import { buildDeckModel } from './generate-pptx'
import { content } from '../src/content'
import { emptySession } from '../src/session/store'
import type { SessionState } from '../src/session/types'
import type { InitiativeId } from '../src/content/types'

function sessionWith(overrides: Partial<SessionState>): SessionState {
  return { ...emptySession(), ...overrides }
}

describe('buildDeckModel — one model per initiative', () => {
  test.each(content.initiatives.map((i) => i.id))('builds a model for %s', (id) => {
    const model = buildDeckModel(id, emptySession())
    expect(model.title).toBe(content.initiatives.find((i) => i.id === id)!.title)
  })
})

describe('buildDeckModel — file name', () => {
  test('is initiative-{number}-{id}.pptx', () => {
    const translation = buildDeckModel('translation', emptySession())
    expect(translation.fileName).toBe('initiative-1-translation.pptx')

    const sourcing = buildDeckModel('sourcing', emptySession())
    expect(sourcing.fileName).toBe('initiative-2-sourcing.pptx')

    const control = buildDeckModel('control', emptySession())
    expect(control.fileName).toBe('initiative-3-control.pptx')

    const lineage = buildDeckModel('lineage', emptySession())
    expect(lineage.fileName).toBe('initiative-4-lineage.pptx')
  })
})

describe('buildDeckModel — owners', () => {
  test('owner full names appear for a single-owner initiative', () => {
    const model = buildDeckModel('translation', emptySession())
    expect(model.ownerNames).toEqual(['Willem Klomp'])
  })

  test('owner full names appear for a multi-owner initiative', () => {
    const model = buildDeckModel('control', emptySession())
    expect(model.ownerNames).toEqual(['Martijn Blaak', 'Cynthia Moussa'])
  })
})

describe('buildDeckModel — opportunities scoping', () => {
  test('only that initiative\'s opportunities appear', () => {
    const model = buildDeckModel('sourcing', emptySession())
    const sourcingIds = content.opportunities
      .filter((o) => o.initiativeId === 'sourcing')
      .map((o) => o.id)
      .sort()

    expect(model.opportunities.map((o) => o.id).sort()).toEqual(sourcingIds)
    expect(model.opportunities.length).toBeGreaterThan(0)

    // No opportunity from another initiative leaks in.
    const otherInitiativeOpp = content.opportunities.find((o) => o.initiativeId !== 'sourcing')!
    expect(model.opportunities.some((o) => o.id === otherInitiativeOpp.id)).toBe(false)
  })

  test('opportunities are ordered by their stated sequence', () => {
    const model = buildDeckModel('translation', emptySession())
    const sequences = model.opportunities.map((o) => o.sequence)
    expect(sequences).toEqual([...sequences].sort((a, b) => a - b))
  })
})

describe('buildDeckModel — commitments carry through', () => {
  test('a recorded commitment appears on the model', () => {
    const session = sessionWith({
      commitments: { translation: 'Willem will pilot the intake agent with one live request.' },
    })
    const model = buildDeckModel('translation', session)
    expect(model.commitment).toBe('Willem will pilot the intake agent with one live request.')
  })

  test('no commitment is represented as null, not an empty string standing in for it', () => {
    const model = buildDeckModel('translation', emptySession())
    expect(model.commitment).toBeNull()
  })
})

describe('buildDeckModel — empty session says so', () => {
  test('an empty session does not show a fabricated freed-capacity figure', () => {
    const model = buildDeckModel('translation', emptySession())
    expect(model.hasAnyBaseline).toBe(false)
    expect(model.totalFreedFte).toBe(0)
    for (const step of model.stepFigures) {
      expect(step.hasBaseline).toBe(false)
    }
  })

  test('an empty session produces empty response buckets, flagged as such', () => {
    const model = buildDeckModel('translation', emptySession())
    expect(model.hasAnyResponses).toBe(false)
    expect(model.believed).toEqual([])
    expect(model.ruledOut).toEqual([])
    expect(model.conditional).toEqual([])
  })
})

describe('buildDeckModel — owner responses split by verdict', () => {
  const opportunityId = content.opportunities.find((o) => o.initiativeId === 'translation')!.id

  test('a believed response lands in believed', () => {
    const session = sessionWith({
      responses: [{ opportunityId, verdict: 'believe', note: '', buildSize: null, materialitySize: null }],
    })
    const model = buildDeckModel('translation', session)
    expect(model.believed).toHaveLength(1)
    expect(model.ruledOut).toHaveLength(0)
    expect(model.conditional).toHaveLength(0)
    expect(model.hasAnyResponses).toBe(true)
  })

  test('a blocked response carries its reason into ruled out', () => {
    const session = sessionWith({
      responses: [
        {
          opportunityId,
          verdict: 'blocked',
          note: 'The upstream system this depends on is not built yet.',
          buildSize: null,
          materialitySize: null,
        },
      ],
    })
    const model = buildDeckModel('translation', session)
    expect(model.ruledOut).toHaveLength(1)
    expect(model.ruledOut[0]!.detail).toBe('The upstream system this depends on is not built yet.')
  })

  test('a conditional response carries its condition', () => {
    const session = sessionWith({
      responses: [
        {
          opportunityId,
          verdict: 'conditional',
          note: 'Only once the sourcing agreements are machine-readable.',
          buildSize: null,
          materialitySize: null,
        },
      ],
    })
    const model = buildDeckModel('translation', session)
    expect(model.conditional).toHaveLength(1)
    expect(model.conditional[0]!.detail).toBe('Only once the sourcing agreements are machine-readable.')
  })

  test('a response for another initiative\'s opportunity does not appear here', () => {
    const otherOpportunityId = content.opportunities.find((o) => o.initiativeId === 'sourcing')!.id
    const session = sessionWith({
      responses: [
        { opportunityId: otherOpportunityId, verdict: 'believe', note: '', buildSize: null, materialitySize: null },
      ],
    })
    const model = buildDeckModel('translation', session)
    expect(model.believed).toHaveLength(0)
    expect(model.hasAnyResponses).toBe(false)
  })
})

describe('buildDeckModel — own additions credited', () => {
  test('an own addition is credited to the owner', () => {
    const session = sessionWith({
      additions: [
        {
          id: 'a1',
          initiativeId: 'translation' as InitiativeId,
          stepNumber: 1,
          title: 'A fourth intake channel',
          note: 'Willem raised this during the session, unprompted.',
        },
      ],
    })
    const model = buildDeckModel('translation', session)
    expect(model.additions).toHaveLength(1)
    expect(model.additions[0]!.title).toBe('A fourth intake channel')
    expect(model.additions[0]!.note).toBe('Willem raised this during the session, unprompted.')
    expect(model.ownerCredit).toBe('Willem Klomp')
  })

  test('an addition logged for another initiative does not appear here', () => {
    const session = sessionWith({
      additions: [
        {
          id: 'a1',
          initiativeId: 'sourcing' as InitiativeId,
          stepNumber: 3,
          title: 'Not this deck\'s addition',
          note: '',
        },
      ],
    })
    const model = buildDeckModel('translation', session)
    expect(model.additions).toHaveLength(0)
  })
})

describe('buildDeckModel — business case figures, including residual review effort', () => {
  test('a step with a baseline produces freed and residual figures', () => {
    const session = sessionWith({
      stepInputs: {
        1: {
          fte: 10,
          timeSplit: { waiting: 20, reexplaining: 40, checking: 40 },
          reductions: { reexplaining: 50, checking: 50 },
        },
      },
    })
    const model = buildDeckModel('translation', session)
    expect(model.hasAnyBaseline).toBe(true)
    const step1 = model.stepFigures.find((s) => s.stepNumber === 1)!
    expect(step1.hasBaseline).toBe(true)
    expect(step1.freedFte).toBeCloseTo(4, 5)
    expect(step1.residualReviewFte).toBeGreaterThan(0)
    expect(model.totalFreedFte).toBeCloseTo(4, 5)
    expect(model.totalResidualReviewFte).toBeCloseTo(step1.residualReviewFte, 5)
  })

  test('a step with no recorded input has no baseline, not a zero standing in for one', () => {
    const model = buildDeckModel('sourcing', emptySession())
    for (const step of model.stepFigures) {
      expect(step.hasBaseline).toBe(false)
    }
  })
})
