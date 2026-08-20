import {
  terms,
  termById,
  definitionAt,
  approvedAsAt,
  existsAsAt,
  inForceAtOpen,
  pendingTerms,
  approvalLeadTimes,
  settledInsideTheRecord,
  type TermOverlay,
} from './terms'
import { IN_FORCE_AT_OPEN, periods, recordIndex } from './periods'

describe('terms', () => {
  test('every term has at least one version', () => {
    for (const term of terms) {
      expect(term.versions.length).toBeGreaterThan(0)
    }
  })

  test('versions are in chronological order', () => {
    for (const term of terms) {
      const froms = term.versions.map((version) => recordIndex(version.from))
      expect([...froms].sort((a, b) => a - b)).toEqual(froms)
    }
  })

  test('the unlikely-to-pay term changed in March 2023', () => {
    const term = termById('unlikely-to-pay')
    expect(term.versions.some((version) => version.from === '2023-03')).toBe(true)
  })

  test('a term awaiting approval has no approval period', () => {
    const pending = pendingTerms()
    expect(pending.length).toBeGreaterThan(0)
    for (const term of pending) {
      expect(term.approvedAt).toBeNull()
    }
  })

  test('the IFRS 9 lifetime PD term is still awaiting approval', () => {
    expect(termById('pd-ifrs9-lifetime').approvedAt).toBeNull()
  })

  test('every term id is unique', () => {
    expect(new Set(terms.map((term) => term.id)).size).toBe(terms.length)
  })

  test('no term is approved before it was requested', () => {
    for (const term of terms) {
      if (term.approvedAt === null) continue
      expect(recordIndex(term.approvedAt)).toBeGreaterThanOrEqual(recordIndex(term.requestedAt))
    }
  })

  test('a term in force at the open was requested before the open too', () => {
    for (const term of terms) {
      if (term.approvedAt !== IN_FORCE_AT_OPEN) continue
      expect(term.requestedAt).toBe(IN_FORCE_AT_OPEN)
    }
  })

  /**
   * A version cannot begin before the term it belongs to. It could, once the
   * request date moved behind the record and the version dates did not: the
   * first wording would then be dated January 2022 for a concept the bank had
   * held for twenty years.
   */
  test('no version begins before the term was requested', () => {
    for (const term of terms) {
      for (const version of term.versions) {
        expect(recordIndex(version.from)).toBeGreaterThanOrEqual(recordIndex(term.requestedAt))
      }
    }
  })
})

/**
 * THE LEXICON DOES NOT START FROM ZERO.
 *
 * Every term used to carry a request and an approval date drawn from inside
 * the 54 months, so at January 2022 the whole lexicon read "In approval" —
 * including gross carrying amount, counterparty sector, days past due and the
 * obligor rating grade, which are concepts a bank has had settled for decades.
 * The screen said data was arriving at 90-odd per cent while nobody had yet
 * agreed what any of it meant. That is the same edge-of-the-record mistake the
 * delivery ramp made about entities that never onboarded: the record begins in
 * January 2022, the bank does not.
 */
