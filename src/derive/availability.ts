import type { AvailabilityDegree } from '../model/types'
import { attributeById } from '../model/attributes'
import { termById, approvedAsAt, existsAsAt, type TermOverlay } from '../model/terms'
import type { AssumedCoverage } from '../model/session'
import { requirementsForUseCase } from '../model/requirements'
import { isSourced } from '../model/sources'
import { conflictForTerm } from './conflicts'
import { coverageForAttribute, type CoverageRow } from './coverage'
import type { Period } from '../model/periods'

/**
 * "Do we have this?" is never yes or no. Seven degrees, because the distance
 * between them is the difference between an afternoon and half a year. The
 * first degree — a term nobody has even asked to have approved — is where
 * the chain stops entirely: nothing to model, nothing to source, no delivery
 * agreement. That is the single largest saving available, because today the
 * question is asked six weeks too late, once someone has already tried to
 * build on a concept that was never settled.
 */

const LABELS: Record<AvailabilityDegree, string> = {
  'have-it': 'Have it',
  'have-it-partially': 'Have it, partially',
  'have-it-differently': 'Have it, but not like this',
  'have-it-elsewhere': 'Have it elsewhere',
  'concept-without-data': 'Have the concept, not the data',
  'data-without-concept': 'Have the data, not the concept',
  'have-nothing': 'Have nothing',
}

export function availabilityLabel(degree: AvailabilityDegree): string {
  return LABELS[degree]
}

/**
 * WHAT IT WOULD TAKE TO USE A DATUM, WHICH IS THE SEVEN DEGREES READ AS THREE
 * ANSWERS.
 *
 * Usable tomorrow · needs a decision · needs a delivery agreement. Somebody
 * planning a report does not act on seven degrees; they act on whether this is
 * a fortnight's work, an argument to have, or weeks of somebody else's time.
 *
 * It lives here rather than beside any one of its callers because more than one
 * question is asked of it — the three-way summary under a demand, and *what can
 * availability not answer at home* at the head of the sourcing chain — and two
 * expressions of one rule is how a chain comes to go looking for a register
 * that the screen beside it says is already there.
 */
export type WhatItWouldTake = 'usable' | 'decision' | 'agreement'

const TAKES: Record<AvailabilityDegree, WhatItWouldTake> = {
  'have-it': 'usable',
  'have-it-partially': 'usable',
  'have-it-differently': 'decision',
  'have-it-elsewhere': 'decision',
  'data-without-concept': 'decision',
  'concept-without-data': 'agreement',
  'have-nothing': 'agreement',
}

export function whatItWouldTake(degree: AvailabilityDegree): WhatItWouldTake {
  return TAKES[degree]
}

/**
 * THE WEAKEST ENTITY DECIDES, NOT THE AVERAGE.
 *
 * This used to compare an unweighted mean across live entities against 0.55
 * and 0.85, and the result was a screen arguing with itself: forbearance
 * status answered "Have it" at June 2026 directly above its own coverage
 * table reading 88 · 93 · 89 · 80 · 37 · 29. The mean of those is fine. That
 * is what a mean is for, and it is why it is the wrong statistic here — the
 * seven degrees exist precisely to expose what an average hides, so deriving
 * them from an average makes the whole apparatus decorative. Degree 1 asks
 * whether the attribute is present *for all entities in scope*; only the
 * weakest entity can answer that.
 *
 * WHAT COUNTS AS IN SCOPE. An entity inside its first twelve months has not
 * completed a full annual reporting cycle: its figures are migration figures,
 * not steady-state ones, and they say more about the onboarding programme
 * than about the attribute. Judging an attribute on them would make the whole
 * estate answer "partially" for years after every acquisition — which is the
 * opposite failure, and just as useless as the average was. So the judgement
 * is made on the entities past that first year, and the ones still inside it
 * are named in the answer rather than quietly dropped: availabilityBasis
 * returns both lists, and the drawer prints them. An answer that ignored two
 * entities without saying so would be the same defect in a new place.
 *
 * WHO IS ONBOARDING IS NOT DECIDED HERE. It is `stillOnboarding` in
 * `model/entities.ts`, because it is a property of an entity and a period and
 * two screens print it. This file used to test the twelve months itself, which
 * misses the edge of the record — the two entities delivering when it opened
 * never onboarded at all — and so it named nobody as onboarding through the
 * whole of 2022 while the sourcing screen, one click away, named two entities
 * as steady state. One quantity, two answers, both on screen.
 *
 * Where no entity is past that line at all — which this record cannot produce,
 * since it opens with two entities already delivering, but a differently dated
 * one could — there is no steady-state supplier to judge on, so every live
 * entity is judged and the answer says so rather than judging nobody.
 *
 * THE TWO THRESHOLDS.
 *
 * FULL_PRESENCE (0.82) is what degree 1 demands of every entity in scope. It
 * is set above the steady-state ceiling of the weakest established entity
 * (0.88) by enough that clearing it means the attribute is among the
 * best-populated fields that entity sends, and not so far above it that
 * nothing ever qualifies. Measured over the whole estate at June 2026 it
 * leaves roughly one attribute in eight at "Have it" — a bar that is hard but
 * not theatrical. A derived attribute carries the derivation penalty into
 * this comparison, so it clears 0.82 only where its inputs are near perfect:
 * a computed value is never better than what it is computed from, and the
 * answer should not pretend otherwise.
 *
 * MEANINGFUL_PRESENCE (0.35) is the floor below which an entity is not a
 * partial supplier of this attribute but no supplier at all — two thirds of
 * the expected population absent is not a gap to fill, it is a feed that does
 * not really exist. When no live entity clears it, there is nothing anywhere
 * to extend: a new source, a new delivery agreement, a project. That is
 * degree 7.
 *
 * TWO OF THE SEVEN ARE NOT RETURNED BY THIS ESTATE, AND BOTH SAY SO HERE
 * RATHER THAN BEING MANUFACTURED.
 *
 * 'have-it-elsewhere' needs the cross-domain search, which does not exist
 * today and is not built until a later plan. Returning it from a guess would
 * claim a capability the environment does not have.
 *
 * 'have-nothing' needs an attribute that no entity delivers meaningfully and
 * whose meaning is not settled either. It reaches that through the unsourced
 * attributes — modelled, nobody ever registered a feed — whose term is also
 * still in the approval queue. It briefly reached it a different way, at
 * January 2022, and that way was wrong: the delivery generator applied an
 * onboarding ramp to entities that never onboarded, which put the whole
 * estate at 13% in its first month and had the screen state that the bank
 * held no data in January 2022. A degree that only appears through an
 * artefact is worse than one that does not appear — it is a made-up number
 * in the most expensive category on the page.
 */
