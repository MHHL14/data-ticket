import type { DefinitionVariant } from './types'

/**
 * A consumer asking for a term on its own terms. Deviating is often
 * unavoidable — one regulation says one thing and another says another —
 * so the point is not to prevent it but to make it visible. Today a
 * deviation is recorded nowhere, which is why it surfaces only when two
 * figures fail to reconcile. A conflict belongs to a *term*, not to a
 * variant, which is why nine terms carry ten variants below: default
 * status draws two deviating readings on its own.
 */

export const definitionVariants: DefinitionVariant[] = [
  {
    termId: 'default-status',
    useCaseId: 'finrep-f18',
    definition: 'Unlikely-to-pay counted over a different observation window than the statistical return.',
    deviation: 'Observation window differs',
  },
  {
    termId: 'default-status',
    useCaseId: 'ifrs9-ecl',
    definition: 'Stage 3 trigger, overlapping with but not identical to the regulatory default definition.',
    deviation: 'Trigger overlaps but is not identical',
  },
  {
    termId: 'unlikely-to-pay',
    useCaseId: 'credit-risk-mi',
    definition: 'Internal watchlist definition, wider than the regulatory trigger list.',
    deviation: 'Trigger list is wider',
  },
  {
    termId: 'pd-regulatory',
    useCaseId: 'ifrs9-ecl',
    definition: 'Point-in-time rather than through-the-cycle, over the remaining life.',
    deviation: 'Horizon and conditioning differ',
  },
  {
    termId: 'lgd-downturn',
    useCaseId: 'ifrs9-ecl',
    definition: 'Best estimate rather than downturn-calibrated.',
    deviation: 'Estimation basis differs',
  },
  {
    termId: 'exposure-at-default',
    useCaseId: 'cre-loan-tape',
    definition: 'Drawn balance only; undrawn commitments excluded by contract.',
    deviation: 'Scope of off-balance amounts differs',
  },
  {
    termId: 'non-performing-exposure',
    useCaseId: 'credit-risk-mi',
    definition: 'Cure period shortened for internal steering purposes.',
    deviation: 'Cure period differs',
  },
  {
    termId: 'sme-indicator',
    useCaseId: 'corep-credit',
    definition: 'Thresholds applied at obligor level rather than across the whole group.',
    deviation: 'Threshold basis differs',
  },
  {
    termId: 'collateral-value',
    useCaseId: 'cre-loan-tape',
    definition: 'Contractually agreed valuation basis, not the internally indexed value.',
    deviation: 'Valuation basis is contractual',
  },
  {
    termId: 'days-past-due',
    useCaseId: 'cre-loan-tape',
    definition: 'Counted from the contractual due date, without the materiality threshold.',
    deviation: 'Materiality threshold not applied',
  },
]