describe('the vocabulary that predates the record', () => {
  test('the settled spine is in force in the first month of the record', () => {
    for (const id of ['gross-carrying-amount', 'counterparty-sector', 'days-past-due', 'obligor-rating-grade']) {
      const term = termById(id)
      expect(term.approvedAt).toBe(IN_FORCE_AT_OPEN)
      expect(approvedAsAt(term, '2022-01')).toBe(true)
      expect(existsAsAt(term, '2022-01')).toBe(true)
    }
  })

  /**
   * One deliberate exception. The IFRS 9 lifetime PD is the new term the
   * story needs — the concept the bank is still arguing about — and it has to
   * stay unapproved for the estate to be able to say what an unsettled
   * definition costs.
   */
  test('the one new term the story needs is the only spine term still outside the lexicon', () => {
    const spine = terms.filter((term) => term.basis !== 'Internal data definition standard')
    const notInForce = spine.filter((term) => !inForceAtOpen(term))
    expect(notInForce.map((term) => term.id)).toEqual(['pd-ifrs9-lifetime'])
  })

  /**
   * The proportion is a judgement and it is stated in terms.ts. Both ends of
   * it matter: too few inside the window and the lexicon never visibly grows
   * across the history, too many and January 2022 is the bank inventing its
   * own vocabulary.
   */
  test('most of the lexicon predates the record and a real minority grows inside it', () => {
    const insideTheRecord = terms.filter((term) => !inForceAtOpen(term))
    const share = insideTheRecord.length / terms.length

    expect(share).toBeGreaterThan(0.15)
    expect(share).toBeLessThan(0.35)
  })

  /**
   * The share above counts every term dated inside the window, including the
   * ones still in the queue at the end. What has to be true separately is that
   * a real number of them made it all the way through — a lexicon whose only
   * movement is terms entering the queue has nothing to say about how long
   * agreeing one takes.
   */
  test('a real number of terms were requested and approved within the record', () => {
    expect(settledInsideTheRecord().length).toBeGreaterThan(20)
  })

  test('the lexicon grows month by month rather than arriving whole or arriving late', () => {
    const approvedAt = (period: string) => terms.filter((term) => approvedAsAt(term, period)).length

    expect(approvedAt('2022-01')).toBeGreaterThan(terms.length * 0.6)
    expect(approvedAt('2023-06')).toBeGreaterThan(approvedAt('2022-01'))
    expect(approvedAt('2026-06')).toBeGreaterThan(approvedAt('2023-06'))
  })

  test('the growth is spread across the history rather than bunched into one year', () => {
    const years = new Set(
      terms
        .filter((term) => term.approvedAt !== null && term.approvedAt !== IN_FORCE_AT_OPEN)
        .map((term) => term.approvedAt!.slice(0, 4)),
    )

    expect(years.size).toBeGreaterThanOrEqual(4)
  })

  test('a term still in the approval queue was proposed inside the record, not before it', () => {
    for (const term of pendingTerms()) {
      expect(term.requestedAt).not.toBe(IN_FORCE_AT_OPEN)
      expect(periods).toContain(term.requestedAt)
    }
  })
})

/**
 * Approval has a date, and a date only means something against another one.
 * "Is this term approved?" is not a question the estate can answer on its
 * own; "was it approved as at March 2023?" is, and it is the question every
 * answer that depends on it has to ask.
 */
describe('approvedAsAt', () => {
  /**
   * Named from the model rather than written down here. The terms settled
   * inside the record are generated, so pinning one by id would tie this test
   * to a seed; what has to hold is the rule, on whichever term the lexicon
   * actually settled during the history.
   */
  const settled = settledInsideTheRecord()[0]!

  test('a term is not approved in the month before its approval date', () => {
    const approvedIndex = recordIndex(settled.approvedAt!)
    expect(approvedIndex).toBeGreaterThan(0)
    expect(approvedAsAt(settled, periods[approvedIndex - 1]!)).toBe(false)
  })

  test('a term is approved from its approval date onwards', () => {
    expect(approvedAsAt(settled, settled.approvedAt!)).toBe(true)
    expect(approvedAsAt(settled, '2026-06')).toBe(true)
  })

  /**
   * The other half of the same rule, and the half that carries the story: a
   * term the bank had long before this record opened is approved in every
   * month of it, including the first.
   */
  test('a term in force at the open is approved in the first month of the record', () => {
    const term = termById('gross-carrying-amount')
    expect(approvedAsAt(term, '2022-01')).toBe(true)
  })

  test('a term still awaiting approval is never approved, at any period', () => {
    const term = termById('pd-ifrs9-lifetime')
    expect(approvedAsAt(term, '2026-06')).toBe(false)
  })
})

describe('existsAsAt', () => {
  test('a term requested in 2025 did not exist in 2022', () => {
    const term = termById('pd-ifrs9-lifetime')
    expect(existsAsAt(term, '2022-01')).toBe(false)
    expect(existsAsAt(term, '2025-01')).toBe(true)
  })

  test('a term in force at the open exists in every month of the record', () => {
    const term = termById('days-past-due')
    for (const period of periods) {
      expect(existsAsAt(term, period)).toBe(true)
    }
  })
})

