import { terms, termById, definitionAt, approvedAsAt, existsAsAt, pendingTerms, approvalLeadTimes } from './terms'
import { periodIndex } from './periods'

describe('terms', () => {
  test('every term has at least one version', () => {
    for (const term of terms) {
      expect(term.versions.length).toBeGreaterThan(0)
    }
  })

  test('versions are in chronological order', () => {
    for (const term of terms) {
      const froms = term.versions.map((version) => periodIndex(version.from))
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
})

/**
 * Approval has a date, and a date only means something against another one.
 * "Is this term approved?" is not a question the estate can answer on its
 * own; "was it approved as at March 2023?" is, and it is the question every
 * answer that depends on it has to ask.
 */
describe('approvedAsAt', () => {
  test('a term is not approved before its approval date', () => {
    const term = termById('default-status')
    expect(term.approvedAt).toBe('2022-03')
    expect(approvedAsAt(term, '2022-01')).toBe(false)
    expect(approvedAsAt(term, '2022-02')).toBe(false)
  })

  test('a term is approved from its approval date onwards', () => {
    const term = termById('default-status')
    expect(approvedAsAt(term, '2022-03')).toBe(true)
    expect(approvedAsAt(term, '2026-06')).toBe(true)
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
  test('accounts for every approved term rather than dropping the incoherent ones', () => {
    expect(approvalLeadTimes()).toHaveLength(terms.filter((term) => term.approvedAt !== null).length)
  })

  test('reports the months between request and approval for approved terms', () => {
    const leadTimes = approvalLeadTimes()
    expect(leadTimes.length).toBeGreaterThan(0)
    for (const months of leadTimes) {
      expect(months).toBeGreaterThanOrEqual(0)
    }
  })
})
