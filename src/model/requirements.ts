import type { Attribute, Requirement } from './types'
import { attributes, attributeById } from './attributes'
import { termById } from './terms'
import { useCases } from './useCases'
import { definitionVariants } from './definitionVariants'
import { periods, periodIndex, recordIndex, type Period } from './periods'
import { createRng, int } from './rng'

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

  /**
   * WHEN A REQUIREMENT WAS RAISED, AND WHY IT IS NOT A UNIFORM DRAW.
   *
   * This drew a uniform period, and nothing read the result. So the field was
   * wrong in two ways at once and neither showed. It was internally
   * inconsistent — 53 requirements were dated before the term they depend on
   * had even been requested, four of them asking for a concept first proposed
   * in 2025 as far back as 2022 — and because nothing read it, the
   * requirement total stood at 558 in every one of the 54 periods, in an
   * environment whose whole claim is that the period switch recomputes.
   *
   * Two rules now hold.
   *
   * A requirement cannot predate the term it needs. You cannot ask for a
   * datum under a definition the lexicon has not yet heard of, so the raise
   * date is never earlier than the term's own request date.
   *
   * The draw is front-loaded rather than uniform, for the same reason the
   * delivery ramp does not apply to the two entities that were already there:
   * these ten reporting obligations were being met before this record opens.
   * A uniform draw would put roughly a tenth of the demand in the first year
   * and have the screen say a bank running AnaCredit and FINREP raised
   * fifty-odd requirements in total by mid-2022. The cube puts most of the
   * demand at the start — the obligations the estate already carried — and
   * leaves a real tail, which is the demand that genuinely accrued across the
   * 54 months.
   */
  const raisedAt = (attributeId: string): Period => {
    const attribute = attributeById(attributeId)
    // recordIndex, not periodIndex: a term already in force when the record
    // opened sits at the first period, so it puts no floor under the draw at
    // all — which is right. Nobody had to wait for those terms to be agreed.
    const earliest = attribute.orphan ? 0 : recordIndex(termById(attribute.termId).requestedAt)
    const drawn = Math.floor(dateRng() ** 3 * periods.length)
    return periods[Math.max(earliest, drawn)]!
  }

  const add = (useCaseId: string, attributeId: string): void => {
    const already = taken.get(useCaseId)
    if (!already || already.has(attributeId)) return
    already.add(attributeId)
    result.push({ id: `${useCaseId}:${attributeId}`, useCaseId, attributeId, raisedAt: raisedAt(attributeId) })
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

/**
 * EVERY READ IS AS AT A PERIOD, WITHOUT EXCEPTION.
 *
 * raisedAt existed and nothing read it, so the requirement register was the
 * one part of this environment the period switch did not move: 558 in June
 * 2026 and 558 in January 2022, beside a coverage column that moved and a
 * conflict count that moved. Making only the headline total period-aware
 * would have been worse than leaving it alone — 174 requirements over 167
 * unique attributes is an impossible pair of numbers, and it would have sat
 * in one sentence. So the period is a required argument everywhere demand is
 * counted, and a call site cannot forget it.
 *
 * The two caches below exist because the list asks useCasesForAttribute once
 * per row, the sort asks it again on every comparison, and each ask would
 * otherwise scan 558 requirements. The data is immutable and the derivation
 * is pure, so a period's answer is computed once and kept.
 */
const REQUIREMENTS_AS_AT = new Map<Period, Requirement[]>()
const CONSUMERS_AS_AT = new Map<Period, Map<string, string[]>>()

export function requirementsAsAt(period: Period): Requirement[] {
  const cached = REQUIREMENTS_AS_AT.get(period)
  if (cached) return cached

  const now = periodIndex(period)
  const rows = requirements.filter((requirement) => periodIndex(requirement.raisedAt) <= now)
  REQUIREMENTS_AS_AT.set(period, rows)
  return rows
}

function consumersAsAt(period: Period): Map<string, string[]> {
  const cached = CONSUMERS_AS_AT.get(period)
  if (cached) return cached

  const byAttribute = new Map<string, string[]>()
  for (const requirement of requirementsAsAt(period)) {
    const existing = byAttribute.get(requirement.attributeId)
    if (existing) existing.push(requirement.useCaseId)
    else byAttribute.set(requirement.attributeId, [requirement.useCaseId])
  }

  CONSUMERS_AS_AT.set(period, byAttribute)
  return byAttribute
}

export function requirementsForUseCase(useCaseId: string, period: Period): Requirement[] {
  return requirementsAsAt(period).filter((requirement) => requirement.useCaseId === useCaseId)
}

export function useCasesForAttribute(attributeId: string, period: Period): string[] {
  return consumersAsAt(period).get(attributeId) ?? []
}

export function uniqueAttributeCount(period: Period): number {
  return consumersAsAt(period).size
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
export function requestedAttributeCount(period: Period): number {
  return uniqueAttributeCount(period)
}

export function unrequestedAttributes(period: Period): Attribute[] {
  const requested = consumersAsAt(period)
  return attributes.filter((attribute) => !requested.has(attribute.id))
}

export function unrequestedAttributeCount(period: Period): number {
  return unrequestedAttributes(period).length
}

/**
 * Never asked for by anybody, in any of the 54 periods — which is a different
 * statement from "not asked for yet as at March 2022" and has to be counted
 * separately from it. At the latest period the two coincide; at the first
 * they do not, and a screen that printed only the period figure would say
 * that 188 attributes were built for nobody in January 2022 when what had
 * actually happened is that the record had only just opened.
 */
export function neverRequestedAttributes(): Attribute[] {
  const requested = new Set(requirements.map((requirement) => requirement.attributeId))
  return attributes.filter((attribute) => !requested.has(attribute.id))
}