describe('definitionAt', () => {
  test('returns the wording that held at the given period', () => {
    const term = termById('unlikely-to-pay')
    const before = definitionAt(term, '2023-02')
    const after = definitionAt(term, '2023-04')
    expect(before).not.toBe(after)
  })

  test('returns the first version for a period at or after it', () => {
    const term = termById('unlikely-to-pay')
    expect(definitionAt(term, '2022-01')).toBe(term.versions[0]!.definition)
  })

  /**
   * It used to fall back to versions[0] for any earlier period, so a term
   * first requested in January 2025 printed its definition as though it had
   * held in January 2022 — a wording put in the mouth of an estate that had
   * never heard of it. A term that did not exist has no definition, and
   * saying so is the only honest answer.
   */
  test('returns null for a period before the term existed', () => {
    expect(definitionAt(termById('pd-ifrs9-lifetime'), '2022-01')).toBeNull()
  })
})

describe('approvalLeadTimes', () => {
  /**
   * It used to filter negative lead times away. A term approved before it was
   * requested is not a small number to be dropped: it is a broken term, and
   * filtering it hid exactly the class of defect this function is best placed
   * to catch, leaving the lead time computed from whichever terms happened to
   * be coherent.
   */
  test('accounts for every term the record itself approved, rather than dropping the incoherent ones', () => {
    expect(approvalLeadTimes()).toHaveLength(settledInsideTheRecord().length)
  })

  test('reports the months between request and approval for approved terms', () => {
    const leadTimes = approvalLeadTimes()
    expect(leadTimes.length).toBeGreaterThan(0)
    for (const months of leadTimes) {
      expect(months).toBeGreaterThan(0)
    }
  })

  /**
   * A term already in force when the record opens was settled before anybody
   * here started counting, so the months between its request and its approval
   * are not a figure this record holds. Letting the marker into the
   * subtraction would produce a zero for every one of them — the fastest
   * approvals in the lexicon, reported for the terms the lexicon never
   * approved — which drags the average toward nothing and makes the one
   * number this function exists to give a lie.
   */
  test('excludes the terms that were in force before the record opened', () => {
    const inForce = terms.filter((term) => inForceAtOpen(term))
    expect(inForce.length).toBeGreaterThan(0)
    expect(approvalLeadTimes()).toHaveLength(terms.length - inForce.length - pendingTerms().length)
  })
})

/**
 * A visitor's own decisions, laid over the record rather than written into
 * it. The estate ships as it shipped; what somebody decided while looking at
 * it is a second thing read alongside, and these tests pin that the first is
 * never touched by the second.
 */
describe('reading a term under an overlay', () => {
  const APPROVED_IN_2025: TermOverlay = { approvedFrom: { 'pd-ifrs9-lifetime': '2025-06' }, redefinedFrom: {} }

  test('a term the visitor approved reads as approved from that period onward', () => {
    const term = termById('pd-ifrs9-lifetime')

    expect(approvedAsAt(term, '2026-06')).toBe(false)
    expect(approvedAsAt(term, '2026-06', APPROVED_IN_2025)).toBe(true)
  })

  /**
   * An approval taken in June 2025 did not exist in March 2025. A decision
   * that applied backwards through the record would make the period switch
   * meaningless the moment anybody used it.
   */
  test('and as pending before it', () => {
    expect(approvedAsAt(termById('pd-ifrs9-lifetime'), '2025-03', APPROVED_IN_2025)).toBe(false)
  })

  test('an overlay naming nothing leaves every term exactly as the record has it', () => {
    const empty: TermOverlay = { approvedFrom: {}, redefinedFrom: {} }
    for (const term of terms) {
      expect(approvedAsAt(term, '2024-01', empty)).toBe(approvedAsAt(term, '2024-01'))
    }
  })

  test('an adjusted wording holds from the period it was adjusted in, and not before', () => {
    const overlay: TermOverlay = {
      approvedFrom: { 'pd-ifrs9-lifetime': '2025-06' },
      redefinedFrom: { 'pd-ifrs9-lifetime': { from: '2025-06', definition: 'Over the remaining life only.' } },
    }
    const term = termById('pd-ifrs9-lifetime')

    expect(definitionAt(term, '2026-06', overlay)).toBe('Over the remaining life only.')
    expect(definitionAt(term, '2025-03', overlay)).toBe(definitionAt(term, '2025-03'))
  })

  test('leaves the record itself unchanged', () => {
    const before = JSON.stringify(terms)
    approvedAsAt(termById('pd-ifrs9-lifetime'), '2026-06', APPROVED_IN_2025)
    expect(JSON.stringify(terms)).toBe(before)
  })
})
