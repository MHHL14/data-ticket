import { reconcile, reconciliationsFor } from './reconciliation'
import { conflictForTerm } from './conflicts'
import { lineageNodeId } from './lineage'
import { useCasesForAttribute } from '../model/requirements'
import { useCases } from '../model/useCases'
import { periodIndex, CURRENT_PERIOD } from '../model/periods'

/**
 * Where two reports on one term stop agreeing. The point of this derivation is
 * that it names the place rather than the fact — "these two disagree" is an
 * observation anybody can make once the figures fail to tie, and by then the
 * work has already been done twice.
 */
describe('reconcile', () => {
  /**
   * THE DEFAULT-STATUS DIVERGENCE IS AT THE DEFINITION, NOT AT THE DATA.
   *
   * Both figures come out of the same attribute, the same registers and the
   * same delivering entities. What separates them is that the supervisory
   * return counts unlikely-to-pay over a different observation window, and has
   * done since the trigger list was tightened.
   */
  test('AnaCredit and FINREP F 18.00 part company at the definition, with the same data underneath', () => {
    const result = reconcile('default-status', 'anacredit', 'finrep-f18', CURRENT_PERIOD)

    expect(result.ties).toBe(false)
    expect(result.divergences[0]!.where).toBe('the definition')
    expect(result.divergences[0]!.kind).toBe('window')
    expect(result.divergences[0]!.since).toBe('2023-03')

    // Nothing separates them upstream: same registers, and the shared chain
    // carries them.
    expect(result.divergences.some((row) => row.kind === 'source')).toBe(false)
    expect(result.left.sourceIds.slice().sort()).toEqual(result.right.sourceIds.slice().sort())
    expect(result.shared.map((node) => node.id)).toContain(lineageNodeId('source', 'arrears-register'))
  })

  test('a term nobody reads differently reports no divergence at all', () => {
    const result = reconcile('gross-carrying-amount', 'anacredit', 'ifrs9-ecl', CURRENT_PERIOD)

    expect(result.ties).toBe(true)
    expect(result.divergences).toHaveLength(0)
    expect(result.since).toBeNull()
  })

  /**
   * And it only reports a divergence that has already happened. Read as at a
   * month before the trigger list was tightened, the two readings of default
   * status were the same reading.
   */
  test('a deviation not yet applied is not reported as a divergence', () => {
    const before = reconcile('default-status', 'anacredit', 'finrep-f18', '2022-06')
    expect(before.divergences.some((row) => row.where === 'the definition')).toBe(false)
  })

  test('the divergence date is the one the requirements block already shows for the conflict', () => {
    const conflict = conflictForTerm('default-status', CURRENT_PERIOD)!
    const dated = reconciliationsFor('default-status', CURRENT_PERIOD)
      .map((row) => row.since)
      .filter((since): since is string => since !== null)

    expect(dated.length).toBeGreaterThan(0)
    expect(dated.reduce((earliest, since) => (periodIndex(since) < periodIndex(earliest) ? since : earliest))).toBe(
      conflict.since,
    )
  })

  /**
   * A figure struck monthly and a figure struck quarterly do not tie however
   * well the definitions agree, and that is a divergence at the period end
   * rather than at the meaning.
   */
  test('two consumers on different closes diverge at the period end', () => {
    const result = reconcile('default-status', 'anacredit', 'corep-credit', CURRENT_PERIOD)
    expect(result.divergences.some((row) => row.kind === 'period-end')).toBe(true)
  })

  test('how each consumer receives it is reported, and it is not counted as a divergence', () => {
    const result = reconcile('default-status', 'anacredit', 'finrep-f18', CURRENT_PERIOD)

    expect(result.left.builtPath).toBe(true)
    expect(result.right.builtPath).toBe(false)
    expect(result.divergences.every((row) => row.kind !== 'build')).toBe(true)
  })

  test('a consumer that has not asked for the term reports no chain rather than an empty one', () => {
    // Read as at a month early enough that the supervisory return had not yet
    // raised it. Which consumers had is a property of the record rather than
    // something to write down here, so it is asked rather than assumed.
    const early = '2022-01'
    const asking = useCasesForAttribute('default-status', early)
    const absent = useCases.find((useCase) => !asking.includes(useCase.id))!

    expect(absent).toBeDefined()
    const result = reconcile('default-status', asking[0]!, absent.id, early)
    expect(result.bothAsk).toBe(false)
    expect(result.divergences).toHaveLength(0)
  })
})

describe('reconciliationsFor', () => {
  test('every deviating consumer of a term is reconciled against every other consumer of it', () => {
    const rows = reconciliationsFor('default-status', CURRENT_PERIOD)

    expect(rows.length).toBeGreaterThan(0)
    for (const row of rows) {
      expect(row.bothAsk).toBe(true)
      expect(row.left.useCaseId).not.toBe(row.right.useCaseId)
      expect(row.divergences.length).toBeGreaterThan(0)
      for (const divergence of row.divergences) expect(divergence.says.length).toBeGreaterThan(0)
    }
  })

  test('a term nothing deviates on is reconciled against nothing', () => {
    expect(reconciliationsFor('gross-carrying-amount', CURRENT_PERIOD)).toHaveLength(0)
  })
})
