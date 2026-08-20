import type { DefinitionVariant } from './types'

/**
 * A consumer asking for a term on its own terms. Deviating is often
 * unavoidable — one regulation says one thing and another says another —
 * so the point is not to prevent it but to make it visible. Today a
 * deviation is recorded nowhere, which is why it surfaces only when two
 * figures fail to reconcile. A conflict belongs to a *term*, not to a
 * variant, which is why nine terms carry ten variants below: default
 * status draws two deviating readings on its own.
 *
 * Every deviation is dated, and the dates are not decoration. Without them
 * the environment can only report all nine conflicts as having existed since
 * the beginning of time, which is both false and the weaker statement:
 * "these two disagree" is an observation, "they have disagreed since the
 * trigger list was tightened in March 2023" is a cause. The dates below sit
 * on the estate's own scars — the September 2022 lexicon migration, the
 * March 2023 tightening of the unlikely-to-pay criterion, the Q4 collateral
 * revaluation, and the January 2025 IFRS 9 model recalibration — so that
 * clicking through from a conflict lands on the change that caused it. None
 * predates the first version of the term it deviates from, because a reading
 * cannot depart from a definition that did not yet exist.
 *
 * Every deviation also says which of four things it departs in — see
 * `DefinitionDifference`. The sentence is for a reader; the type is for the
 * reconciliation, which has to say whether two reports part company at the
 * meaning, at the window, at the population or at the close, and must not be
 * deciding that by reading the sentence.
 */

export const definitionVariants: DefinitionVariant[] = [
  {
    termId: 'default-status',
    useCaseId: 'finrep-f18',
    definition: 'Unlikely-to-pay counted over a different observation window than the statistical return.',
    deviation: 'Observation window differs',
    differsIn: 'window',
    // The March 2023 tightening. The statistical return took the new trigger
    // list and the supervisory return kept its own window: this is the
    // reconciliation difference the estate is built around.
    since: '2023-03',
  },
  {
    termId: 'default-status',
    useCaseId: 'ifrs9-ecl',
    definition: 'Stage 3 trigger, overlapping with but not identical to the regulatory default definition.',
    deviation: 'Trigger overlaps but is not identical',
    differsIn: 'definition',
    // The January 2025 model recalibration, which re-cut the stage 3 trigger
    // and left it overlapping the regulatory definition rather than matching it.
    since: '2025-01',
  },
  {
    termId: 'unlikely-to-pay',
    useCaseId: 'credit-risk-mi',
    definition: 'Internal watchlist definition, wider than the regulatory trigger list.',
    deviation: 'Trigger list is wider',
    differsIn: 'population',
    // Same March 2023 change from the other side: the regulatory list was
    // tightened and the internal watchlist was deliberately left wide.
    since: '2023-03',
  },
  {
    termId: 'pd-regulatory',
    useCaseId: 'ifrs9-ecl',
    definition: 'Point-in-time rather than through-the-cycle, over the remaining life.',
    deviation: 'Horizon and conditioning differ',
    differsIn: 'window',
    since: '2025-01',
  },
  {
    termId: 'lgd-downturn',
    useCaseId: 'ifrs9-ecl',
    definition: 'Best estimate rather than downturn-calibrated.',
    deviation: 'Estimation basis differs',
    differsIn: 'definition',
    since: '2025-01',
  },
  {
    termId: 'exposure-at-default',
    useCaseId: 'cre-loan-tape',
    definition: 'Drawn balance only; undrawn commitments excluded by contract.',
    deviation: 'Scope of off-balance amounts differs',
    differsIn: 'population',
    // The September 2022 lexicon migration rewrote the term; the loan tape
    // kept the contractual reading it was already delivering against.
    since: '2022-09',
  },
  {
    termId: 'non-performing-exposure',
    useCaseId: 'credit-risk-mi',
    definition: 'Cure period shortened for internal steering purposes.',
    deviation: 'Cure period differs',
    differsIn: 'period-end',
    since: '2023-06',
  },
  {
    termId: 'sme-indicator',
    useCaseId: 'corep-credit',
    definition: 'Thresholds applied at obligor level rather than across the whole group.',
    deviation: 'Threshold basis differs',
    differsIn: 'population',
    // The month the term was approved: the group-level reading entered the
    // lexicon and the capital return carried on at obligor level.
    since: '2023-02',
  },
  {
    termId: 'collateral-value',
    useCaseId: 'cre-loan-tape',
    definition: 'Contractually agreed valuation basis, not the internally indexed value.',
    deviation: 'Valuation basis is contractual',
    differsIn: 'definition',
    // The first Q4 collateral revaluation, where the indexed value and the
    // contractual one visibly parted company.
    since: '2022-12',
  },
  {
    termId: 'days-past-due',
    useCaseId: 'cre-loan-tape',
    definition: 'Counted from the contractual due date, without the materiality threshold.',
    deviation: 'Materiality threshold not applied',
    differsIn: 'population',
    since: '2022-09',
  },
]
