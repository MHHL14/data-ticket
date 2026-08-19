import type { AvailabilityDegree } from '../model/types'
import { attributeById } from '../model/attributes'
import { termById } from '../model/terms'
import { requirementsForUseCase } from '../model/requirements'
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
 * Before any entity has completed its first year — the estate's own first
 * twelve months — there is no steady-state supplier to judge on, so every
 * live entity is judged.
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
 * degree 7, which used to be unreachable because it tested coverage === 0
 * and the generator's floor is well above zero. Degree 7 never appearing
 * understated the estate; it appears now, and January 2022 is where it lives,
 * because in the estate's first month two entities had just started and
 * nothing had meaningfully arrived from either.
 *
 * 'have-it-elsewhere' is still never returned: it needs the cross-domain
 * search, which does not exist today and is not built until a later plan.
 * Returning it from a guess would claim a capability the environment does
 * not have.
 */
export const FULL_PRESENCE = 0.82
export const MEANINGFUL_PRESENCE = 0.35
export const STEADY_STATE_MONTHS = 12

export interface AvailabilityBasis {
  degree: AvailabilityDegree
  /** The entities the degree was decided on. */
  judged: CoverageRow[]
  /** Live entities still inside their first year, named rather than dropped. */
  onboarding: CoverageRow[]
  /** The judged entity that decided it, or null when supply was never asked about. */
  weakest: CoverageRow | null
}

/**
 * The ORDER of the checks below is the answer's meaning, not an
 * optimisation. Meaning is settled before supply is even asked about — an
 * attribute nobody has defined, or one whose term is still awaiting
 * approval, is not a coverage question but a question about whether we
 * agree what the thing is. Only once the concept holds does it become worth
 * asking how much of it arrived.
 */
export function availabilityBasis(attributeId: string, period: Period): AvailabilityBasis {
  const attribute = attributeById(attributeId)
  const rows = coverageForAttribute(attributeId, period)
  const onboarding = rows.filter((row) => row.historyMonths < STEADY_STATE_MONTHS)
  const settled = rows.filter((row) => row.historyMonths >= STEADY_STATE_MONTHS)
  const judged = settled.length > 0 ? settled : rows
  const weakest = judged.reduce<CoverageRow | null>(
    (worst, row) => (worst === null || row.fraction < worst.fraction ? row : worst),
    null,
  )

  const basis = (degree: AvailabilityDegree): AvailabilityBasis => ({
    degree,
    judged,
    onboarding: settled.length > 0 ? onboarding : [],
    weakest,
  })

  if (attribute.orphan) return basis('data-without-concept')

  const term = termById(attribute.termId)
  if (term.approvedAt === null) return basis('concept-without-data')
  if (conflictForTerm(term.id) !== null) return basis('have-it-differently')

  const best = rows.reduce((most, row) => Math.max(most, row.fraction), 0)
  if (best < MEANINGFUL_PRESENCE) return basis('have-nothing')

  if (weakest === null) return basis('have-nothing')
  return basis(weakest.fraction >= FULL_PRESENCE ? 'have-it' : 'have-it-partially')
}

export function availabilityFor(attributeId: string, period: Period): AvailabilityDegree {
  return availabilityBasis(attributeId, period).degree
}

export function portfolioAvailability(useCaseId: string, period: Period): Record<AvailabilityDegree, number> {
  const counts: Record<AvailabilityDegree, number> = {
    'have-it': 0,
    'have-it-partially': 0,
    'have-it-differently': 0,
    'have-it-elsewhere': 0,
    'concept-without-data': 0,
    'data-without-concept': 0,
    'have-nothing': 0,
  }

  for (const requirement of requirementsForUseCase(useCaseId)) {
    counts[availabilityFor(requirement.attributeId, period)] += 1
  }

  return counts
}
