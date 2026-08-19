import type { Attribute, Requirement } from './types'
import { attributes } from './attributes'
import { useCases } from './useCases'
import { periods } from './periods'
import { createRng, int, pick } from './rng'

/**
 * 558 requirements resolve to far fewer distinct attributes, and that gap is
 * the whole argument. Ten consumers ask for what they need without seeing
 * what any of the others already asked for, so the same datum — days past
 * due, gross carrying amount, PD — gets requested again under a fresh id,
 * usually by a different department, sometimes under a slightly different
 * definition. SPINE_DEMAND seeds that overlap on purpose: it is not noise
 * layered onto realistic data, it is the realistic shape of the demand.
 *
 * Nothing in this module records a total. uniqueAttributeCount() counts it,
 * every time, from the requirements that actually exist — the same way a
 * reader would have to, if this evidence were ever challenged.
 */

const SPINE_DEMAND: Record<string, string[]> = {
  'days-past-due': ['anacredit', 'finrep-f18', 'corep-credit', 'cre-loan-tape', 'ifrs9-ecl', 'pd-model', 'credit-risk-mi', 'stress-test'],
  'default-status': ['anacredit', 'finrep-f18', 'corep-credit', 'ifrs9-ecl', 'pd-model', 'credit-risk-mi'],
  'unlikely-to-pay': ['anacredit', 'finrep-f18', 'ifrs9-ecl', 'credit-risk-mi'],
  'forbearance-status': ['anacredit', 'finrep-f18', 'ifrs9-ecl', 'credit-risk-mi', 'cre-loan-tape'],
  'gross-carrying-amount': ['anacredit', 'finrep-f18', 'corep-credit', 'cre-loan-tape', 'ifrs9-ecl', 'lgd-ead-model', 'credit-risk-mi', 'stress-test', 'model-validation'],
  'collateral-value': ['anacredit', 'corep-credit', 'cre-loan-tape', 'ifrs9-ecl', 'lgd-ead-model', 'credit-risk-mi', 'stress-test'],
  'exposure-at-default': ['corep-credit', 'ifrs9-ecl', 'lgd-ead-model', 'stress-test', 'model-validation'],
  'pd-regulatory': ['corep-credit', 'pd-model', 'model-validation', 'stress-test', 'credit-risk-mi'],
  'pd-ifrs9-lifetime': ['ifrs9-ecl', 'model-validation', 'stress-test'],
  'lgd-downturn': ['corep-credit', 'lgd-ead-model', 'model-validation', 'stress-test'],
  'ifrs9-stage': ['ifrs9-ecl', 'finrep-f18', 'credit-risk-mi', 'stress-test'],
  'obligor-rating-grade': ['anacredit', 'corep-credit', 'pd-model', 'model-validation', 'credit-risk-mi', 'stress-test'],
  'sme-indicator': ['anacredit', 'corep-credit', 'finrep-f18', 'credit-risk-mi', 'stress-test'],
  'counterparty-sector': ['anacredit', 'finrep-f18', 'corep-credit', 'cre-loan-tape', 'ifrs9-ecl', 'credit-risk-mi', 'stress-test'],
  'non-performing-exposure': ['finrep-f18', 'ifrs9-ecl', 'credit-risk-mi'],
  'group-structure': ['anacredit', 'corep-credit', 'credit-risk-mi'],
  'country-of-risk': ['anacredit', 'corep-credit', 'cre-loan-tape', 'stress-test'],
}

function build(): Requirement[] {
  const rng = createRng('requirements')
  const pool = attributes.filter((attribute) => !attribute.orphan)
  const result: Requirement[] = []

  const taken = new Map<string, Set<string>>()
  for (const useCase of useCases) taken.set(useCase.id, new Set())

  const raisedAt = (): string => pick(rng, periods)

  // First the spine, so the shared attributes really are shared.
  for (const [attributeId, useCaseIds] of Object.entries(SPINE_DEMAND)) {
    for (const useCaseId of useCaseIds) {
      const already = taken.get(useCaseId)!
      if (already.has(attributeId)) continue
      already.add(attributeId)
      result.push({ id: `${useCaseId}:${attributeId}`, useCaseId, attributeId, raisedAt: raisedAt() })
    }
  }

  // Then fill each consumer up to its declared count from the remaining pool.
  // The fill below cycles the pool once per unmatched slot at worst, so it
  // terminates for any requirementCount up to pool.length — beyond that
  // there simply aren't enough distinct non-orphan attributes to satisfy the
  // demand, and the loop below would spin forever, so we refuse up front.
  for (const useCase of useCases) {
    if (useCase.requirementCount > pool.length) {
      throw new Error(
        `${useCase.id} asks for ${useCase.requirementCount} requirements but the non-orphan pool only has ${pool.length} attributes`,
      )
    }

    const already = taken.get(useCase.id)!
    let cursor = int(rng, pool.length)

    while (already.size < useCase.requirementCount) {
      const attribute = pool[cursor % pool.length]!
      cursor += 1
      if (already.has(attribute.id)) continue
      already.add(attribute.id)
      result.push({ id: `${useCase.id}:${attribute.id}`, useCaseId: useCase.id, attributeId: attribute.id, raisedAt: raisedAt() })
    }
  }

  return result
}

export const requirements: readonly Requirement[] = build()

export function requirementsForUseCase(useCaseId: string): Requirement[] {
  return requirements.filter((requirement) => requirement.useCaseId === useCaseId)
}

export function useCasesForAttribute(attributeId: string): string[] {
  return requirements.filter((requirement) => requirement.attributeId === attributeId).map((requirement) => requirement.useCaseId)
}

export function uniqueAttributeCount(): number {
  return new Set(requirements.map((requirement) => requirement.attributeId)).size
}

/**
 * The estate holds more attributes than anyone asks for, and the gap is a
 * finding rather than a rounding error. Some of it is shadow data — present in
 * the store, defined by no term, invisible to anyone searching for a
 * definition. The rest is defined, modelled and delivered for a consumer that
 * has since stopped asking, which is how estates actually accumulate: nothing
 * is ever switched off, because switching something off requires knowing that
 * nobody needs it, and that is the question nobody can answer today.
 *
 * The two functions below partition the estate exactly — requested plus
 * unrequested is every attribute there is — so a screen can state both figures
 * without either of them having to be trusted.
 */
export function requestedAttributeCount(): number {
  return uniqueAttributeCount()
}

export function unrequestedAttributes(): Attribute[] {
  const requested = new Set(requirements.map((requirement) => requirement.attributeId))
  return attributes.filter((attribute) => !requested.has(attribute.id))
}

export function unrequestedAttributeCount(): number {
  return unrequestedAttributes().length
}
