import type { Attribute, Requirement } from './types'
import { attributes } from './attributes'
import { useCases } from './useCases'
import { definitionVariants } from './definitionVariants'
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
  /**
   * Dates draw from their own generator. Sharing one with the loop that picks
   * attributes couples them: adding a single requirement anywhere shifts
   * every later draw, and the fill below then lands on a different set of
   * attributes entirely. It did — seeding demand from the deviations moved
   * the attributes nobody asks for from 25 to 12, quietly deleting one of the
   * estate's own findings as a side effect of fixing an unrelated one.
   */
  const dateRng = createRng('requirement-dates')

  /**
   * THE ATTRIBUTES NOBODY ASKS FOR ARE CHOSEN, NOT LEFT OVER.
   *
   * They used to be whatever the ten fill walks happened to miss, and that
   * number is violently unstable: the walks are contiguous, ten of them cover
   * 558 slots across a pool of 192, and whether 25 attributes or none are
   * missed depends entirely on where the starts land. Reseeding anything
   * upstream moved it — one unrelated fix took it from 25 to zero — and at
   * zero the caption's claim about them would simply have been false.
   *
   * A finding the screen states cannot be an accident of a seed. These are
   * selected, evenly across the tail so they are not one cluster, and held
   * out of the fill. The spine is never a candidate: the attributes every
   * consumer asks for are the ones this estate is built around.
   */
  const ABANDONED_COUNT = 25
  const spineIds = new Set(Object.keys(SPINE_DEMAND))
  const candidates = attributes.filter((attribute) => !attribute.orphan && !spineIds.has(attribute.id))
  const step = Math.floor(candidates.length / ABANDONED_COUNT)
  const offset = int(createRng('abandoned-attributes'), step)
  const abandoned = new Set(
    Array.from({ length: ABANDONED_COUNT }, (_, index) => candidates[offset + index * step]!.id),
  )

  const pool = attributes.filter((attribute) => !attribute.orphan && !abandoned.has(attribute.id))
  const result: Requirement[] = []

  const taken = new Map<string, Set<string>>()
  for (const useCase of useCases) taken.set(useCase.id, new Set())

  const raisedAt = (): string => pick(dateRng, periods)

  const add = (useCaseId: string, attributeId: string): void => {
    const already = taken.get(useCaseId)
    if (!already || already.has(attributeId)) return
    already.add(attributeId)
    result.push({ id: `${useCaseId}:${attributeId}`, useCaseId, attributeId, raisedAt: raisedAt() })
  }

  // First the spine, so the shared attributes really are shared.
  for (const [attributeId, useCaseIds] of Object.entries(SPINE_DEMAND)) {
    for (const useCaseId of useCaseIds) add(useCaseId, attributeId)
  }

  /**
   * A CONSUMER THAT READS A TERM ITS OWN WAY IS, BY DEFINITION, ASKING FOR IT.
   *
   * Deviations were authored independently of demand, and two of them named a
   * consumer that never requested the term. The drawer prints both lists one
   * above the other — the consumers asking for this attribute, then the
   * consumers deviating on its term — so the screen contradicted itself in
   * the space of two paragraphs. Deriving the demand from the deviation makes
   * that impossible to reintroduce: add a variant and the requirement follows
   * it, rather than someone having to remember to add both.
   */
  for (const variant of definitionVariants) {
    if (variant.deviation === '') continue
    for (const attribute of pool.filter((candidate) => candidate.termId === variant.termId)) {
      add(variant.useCaseId, attribute.id)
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

    /**
     * Each consumer's walk starts from its own seed rather than from a shared
     * generator. With one shared generator every consumer's starting point
     * depended on how many draws had happened before it, so adding a single
     * requirement to the first consumer reshuffled the demand of all ten —
     * and with it which attributes nobody asks for, which is one of the
     * estate's own findings. A change to one consumer should change that
     * consumer.
     */
    const already = taken.get(useCase.id)!
    let cursor = int(createRng(`requirements:${useCase.id}`), pool.length)

    while (already.size < useCase.requirementCount) {
      const attribute = pool[cursor % pool.length]!
      cursor += 1
      add(useCase.id, attribute.id)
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
 * nobody needs it, and that is the question nobody can answer today. That
 * second group is chosen in build() rather than left over — see the comment
 * there for why a stated finding may not depend on where a seed lands.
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
