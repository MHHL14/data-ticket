import {
  ISSUE_REGISTER_FIELDS,
  entryFor,
  registerCells,
  remediationAndEscalation,
  severityOf,
  type Shortcoming,
} from './issueRegister'

/**
 * THE REGISTER HAS SIX FIELDS, NOT FIVE, AND THE SIXTH IS THE ONE EVERY TOOL
 * LEAVES OUT.
 *
 * A deadline is a promise; a date of effective remediation **with the evidence
 * for it** is the thing a supervisor asks for and nobody keeps. The rest of
 * what is pinned here is §6.7's own: it covers issues *and limitations*, a
 * limitation is permanent and is never resolved, and the severity of a
 * shortcoming does not depend on whether anything went wrong because of it.
 */

const CONTEXT = {
  signatory: 'the head of regulatory reporting',
  rating: 'important' as const,
  materiality: 1_000_000,
  unit: 'EUR',
  attestation: 'quarterly' as const,
}

const DEVIATED: Shortcoming = {
  kind: 'deviation',
  what: 'the completeness check failed at two books',
  records: { failing: 4_200, read: 1_900_000 },
  untestable: 0,
  remediatedIn: null,
}

describe('the six fields', () => {
  test('there are six of them, and the sixth carries its evidence', () => {
    expect(ISSUE_REGISTER_FIELDS).toHaveLength(6)
    expect(ISSUE_REGISTER_FIELDS[5]).toMatch(/evidence/i)
  })

  test('every entry fills exactly those six', () => {
    for (const kind of ['design', 'deviation', 'untestable'] as const) {
      const entry = entryFor({ ...DEVIATED, kind }, CONTEXT)
      expect(registerCells(entry), kind).toHaveLength(ISSUE_REGISTER_FIELDS.length)
      for (const cell of registerCells(entry)) expect(cell.trim(), kind).not.toBe('')
    }
  })
})

describe('issues and limitations are not the same thing', () => {
  test('an item nobody could test at a close that has passed is a limitation, not an issue', () => {
    expect(entryFor({ ...DEVIATED, kind: 'untestable', untestable: 3 }, CONTEXT).kind).toBe('limitation')
    expect(entryFor(DEVIATED, CONTEXT).kind).toBe('issue')
  })

  test('a limitation carries no deadline and is never resolved', () => {
    const entry = entryFor({ ...DEVIATED, kind: 'untestable', untestable: 3 }, CONTEXT)
    expect(entry.deadline).toMatch(/not remediated|no deadline|never/i)
    expect(entry.remediated).toMatch(/never/i)
  })

  test('an issue carries a deadline the framework’s own cadence gives it', () => {
    expect(entryFor(DEVIATED, CONTEXT).deadline).toMatch(/quarterly/i)
    expect(entryFor(DEVIATED, { ...CONTEXT, attestation: 'annual' }).deadline).toMatch(/annual/i)
  })

  test('a date of effective remediation is only ever written where the record evidences one', () => {
    expect(entryFor(DEVIATED, CONTEXT).remediated).toMatch(/not evidenced/i)

    const closed = entryFor(
      { ...DEVIATED, remediatedIn: { period: 'January 2025', evidence: 'the same check passed at the same book' } },
      CONTEXT,
    )
    expect(closed.remediated).toContain('January 2025')
    expect(closed.remediated).toContain('the same check passed at the same book')
  })
})

/**
 * THE SEVERITY OF A SHORTCOMING DOES NOT DEPEND ON WHETHER ANYTHING WENT
 * WRONG. It is the rule every quality dashboard breaks by sorting on the
 * failure count, and it is why `severityOf` is handed nothing about outcomes.
 */
describe('severity', () => {
  test('it does not move with how many records failed', () => {
    const light = entryFor({ ...DEVIATED, records: { failing: 1, read: 1_900_000 } }, CONTEXT)
    const heavy = entryFor({ ...DEVIATED, records: { failing: 900_000, read: 1_900_000 } }, CONTEXT)
    expect(light.severity).toBe(heavy.severity)
  })

  test('it moves with what this bank rated the element, which is the judgement it did make', () => {
    expect(severityOf({ untestable: false, rating: 'important' })).not.toBe(
      severityOf({ untestable: false, rating: 'unimportant' }),
    )
  })

  test('an item nobody could test is the more serious of the two, at the same rating', () => {
    expect(severityOf({ untestable: true, rating: 'important' })).toBe('high')
    expect(severityOf({ untestable: false, rating: 'important' })).toBe('medium')
  })
})

/**
 * AND THE FOURTH FIELD, WHICH §6.7 KEYS TO MATERIALITY AND THIS ESTATE CANNOT.
 *
 * The impact it can count is records; the line this bank registered is euro;
 * nothing here converts one to the other. The screen says that rather than
 * inventing a rate, and routes on the criticality the bank did register.
 */
describe('remediation and escalation', () => {
  const routed = remediationAndEscalation({ ...CONTEXT })

  test('remediation sits with the role that signs, named', () => {
    expect(routed.says).toContain('the head of regulatory reporting')
  })

  test('it names the line this bank registered rather than passing over it', () => {
    expect(routed.detail).toMatch(/1,000,000|1000000/)
    expect(routed.detail).toMatch(/EUR|euro/i)
  })

  test('it says the impact it can count is in records and that nothing converts the two', () => {
    expect(routed.detail).toMatch(/records/i)
    expect(routed.detail).toMatch(/convert/i)
  })

  test('what it routes on instead is the criticality, and that moves the answer', () => {
    expect(remediationAndEscalation({ ...CONTEXT, rating: 'critical' }).escalates).toBe(true)
    expect(remediationAndEscalation({ ...CONTEXT, rating: 'unimportant' }).escalates).toBe(false)
  })

  test('a bank that registered no line at all is told so rather than given a default one', () => {
    expect(remediationAndEscalation({ ...CONTEXT, materiality: null }).detail).toMatch(/registered no materiality line/i)
  })

  test('the impact field says what it is counted in', () => {
    expect(entryFor(DEVIATED, CONTEXT).impact).toMatch(/records/i)
  })
})
