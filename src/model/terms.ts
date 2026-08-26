import type { Term, TermStatus } from './types'
import { IN_FORCE_AT_OPEN, inForceAsAt, periodIndex, periods, recordIndex, type Period } from './periods'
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
 *
 * A LEXICON DOES NOT START FROM ZERO.
 *
 * Every term below used to carry a request and an approval date drawn from
 * inside the 54 months, which made January 2022 a bank that had never agreed
 * what a gross carrying amount was: the whole list read "In approval" and
 * "Have the data, not the concept", above a coverage column showing 80–90 per
 * cent arriving. Both cannot be true. These seventeen are the bank's settled
 * vocabulary — days past due, default, forbearance, the obligor rating grade —
 * and the bank has had them settled for decades. They are marked
 * IN_FORCE_AT_OPEN: not approved in month one of the record, approved before
 * the record starts, which is a different claim and the true one.
 *
 * One exception, on purpose. The IFRS 9 lifetime PD is the new term the story
 * needs — proposed in January 2025, still in the queue at June 2026 — because
 * an estate that cannot show an unsettled definition cannot show what one
 * costs.
 */

const SPINE: Term[] = [
  {
    id: 'days-past-due',
    name: 'Days past due',
    status: 'in-lexicon',
    basis: 'Regulatory technical standard on the materiality threshold of a credit obligation',
    requestedAt: IN_FORCE_AT_OPEN,
    approvedAt: IN_FORCE_AT_OPEN,
    versions: [
      { from: IN_FORCE_AT_OPEN, definition: 'Days elapsed since the oldest unpaid material obligation fell due.', reason: '' },
    ],
  },
  {
    id: 'default-status',
    name: 'Default status',
    status: 'in-lexicon',
    basis: 'Regulatory article on the definition of default',
    requestedAt: IN_FORCE_AT_OPEN,
    approvedAt: IN_FORCE_AT_OPEN,
    versions: [
      { from: IN_FORCE_AT_OPEN, definition: 'In default when past due beyond the threshold, or judged unlikely to pay.', reason: '' },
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
    requestedAt: IN_FORCE_AT_OPEN,
    approvedAt: IN_FORCE_AT_OPEN,
    versions: [
      { from: IN_FORCE_AT_OPEN, definition: 'Judged unlikely to meet obligations in full without recourse to collateral.', reason: '' },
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
    requestedAt: IN_FORCE_AT_OPEN,
    approvedAt: IN_FORCE_AT_OPEN,
    versions: [
      { from: IN_FORCE_AT_OPEN, definition: 'A concession granted to a counterparty facing financial difficulty.', reason: '' },
    ],
  },
  {
    id: 'gross-carrying-amount',
    name: 'Gross carrying amount',
    status: 'in-lexicon',
    basis: 'Accounting standard on financial instruments',
    requestedAt: IN_FORCE_AT_OPEN,
    approvedAt: IN_FORCE_AT_OPEN,
    versions: [
      { from: IN_FORCE_AT_OPEN, definition: 'Amortised cost before deduction of any loss allowance.', reason: '' },
    ],
  },
  {
    id: 'collateral-value',
    name: 'Collateral value at reporting date',
    status: 'needs-derivation',
    basis: 'Internal collateral valuation policy',
    requestedAt: IN_FORCE_AT_OPEN,
    approvedAt: IN_FORCE_AT_OPEN,
    versions: [
      { from: IN_FORCE_AT_OPEN, definition: 'Most recent appraised value, indexed to the reporting date and capped at the exposure.', reason: '' },
    ],
  },
  {
    id: 'exposure-at-default',
    name: 'Exposure at default',
    status: 'needs-derivation',
    basis: 'Regulatory article on exposure value',
    requestedAt: IN_FORCE_AT_OPEN,
    approvedAt: IN_FORCE_AT_OPEN,
    versions: [
      { from: IN_FORCE_AT_OPEN, definition: 'Expected gross exposure at the moment of default, including drawn and converted undrawn amounts.', reason: '' },
    ],
  },
  {
    id: 'pd-regulatory',
    name: 'PD — regulatory, through-the-cycle',
    status: 'needs-derivation',
    basis: 'Regulatory guidance on PD estimation',
    requestedAt: IN_FORCE_AT_OPEN,
    approvedAt: IN_FORCE_AT_OPEN,
    versions: [
      { from: IN_FORCE_AT_OPEN, definition: 'Long-run average one-year default rate for the rating grade.', reason: '' },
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
    requestedAt: IN_FORCE_AT_OPEN,
    approvedAt: IN_FORCE_AT_OPEN,
    versions: [
      { from: IN_FORCE_AT_OPEN, definition: 'Loss given default calibrated to an economic downturn period.', reason: '' },
    ],
  },
  {
    id: 'ifrs9-stage',
    name: 'IFRS 9 stage',
    status: 'needs-derivation',
    basis: 'Accounting standard on expected credit losses',
    requestedAt: IN_FORCE_AT_OPEN,
    approvedAt: IN_FORCE_AT_OPEN,
    versions: [
      { from: IN_FORCE_AT_OPEN, definition: 'Stage 1, 2 or 3 by significant increase in credit risk and credit impairment.', reason: '' },
    ],
  },
  {
    id: 'obligor-rating-grade',
    name: 'Obligor rating grade',
    status: 'in-lexicon',
    basis: 'Internal rating policy',
    requestedAt: IN_FORCE_AT_OPEN,
    approvedAt: IN_FORCE_AT_OPEN,
    versions: [
      { from: IN_FORCE_AT_OPEN, definition: 'The grade assigned by the approved obligor rating model.', reason: '' },
    ],
  },
  {
    id: 'sme-indicator',
    name: 'SME indicator',
    status: 'needs-derivation',
    basis: 'Regulatory definition of small and medium-sized enterprises',
    requestedAt: IN_FORCE_AT_OPEN,
    approvedAt: IN_FORCE_AT_OPEN,
    versions: [
      { from: IN_FORCE_AT_OPEN, definition: 'Turnover, balance sheet total and headcount below the thresholds, assessed across the whole group.', reason: '' },
    ],
  },
  {
    id: 'counterparty-sector',
    name: 'Counterparty sector',
    status: 'in-lexicon',
    basis: 'Statistical classification of economic activities',
    requestedAt: IN_FORCE_AT_OPEN,
    approvedAt: IN_FORCE_AT_OPEN,
    versions: [
      { from: IN_FORCE_AT_OPEN, definition: 'Economic activity classification of the counterparty.', reason: '' },
    ],
  },
  {
    id: 'non-performing-exposure',
    name: 'Non-performing exposure',
    status: 'in-lexicon',
    basis: 'Implementing standard on forbearance and non-performing exposures',
    requestedAt: IN_FORCE_AT_OPEN,
    approvedAt: IN_FORCE_AT_OPEN,
    versions: [
      { from: IN_FORCE_AT_OPEN, definition: 'Exposure meeting the default or impairment criteria, until the cure period has elapsed.', reason: '' },
    ],
  },
  {
    id: 'group-structure',
    name: 'Group structure',
    status: 'needs-derivation',
    basis: 'Regulatory definition of a group of connected clients',
    requestedAt: IN_FORCE_AT_OPEN,
    approvedAt: IN_FORCE_AT_OPEN,
    versions: [
      { from: IN_FORCE_AT_OPEN, definition: 'The set of counterparties linked by control or economic dependence.', reason: '' },
    ],
  },
  {
    id: 'country-of-risk',
    name: 'Country of risk',
    status: 'in-lexicon',
    basis: 'Internal country risk policy',
    requestedAt: IN_FORCE_AT_OPEN,
    approvedAt: IN_FORCE_AT_OPEN,
    versions: [
      { from: IN_FORCE_AT_OPEN, definition: 'The country whose economic conditions primarily drive repayment.', reason: '' },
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

/**
 * HOW MUCH OF THE TAIL PREDATES THE RECORD, AND WHY IT IS NOT ALL OF IT.
 *
 * Two rules, and only the second is a judgement.
 *
 * A term whose status is 'new-term' is dated inside the record, always. The
 * label is the claim: a term the lexicon itself calls new cannot also have
 * been in force before this record opened, and marking one both ways would put
 * a contradiction on the row rather than in the model.
 *
 * Of the rest — the settled vocabulary — roughly one in seven is dated inside
 * the record and the other six were already in force at the open. That
 * proportion is wrong in two opposite directions.
 *
 * Too low and the lexicon is a fixed list. A bank's vocabulary genuinely does
 * grow — new products, new reports, new supervisory asks — and an environment
 * whose lexicon is identical in January 2022 and June 2026 has nothing to say
 * about how long agreeing a term takes, which is the figure this whole
 * argument turns on.
 *
 * Too high and January 2022 is a bank that has never defined anything, which
 * is where this started: 192 terms all reading "In approval" in the first
 * month, above a coverage column reading 90 per cent.
 *
 * The two together put about a fifth of the lexicon inside the record: four
 * out of five terms are already settled in the first month, twenty-seven are
 * requested and approved across the 54, and fourteen are still in the queue at
 * the end. Both halves of the story survive — the bank has a vocabulary, and
 * it is still adding to it — and none of those three figures is written down
 * anywhere: they are what the two rules above produce, and they are counted
 * wherever they are shown.
 */
const SETTLED_VOCABULARY_DATED_INSIDE = 0.15

/**
 * Requests are drawn from the first two thirds of the record so that approval,
 * which follows up to a year later, still lands inside it. A term requested in
 * month 52 and approved in month 64 would be a term the record cannot finish
 * telling the story of — it would read as pending at the last period, which is
 * a claim about the approval queue rather than about the draw.
 */
const LAST_REQUEST_INDEX = 36
const MAX_APPROVAL_MONTHS = 14

function buildTail(): Term[] {
  const rng = createRng('lexicon-tail')
  /**
   * Dates draw from their own generator. Adding a draw to the loop below would
   * shift every later draw in it, which silently re-rolls the status of a
   * hundred and seventy-five terms — and with it which attributes are derived,
   * since attributes.ts reads that status. A change to when terms were settled
   * should change when terms were settled.
   */
  const dateRng = createRng('lexicon-tail-dates')
  const result: Term[] = []

  for (const subject of TAIL_SUBJECTS) {
    for (const qualifier of TAIL_QUALIFIERS) {
      const name = `${subject.charAt(0).toUpperCase()}${subject.slice(1)}${qualifier}`
      const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
      // Every iteration draws the same values in the same order, whatever
      // branch it ends up taking. Drawing conditionally would make the number of
      // draws depend on the branch, which couples each term's status to the
      // previous term's — and pulls the split off the ratio it aims at.
      const roll = rng()
      const requestedIndex = int(rng, 40)
      const stillPending = chance(rng, 0.4)
      const approvalMonth = int(rng, 12)
      const drawnInsideTheRecord = chance(dateRng, SETTLED_VOCABULARY_DATED_INSIDE)
      const requestedIn = int(dateRng, LAST_REQUEST_INDEX)
      const approvalMonths = 1 + int(dateRng, MAX_APPROVAL_MONTHS)

      const status: TermStatus = roll < 0.5 ? 'in-lexicon' : roll < 0.8 ? 'needs-derivation' : 'new-term'
      const pending = status === 'new-term' && stillPending

      /**
       * A new term is new, and one still sitting in the approval queue was
       * proposed by somebody inside this record. Either marked in force before
       * the record opened would be two contradictory claims about one term:
       * settled before anybody started counting, and either brand new or never
       * settled at all.
       */
      const insideTheRecord = status === 'new-term' || drawnInsideTheRecord

      // requestedIndex and approvalMonth survive as the seed of the in-window
      // dates rather than being drawn again, so the terms that move inside the
      // record are still spread by the same generator that used to place them.
      const requestedAt = insideTheRecord
        ? periods[(requestedIn + requestedIndex + approvalMonth) % LAST_REQUEST_INDEX]!
        : IN_FORCE_AT_OPEN
      const approvedAt = pending
        ? null
        : insideTheRecord
          ? periods[recordIndex(requestedAt) + approvalMonths]!
          : IN_FORCE_AT_OPEN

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

/**
 * WHETHER THIS TERM IS MEASURED ON AN ACCOUNTING FRAMEWORK AT ALL.
 *
 * Read off the basis the definition rests on, because that is where it is
 * already recorded: a term whose wording comes out of an accounting standard is
 * a measure, and one whose wording comes out of a regulation or an internal
 * policy is a classification, a flag or a count. The distinction matters
 * exactly once — when the bank says which framework it reports on — and a term
 * that rests on a standard the bank does not use is a term the mapping agent
 * cannot propose without somebody looking at it.
 *
 * A predicate rather than a field, so that adding a term with an accounting
 * basis puts it on the right side of this without anybody remembering to.
 */
export function measuredOnAnAccountingFramework(term: Term): boolean {
  return term.basis.toLowerCase().startsWith('accounting standard')
}

export function termById(id: string): Term {
  const term = findTerm(id)
  if (!term) throw new Error(`Unknown term: ${id}`)
  return term
}

/**
 * The same lookup for a caller holding an id that may name nothing — an
 * attribute carrying no term, above all, which is the orphan case the estate
 * models on purpose. The null-returning variant every other register here
 * already has, so that *this element realises no term* can be answered rather
 * than thrown.
 */
export function findTerm(id: string): Term | null {
  return terms.find((candidate) => candidate.id === id) ?? null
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
  return inForceAsAt(term.requestedAt, period)
}

/**
 * Whether the term was already settled when the record opened — the bank's
 * existing vocabulary, as opposed to what it agreed during these 54 months.
 *
 * Nothing about it is derivable from a date, which is the point: a term in
 * force at the open has no date to derive it from, and the two questions
 * "was this approved by March 2023" and "did this record ever approve it"
 * have different answers for exactly these terms.
 */
export function inForceAtOpen(term: Term): boolean {
  return term.requestedAt === IN_FORCE_AT_OPEN
}

/** The terms this record itself saw requested and approved. */
export function settledInsideTheRecord(): Term[] {
  return terms.filter((term) => !inForceAtOpen(term) && term.approvedAt !== null)
}

/**
 * HOW A VISITOR'S OWN DECISIONS REACH A TERM, WITHOUT BEING WRITTEN INTO ONE.
 *
 * A decision is an overlay, never a mutation. The record above ships as it
 * ships — the same seventeen settled terms and the same tail, byte for byte,
 * in every session — and what somebody decided while looking at it is a
 * second, smaller thing read *alongside* it. That is the only arrangement in
 * which "reset environment" can be a single line rather than a reload, and in
 * which two visitors on one shared link cannot corrupt each other's estate.
 *
 * It is threaded as an argument rather than held in a module variable, which
 * is the whole difference: a mutable global read by these functions would make
 * them impure, and every figure in this environment is counted by calling
 * them. A function whose answer depends on when you called it is exactly what
 * "counted, never stored" was meant to rule out.
 *
 * Both maps are keyed by term id and both carry the period the decision was
 * taken in, because an approval that applied backwards through the record
 * would make the period switch meaningless the moment anybody used it.
 *
 * Assembled from a session in `derive/withSession.ts`; nothing in this module
 * knows what a session is.
 */
export interface TermOverlay {
  /** The period from which this visitor approved the term. */
  approvedFrom: Record<string, Period>
  /** A wording this visitor adjusted, in force from the period they adjusted it in. */
  redefinedFrom: Record<string, { from: Period; definition: string }>
}

/**
 * Whether the term was approved as at the period — not whether it is
 * approved today.
 *
 * Approval carries a date and the date is the point. A term approved in
 * September 2022 was pending in March 2022, and every answer resting on it
 * has to say so, or the period switch is a filter on percentages wearing the
 * costume of a recomputation.
 *
 * The overlay is asked second and can only ever add: a visitor approving a
 * term brings its approval forward in their session, and nobody can un-approve
 * what the record already settled — rejecting a proposal leaves the term
 * exactly where it was, which is what a rejection means.
 */
export function approvedAsAt(term: Term, period: Period, overlay?: TermOverlay): boolean {
  if (term.approvedAt !== null && inForceAsAt(term.approvedAt, period)) return true

  const decided = overlay?.approvedFrom[term.id]
  return decided !== undefined && inForceAsAt(decided, period)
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
export function definitionAt(term: Term, period: Period, overlay?: TermOverlay): string | null {
  const now = periodIndex(period)
  if (!existsAsAt(term, period)) return null

  let current = term.versions[0]!
  for (const version of term.versions) {
    if (recordIndex(version.from) <= now) current = version
  }

  /*
    A wording the visitor adjusted is the newest version there is, and it holds
    from the month they adjusted it — not before. Reading it back over the
    earlier periods would put words into the mouth of a definition that was
    still being argued about, which is the failure this function already
    refuses for the record's own versions.
  */
  const adjusted = overlay?.redefinedFrom[term.id]
  if (adjusted !== undefined && recordIndex(adjusted.from) <= now) return adjusted.definition

  return current.definition
}

export function pendingTerms(): Term[] {
  return terms.filter((term) => term.approvedAt === null)
}

/**
 * Months between request and approval, for every term this record approved.
 *
 * A negative lead time is a term approved before anybody asked for it, which
 * is not a small number to be dropped — it is a broken term, and every figure
 * resting on it is wrong in ways nothing else would surface. This used to
 * filter those out, which hid the class of defect it was best placed to
 * catch: the lead time would simply have been computed from the terms that
 * happened to be coherent. It refuses instead, and names the term.
 *
 * The terms in force when the record opened are excluded, and excluded here
 * rather than allowed to fall out of the arithmetic. Both their dates resolve
 * to the first period, so the subtraction would give each of them a lead time
 * of zero: a hundred and fifty instant approvals, reported for the only terms
 * this record never approved, dragging the average toward nothing. A figure
 * the record does not hold has to be absent, not zero.
 */
export function approvalLeadTimes(): number[] {
  return settledInsideTheRecord().map((term) => {
    const months = recordIndex(term.approvedAt!) - recordIndex(term.requestedAt)
    if (months < 0) {
      throw new Error(`${term.id} was approved in ${term.approvedAt} but not requested until ${term.requestedAt}`)
    }
    return months
  })
}
