import type { Term, TermStatus } from './types'
import { periodIndex, type Period } from './periods'
import { chance, createRng, int } from './rng'

/**
 * A term carries a history of versions, not a single definition, because two
 * things depend entirely on knowing which wording held when. First, dating
 * drift: when two reports disagree on a number, the question is never just
 * "which definition is right" but "since when have they disagreed" — and that
 * only has an answer if every change is dated. Second, reproducing a past
 * figure: recomputing a number for March 2023 means recomputing it with the
 * definition that held in March 2023, not the one that holds today. A term
 * without versions can state what it means now; it cannot say what it meant
 * then, and that is the difference between a lexicon and an audit trail.
 */

const SPINE: Term[] = [
  {
    id: 'days-past-due',
    name: 'Days past due',
    status: 'in-lexicon',
    basis: 'Regulatory technical standard on the materiality threshold of a credit obligation',
    requestedAt: '2022-01',
    approvedAt: '2022-02',
    versions: [
      { from: '2022-01', definition: 'Days elapsed since the oldest unpaid material obligation fell due.', reason: '' },
    ],
  },
  {
    id: 'default-status',
    name: 'Default status',
    status: 'in-lexicon',
    basis: 'Regulatory article on the definition of default',
    requestedAt: '2022-01',
    approvedAt: '2022-03',
    versions: [
      { from: '2022-01', definition: 'In default when past due beyond the threshold, or judged unlikely to pay.', reason: '' },
      {
        from: '2023-03',
        definition: 'In default when past due beyond the threshold, or judged unlikely to pay under the tightened trigger list, held until the return period elapses.',
        reason: 'Unlikely-to-pay trigger list tightened; return criterion made explicit.',
      },
    ],
  },
  {
    id: 'unlikely-to-pay',
    name: 'Unlikely to pay',
    status: 'in-lexicon',
    basis: 'Regulatory guidance on the application of the definition of default',
    requestedAt: '2022-01',
    approvedAt: '2022-04',
    versions: [
      { from: '2022-01', definition: 'Judged unlikely to meet obligations in full without recourse to collateral.', reason: '' },
      {
        from: '2023-03',
        definition: 'Judged unlikely to meet obligations in full without recourse to collateral, assessed against an explicit trigger list and a fixed observation window.',
        reason: 'Trigger list made explicit and the observation window fixed. This is where the two reports begin to diverge.',
      },
    ],
  },
  {
    id: 'forbearance',
    name: 'Forbearance status',
    status: 'in-lexicon',
    basis: 'Implementing standard on forbearance and non-performing exposures',
    requestedAt: '2022-01',
    approvedAt: '2022-05',
    versions: [
      { from: '2022-01', definition: 'A concession granted to a counterparty facing financial difficulty.', reason: '' },
    ],
  },
  {
    id: 'gross-carrying-amount',
    name: 'Gross carrying amount',
    status: 'in-lexicon',
    basis: 'Accounting standard on financial instruments',
    requestedAt: '2022-01',
    approvedAt: '2022-02',
    versions: [
      { from: '2022-01', definition: 'Amortised cost before deduction of any loss allowance.', reason: '' },
    ],
  },
  {
    id: 'collateral-value',
    name: 'Collateral value at reporting date',
    status: 'needs-derivation',
    basis: 'Internal collateral valuation policy',
    requestedAt: '2022-02',
    approvedAt: '2022-06',
    versions: [
      { from: '2022-02', definition: 'Most recent appraised value, indexed to the reporting date and capped at the exposure.', reason: '' },
    ],
  },
  {
    id: 'exposure-at-default',
    name: 'Exposure at default',
    status: 'needs-derivation',
    basis: 'Regulatory article on exposure value',
    requestedAt: '2022-02',
    approvedAt: '2022-07',
    versions: [
      { from: '2022-02', definition: 'Expected gross exposure at the moment of default, including drawn and converted undrawn amounts.', reason: '' },
    ],
  },
  {
    id: 'pd-regulatory',
    name: 'PD — regulatory, through-the-cycle',
    status: 'needs-derivation',
    basis: 'Regulatory guidance on PD estimation',
    requestedAt: '2022-02',
    approvedAt: '2022-09',
    versions: [
      { from: '2022-02', definition: 'Long-run average one-year default rate for the rating grade.', reason: '' },
    ],
  },
  {
    id: 'pd-ifrs9-lifetime',
    name: 'PD — IFRS 9 lifetime, point-in-time',
    status: 'new-term',
    basis: 'Accounting standard on expected credit losses',
    requestedAt: '2025-01',
    approvedAt: null,
    versions: [
      { from: '2025-01', definition: 'Point-in-time default probability over the remaining life, conditioned on forward-looking scenarios.', reason: '' },
    ],
  },
  {
    id: 'lgd-downturn',
    name: 'LGD — downturn',
    status: 'needs-derivation',
    basis: 'Regulatory guidance on downturn LGD estimation',
    requestedAt: '2022-03',
    approvedAt: '2022-11',
    versions: [
      { from: '2022-03', definition: 'Loss given default calibrated to an economic downturn period.', reason: '' },
    ],
  },
  {
    id: 'ifrs9-stage',
    name: 'IFRS 9 stage',
    status: 'needs-derivation',
    basis: 'Accounting standard on expected credit losses',
    requestedAt: '2022-03',
    approvedAt: '2022-08',
    versions: [
      { from: '2022-03', definition: 'Stage 1, 2 or 3 by significant increase in credit risk and credit impairment.', reason: '' },
    ],
  },
  {
    id: 'obligor-rating-grade',
    name: 'Obligor rating grade',
    status: 'in-lexicon',
    basis: 'Internal rating policy',
    requestedAt: '2022-01',
    approvedAt: '2022-03',
    versions: [
      { from: '2022-01', definition: 'The grade assigned by the approved obligor rating model.', reason: '' },
    ],
  },
  {
    id: 'sme-indicator',
    name: 'SME indicator',
    status: 'needs-derivation',
    basis: 'Regulatory definition of small and medium-sized enterprises',
    requestedAt: '2022-04',
    approvedAt: '2023-02',
    versions: [
      { from: '2022-04', definition: 'Turnover, balance sheet total and headcount below the thresholds, assessed across the whole group.', reason: '' },
    ],
  },
  {
    id: 'counterparty-sector',
    name: 'Counterparty sector',
    status: 'in-lexicon',
    basis: 'Statistical classification of economic activities',
    requestedAt: '2022-01',
    approvedAt: '2022-02',
    versions: [
      { from: '2022-01', definition: 'Economic activity classification of the counterparty.', reason: '' },
    ],
  },
  {
    id: 'non-performing-exposure',
    name: 'Non-performing exposure',
    status: 'in-lexicon',
    basis: 'Implementing standard on forbearance and non-performing exposures',
    requestedAt: '2022-01',
    approvedAt: '2022-05',
    versions: [
      { from: '2022-01', definition: 'Exposure meeting the default or impairment criteria, until the cure period has elapsed.', reason: '' },
    ],
  },
  {
    id: 'group-structure',
    name: 'Group structure',
    status: 'needs-derivation',
    basis: 'Regulatory definition of a group of connected clients',
    requestedAt: '2022-05',
    approvedAt: '2023-04',
    versions: [
      { from: '2022-05', definition: 'The set of counterparties linked by control or economic dependence.', reason: '' },
    ],
  },
  {
    id: 'country-of-risk',
    name: 'Country of risk',
    status: 'in-lexicon',
    basis: 'Internal country risk policy',
    requestedAt: '2022-01',
    approvedAt: '2022-04',
    versions: [
      { from: '2022-01', definition: 'The country whose economic conditions primarily drive repayment.', reason: '' },
    ],
  },
]