export const FULL_PRESENCE = 0.82
export const MEANINGFUL_PRESENCE = 0.35

/**
 * What settled the degree. The screen prints the basis next to the answer,
 * and a basis that names a coverage figure for an answer that never asked
 * about coverage is its own small contradiction — the drawer briefly said
 * "Have nothing · decided on ICS at 77%", which is two claims that cannot
 * both be true.
 */
export type AvailabilityReason =
  /** No lexicon term against it at all: the orphan case. */
  | 'no-term'
  /** As at this period nobody had asked for the term yet. */
  | 'term-not-yet-requested'
  /** The term sat in the approval queue as at this period. */
  | 'awaiting-approval'
  /** The definition is agreed, and consumers read it differently anyway. */
  | 'conflict'
  /** No source is registered for it, so nothing arrives from anybody. */
  | 'not-sourced'
  /** Nobody delivers it meaningfully — the best entity is below the floor. */
  | 'nothing-delivered'
  /** Settled on the weakest entity in scope. */
  | 'weakest-entity'

export interface AvailabilityBasis {
  degree: AvailabilityDegree
  reason: AvailabilityReason
  /** The entities the degree was decided on. */
  judged: CoverageRow[]
  /** Whether those entities are past a full year, or the estate has none yet. */
  steadyState: boolean
  /** Live entities still inside their first year, named rather than dropped. */
  onboarding: CoverageRow[]
  /** The weakest judged entity, or null when nothing was delivering. */
  weakest: CoverageRow | null
  /** The strongest delivering entity — what "nobody delivers it" rests on. */
  best: CoverageRow | null
}

/**
 * The ORDER of the checks below is the answer's meaning, not an
 * optimisation. Meaning is settled before supply is even asked about — an
 * attribute nobody has defined, or one whose term is still awaiting
 * approval, is not a coverage question but a question about whether we
 * agree what the thing is. Only once the concept holds does it become worth
 * asking how much of it arrived.
 *
 * Every one of those questions is asked as at the period, not as at today.
 * A term approved in September 2022 was pending in March 2022 and this
 * answers accordingly; a deviation dated March 2023 is not a conflict in
 * June 2022. Without that the period switch moves percentages and leaves
 * every seven-degree answer where it was, which is a filter pretending to be
 * a recomputation.
 *
 * WHEN THE MEANING DOES NOT HOLD, THE DATA STILL DECIDES WHICH DEGREE IT IS.
 * "We have not agreed what this is" is two different degrees, and which one
 * applies turns on whether the data is arriving anyway. Nothing defined and
 * nothing delivered is degree 7: a source to find, an agreement to negotiate,
 * a project. Nothing defined and the data arriving regardless is degree 6 —
 * the store is full of something nobody has settled the meaning of, which the
 * design calls the most dangerous of the seven precisely because nobody goes
 * looking for a definition they do not know is missing. Answering degree 7
 * over a coverage table reading 90-odd per cent, which is what this did at
 * January 2022, states the opposite of what the table below it shows.
 */
/**
 * The two overlays this answer rests on, and they are different kinds of
 * thing. `overlay` is what the visitor *settled* — a wording approved, a
 * definition adjusted — and it decides the meaning half of the answer.
 * `assumed` is what the visitor *believes* about a figure the environment
 * openly labels as an assumption, and it decides the supply half. Both arrive
 * as arguments rather than as module state, so calling this twice with the
 * same four values answers the same twice.
 */
