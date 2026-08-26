import { MANUAL_STEP_DOSSIER_FIELDS, dossierFor, type ManualStep } from './manualStepDossier'

/**
 * THE MANUAL-STEP DOSSIER IS FULLY SPECIFIED AND NO TOOL PRODUCES IT.
 *
 * §6.8 names what has to be in it per step — appropriateness, criticality, a
 * remediation plan, four eyes, audit trail, overrides, sign-off, and an **exit
 * condition**, because manual work is treated as temporary. It is a concrete,
 * testable schema that falls out of nothing, which is exactly why it is worth
 * building: everything else in a lineage dossier can be scraped from a
 * catalogue and this cannot.
 */

const WRITTEN_UP: ManualStep = {
  id: 'reconcile-collateral-revaluation',
  name: 'Apply the year-end revaluation',
  documented: true,
  inputs: ['the market data store'],
  output: 'collateral and security',
  depth: 3,
  rating: 'important',
  critical: true,
}

const NOBODY_WROTE_IT_DOWN: ManualStep = {
  id: 'assemble-portfolio-mi',
  name: 'Assemble the steering pack',
  documented: false,
  inputs: ['five products'],
  output: 'the steering pack',
  depth: 1,
  rating: 'not rated',
  critical: false,
}

describe('the schema', () => {
  test('six headings, and one of them is the exit condition', () => {
    expect(MANUAL_STEP_DOSSIER_FIELDS).toHaveLength(6)
    expect(MANUAL_STEP_DOSSIER_FIELDS.join(' · ')).toMatch(/exit condition/i)
  })

  test('it carries appropriateness, criticality and a remediation plan by name', () => {
    const headings = MANUAL_STEP_DOSSIER_FIELDS.join(' · ')
    expect(headings).toMatch(/appropriate/i)
    expect(headings).toMatch(/criticality/i)
    expect(headings).toMatch(/remediation/i)
  })

  test('every entry fills every heading', () => {
    for (const entry of dossierFor([WRITTEN_UP, NOBODY_WROTE_IT_DOWN])) {
      expect(entry.cells).toHaveLength(MANUAL_STEP_DOSSIER_FIELDS.length)
      for (const cell of entry.cells) expect(cell.trim()).not.toBe('')
    }
  })
})

describe('what each field is allowed to say', () => {
  const of = (step: ManualStep) => dossierFor([step])[0]!

  test('a step nobody wrote down cannot be judged appropriate', () => {
    expect(of(NOBODY_WROTE_IT_DOWN).cells[1]).toMatch(/^No\b/)
    expect(of(WRITTEN_UP).cells[1]).not.toMatch(/^No\b/)
  })

  /** §9: criticality is never computed. What is printed is what the bank rated. */
  test('criticality is the bank’s own rating and is never worked out here', () => {
    expect(of(WRITTEN_UP).cells[2]).toContain('important')
    expect(of(NOBODY_WROTE_IT_DOWN).cells[2]).toMatch(/not rated|nobody/i)
  })

  test('a step nobody wrote down has to be written down before anything else can be done to it', () => {
    expect(of(NOBODY_WROTE_IT_DOWN).cells[3]).toMatch(/write/i)
    expect(of(WRITTEN_UP).cells[3]).not.toMatch(/write/i)
  })

  /**
   * FOUR EYES, AUDIT TRAIL, OVERRIDES AND SIGN-OFF ARE NAMED AND REPORTED AS
   * UNRECORDED, because nothing in this estate holds any of the four for any
   * step — and a column that quietly said nothing would read as a column that
   * had checked.
   */
  test('none of the four controls is claimed for any step', () => {
    for (const entry of dossierFor([WRITTEN_UP, NOBODY_WROTE_IT_DOWN])) {
      expect(entry.cells[4]).toMatch(/none of the four|not recorded/i)
    }
  })

  test('the exit condition names what would have to be true for the step to stop', () => {
    expect(of(WRITTEN_UP).cells[5]).toContain('collateral and security')
    expect(of(WRITTEN_UP).cells[5]).toMatch(/inside the platform/i)
  })
})

/**
 * TRACED IN THE FLOW AND RANKED BY COMPLEXITY AND RELEVANCE — which is what
 * makes a dossier of nine steps a queue somebody can start at the top of,
 * rather than a list.
 */
describe('the ranking', () => {
  test('what the bank rated more critical comes first', () => {
    const ranked = dossierFor([NOBODY_WROTE_IT_DOWN, WRITTEN_UP])
    expect(ranked[0]!.step.id).toBe(WRITTEN_UP.id)
  })

  test('at equal relevance the more complex step comes first', () => {
    const simple: ManualStep = { ...NOBODY_WROTE_IT_DOWN, id: 'simple', inputs: ['one register'], documented: true }
    const tangled: ManualStep = { ...NOBODY_WROTE_IT_DOWN, id: 'tangled', inputs: ['a', 'b', 'c', 'd', 'e'] }

    expect(dossierFor([simple, tangled])[0]!.step.id).toBe('tangled')
  })

  test('and each entry says where in the flow it sits', () => {
    expect(dossierFor([WRITTEN_UP])[0]!.cells[0]).toContain('3')
  })
})