const TAIL_SUBJECTS = [
  'interest rate', 'maturity date', 'origination date', 'currency', 'commitment amount',
  'accrued interest', 'impairment allowance', 'write-off amount', 'recovery amount', 'guarantee coverage',
  'property type', 'loan to value', 'debt service coverage', 'tenancy status', 'valuation date',
  'legal form', 'enterprise size', 'annual turnover', 'balance sheet total', 'employee count',
  'instrument type', 'amortisation type', 'payment frequency', 'settlement date', 'syndication share',
  'protection type', 'protection value', 'protection provider', 'seniority', 'subordination level',
  'scenario identifier', 'macro factor', 'observation window', 'cure indicator', 'watchlist flag',
]

const TAIL_QUALIFIERS = ['', ' at reporting date', ' at origination', ' — reported', ' — adjusted']

function buildTail(): Term[] {
  const rng = createRng('lexicon-tail')
  const result: Term[] = []

  for (const subject of TAIL_SUBJECTS) {
    for (const qualifier of TAIL_QUALIFIERS) {
      const name = `${subject.charAt(0).toUpperCase()}${subject.slice(1)}${qualifier}`
      const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
      // Every iteration draws the same four values in the same order, whatever
      // branch it ends up taking. Drawing conditionally would make the number of
      // draws depend on the branch, which couples each term's status to the
      // previous term's — and pulls the split off the ratio it aims at.
      const roll = rng()
      const requestedIndex = int(rng, 40)
      const stillPending = chance(rng, 0.4)
      const approvalMonth = int(rng, 12)

      const status: TermStatus = roll < 0.5 ? 'in-lexicon' : roll < 0.8 ? 'needs-derivation' : 'new-term'
      const requestedAt = `2022-${String(1 + (requestedIndex % 12)).padStart(2, '0')}`
      const approvedAt =
        status === 'new-term' && stillPending ? null : `2023-${String(1 + approvalMonth).padStart(2, '0')}`

      result.push({
        id,
        name,
        status,
        basis: 'Internal data definition standard',
        requestedAt,
        approvedAt,
        versions: [{ from: requestedAt, definition: `${name}, as defined in the internal data definition standard.`, reason: '' }],
      })
    }
  }

  return result
}