export function availabilityBasis(
  attributeId: string,
  period: Period,
  overlay?: TermOverlay,
  assumed?: AssumedCoverage,
  /**
   * The entities the question was asked over, where somebody asked it over a
   * perimeter of their own. See `coverageForAttribute` — the degree is settled
   * on the weakest entity in scope, so which entities are in scope is not a
   * filter over the answer, it *is* the answer.
   */
  within?: readonly string[],
): AvailabilityBasis {
  const attribute = attributeById(attributeId)
  const rows = coverageForAttribute(attributeId, period, assumed, within)
  const onboarding = rows.filter((row) => row.onboarding)
  const steadyState = rows.filter((row) => !row.onboarding)
  const judged = steadyState.length > 0 ? steadyState : rows
  const weakest = judged.reduce<CoverageRow | null>(
    (worst, row) => (worst === null || row.fraction < worst.fraction ? row : worst),
    null,
  )
  const best = rows.reduce<CoverageRow | null>(
    (most, row) => (most === null || row.fraction > most.fraction ? row : most),
    null,
  )

  const basis = (degree: AvailabilityDegree, reason: AvailabilityReason): AvailabilityBasis => ({
    degree,
    reason,
    judged,
    steadyState: steadyState.length > 0,
    onboarding: steadyState.length > 0 ? onboarding : [],
    weakest,
    best,
  })

  const term = attribute.orphan ? null : termById(attribute.termId)
  const exists = term !== null && existsAsAt(term, period)
  const settled = exists && approvedAsAt(term, period, overlay)
  const delivered = best !== null && best.fraction >= MEANINGFUL_PRESENCE

  /**
   * Both "we do not have the data" answers mean the same thing about supply
   * and different things about cost, which is the distinction the seven
   * degrees exist to draw. A settled definition with nothing behind it is a
   * sourcing job: the concept is agreed, someone has to go and get it. An
   * unsettled definition with nothing behind it is a project: a term to
   * agree, a source to find, and a delivery agreement to negotiate, in that
   * order, and the first of those is where the months go.
   */
  if (!delivered) {
    return basis(settled ? 'concept-without-data' : 'have-nothing', isSourced(attribute.id) ? 'nothing-delivered' : 'not-sourced')
  }

  // The data is arriving. Meaning is still settled first: an unsettled concept
  // over a full store is degree 6, whatever the coverage column says.
  if (term === null) return basis('data-without-concept', 'no-term')
  if (!exists) return basis('data-without-concept', 'term-not-yet-requested')

  /**
   * A TERM IN THE APPROVAL QUEUE IS NOT A SETTLED CONCEPT.
   *
   * This used to answer degree 5, "have the concept, not the data" — and
   * degree 5 is defined as the concept being settled and the store being
   * empty. A term awaiting approval is the exact inverse: the store has the
   * data, and what has not been settled is the meaning. Printing "have the
   * concept, not the data" above a coverage table reading 64% states the
   * opposite of the case twice over.
   *
   * Degree 6 is the closest of the seven and it is truthful about the two
   * things that decide what this costs: the data is arriving, and nobody has
   * agreed what it means. It is not an exact fit, and forcing it silently
   * would be the same error in the other direction — degree 6 is written as
   * "defined and modelled nowhere", whereas a term in the queue does have a
   * proposed wording, just not one anybody is bound by. That difference is
   * real and it is where the lead time lives, so it is not swallowed by the
   * degree: availabilityBasis returns 'awaiting-approval' as the reason and
   * the drawer prints it in words, next to the answer. An eighth degree
   * would be the wrong fix — the seven are the design's, they are what the
   * portfolio view counts against, and a private eighth would put this
   * environment's own taxonomy out of step with the one it is arguing for.
   */
  if (!settled) return basis('data-without-concept', 'awaiting-approval')
  if (conflictForTerm(term.id, period) !== null) return basis('have-it-differently', 'conflict')

  if (weakest === null) return basis('have-nothing', 'nothing-delivered')
  return basis(weakest.fraction >= FULL_PRESENCE ? 'have-it' : 'have-it-partially', 'weakest-entity')
}

export function availabilityFor(
  attributeId: string,
  period: Period,
  overlay?: TermOverlay,
  assumed?: AssumedCoverage,
): AvailabilityDegree {
  return availabilityBasis(attributeId, period, overlay, assumed).degree
}

export function portfolioAvailability(
  useCaseId: string,
  period: Period,
  overlay?: TermOverlay,
  assumed?: AssumedCoverage,
): Record<AvailabilityDegree, number> {
  const counts: Record<AvailabilityDegree, number> = {
    'have-it': 0,
    'have-it-partially': 0,
    'have-it-differently': 0,
    'have-it-elsewhere': 0,
    'concept-without-data': 0,
    'data-without-concept': 0,
    'have-nothing': 0,
  }

  for (const requirement of requirementsForUseCase(useCaseId, period)) {
    counts[availabilityFor(requirement.attributeId, period, overlay, assumed)] += 1
  }

  return counts
}
