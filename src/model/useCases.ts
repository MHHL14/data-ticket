import type { UseCase } from './types'

/**
 * Ten consumers, chosen to cover the four kinds of data hunger this trade
 * knows: regulation that must be granular (AnaCredit, FINREP), capital that
 * must reconcile down to the exposure class (COREP), models that demand
 * years of clean history (PD, LGD/EAD, validation), and internal reporting
 * that grows its own definitions the moment nobody is watching (credit risk
 * MI, stress testing, the investor loan tape).
 *
 * AnaCredit is the one figure a reader can verify for themselves against a
 * public source — the ECB publishes what the template asks for. Everything
 * else here is derived or assumed, and says so. One checkable anchor does
 * more for a reader's trust than a hundred plausible numbers: it is the
 * reason the other nine are allowed to be estimates rather than a reason to
 * distrust them.
 */
export const useCases: readonly UseCase[] = [
  {
    id: 'anacredit',
    name: 'AnaCredit',
    kind: 'statistical',
    cadence: 'Monthly',
    granularity: 'Loan by loan',
    requirementCount: 88,
    provenance: 'established',
  },
  {
    id: 'finrep-f18',
    name: 'FINREP F 18.00 — performing and non-performing exposures',
    kind: 'supervisory',
    cadence: 'Quarterly',
    granularity: 'Aggregated',
    requirementCount: 18,
    provenance: 'derived',
  },
  {
    id: 'corep-credit',
    name: 'COREP C 07 / C 08 — own funds requirements for credit risk',
    kind: 'capital',
    cadence: 'Quarterly',
    granularity: 'Exposure class',
    requirementCount: 64,
    provenance: 'assumed',
  },
  {
    id: 'cre-loan-tape',
    name: 'CRE loan tape — investor and securitisation reporting',
    kind: 'investor',
    cadence: 'Monthly',
    granularity: 'Loan by loan',
    requirementCount: 68,
    provenance: 'assumed',
  },
  {
    id: 'ifrs9-ecl',
    name: 'IFRS 9 ECL — staging and provisioning',
    kind: 'accounting',
    cadence: 'Monthly',
    granularity: 'Contract',
    requirementCount: 71,
    provenance: 'assumed',
  },
  {
    id: 'pd-model',
    name: 'PD model development and monitoring',
    kind: 'model',
    cadence: 'Continuous',
    granularity: 'Time series',
    requirementCount: 54,
    provenance: 'assumed',
  },
  {
    id: 'lgd-ead-model',
    name: 'LGD and EAD model development',
    kind: 'model',
    cadence: 'Continuous',
    granularity: 'Workout cash flow',
    requirementCount: 62,
    provenance: 'assumed',
  },
  {
    id: 'model-validation',
    name: 'Model validation and backtesting',
    kind: 'model-governance',
    cadence: 'Annual',
    granularity: 'Frozen snapshot',
    requirementCount: 29,
    provenance: 'assumed',
  },
  {
    id: 'credit-risk-mi',
    name: 'Credit risk MI and portfolio steering',
    kind: 'internal',
    cadence: 'Monthly',
    granularity: 'Portfolio',
    requirementCount: 46,
    provenance: 'assumed',
  },
  {
    id: 'stress-test',
    name: 'Stress testing and ICAAP',
    kind: 'scenario',
    cadence: 'Annual',
    granularity: 'Scenario by exposure',
    requirementCount: 58,
    provenance: 'assumed',
  },
]

export function useCaseById(id: string): UseCase {
  const useCase = useCases.find((candidate) => candidate.id === id)
  if (!useCase) throw new Error(`Unknown use case: ${id}`)
  return useCase
}

export function totalRequirementCount(): number {
  return useCases.reduce((sum, useCase) => sum + useCase.requirementCount, 0)
}