const TAIL = buildTail()

const spineIds = new Set(SPINE.map((term) => term.id))
const collidingTailIds = TAIL.filter((term) => spineIds.has(term.id)).map((term) => term.id)
if (collidingTailIds.length > 0) {
  throw new Error(`Tail term id(s) collide with the spine: ${collidingTailIds.join(', ')}`)
}

export const terms: readonly Term[] = [...SPINE, ...TAIL]

export function termById(id: string): Term {
  const term = terms.find((candidate) => candidate.id === id)
  if (!term) throw new Error(`Unknown term: ${id}`)
  return term
}

/**
 * Whether the term existed at all as at the period.
 *
 * A term is requested before it is anything else, so that is where it starts.
 * Everything that reads a term has to ask this first: a lexicon that answers
 * for periods before it had heard of the concept is not a lexicon, it is a
 * spreadsheet with dates on it.
 */
export function existsAsAt(term: Term, period: Period): boolean {
  return periodIndex(period) >= periodIndex(term.requestedAt)
}

/**
 * Whether the term was approved as at the period — not whether it is
 * approved today.
 *
 * Approval carries a date and the date is the point. A term approved in
 * September 2022 was pending in March 2022, and every answer resting on it
 * has to say so, or the period switch is a filter on percentages wearing the
 * costume of a recomputation.
 */
export function approvedAsAt(term: Term, period: Period): boolean {
  return term.approvedAt !== null && periodIndex(term.approvedAt) <= periodIndex(period)
}

/**
 * The wording that held at the given period — the basis of reproducibility —
 * or null for a period before the term existed.
 *
 * It used to fall back to versions[0] for any earlier period, which put the
 * definition of a term first requested in January 2025 into the mouth of the
 * estate as at January 2022. A term that did not exist has no definition, and
 * a null the caller has to handle is the only way to stop that wording
 * reaching a screen.
 */
export function definitionAt(term: Term, period: Period): string | null {
  const now = periodIndex(period)
  if (!existsAsAt(term, period)) return null

  let current = term.versions[0]!
  for (const version of term.versions) {
    if (periodIndex(version.from) <= now) current = version
  }

  return current.definition
}

export function pendingTerms(): Term[] {
  return terms.filter((term) => term.approvedAt === null)
}

/**
 * Months between request and approval, for every term that was approved.
 *
 * A negative lead time is a term approved before anybody asked for it, which
 * is not a small number to be dropped — it is a broken term, and every figure
 * resting on it is wrong in ways nothing else would surface. This used to
 * filter those out, which hid the class of defect it was best placed to
 * catch: the lead time would simply have been computed from the terms that
 * happened to be coherent. It refuses instead, and names the term.
 */
export function approvalLeadTimes(): number[] {
  return terms
    .filter((term) => term.approvedAt !== null)
    .map((term) => {
      const months = periodIndex(term.approvedAt!) - periodIndex(term.requestedAt)
      if (months < 0) {
        throw new Error(`${term.id} was approved in ${term.approvedAt} but not requested until ${term.requestedAt}`)
      }
      return months
    })
}
