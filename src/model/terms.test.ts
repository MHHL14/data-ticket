import { terms, termById, definitionAt, pendingTerms, approvalLeadTimes } from './terms'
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

describe('definitionAt', () => {
  test('returns the wording that held at the given period', () => {
    const term = termById('unlikely-to-pay')
    const before = definitionAt(term, '2023-02')
    const after = definitionAt(term, '2023-04')
    expect(before).not.toBe(after)
  })

  test('returns the first version for a period before any change', () => {
    const term = termById('unlikely-to-pay')
    expect(definitionAt(term, '2022-01')).toBe(term.versions[0]!.definition)
  })
})

describe('approvalLeadTimes', () => {
  test('reports the months between request and approval for approved terms', () => {
    const leadTimes = approvalLeadTimes()
    expect(leadTimes.length).toBeGreaterThan(0)
    for (const months of leadTimes) {
      expect(months).toBeGreaterThanOrEqual(0)
    }
  })
})
