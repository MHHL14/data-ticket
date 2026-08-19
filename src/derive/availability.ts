import type { AvailabilityDegree } from '../model/types'
import { attributeById } from '../model/attributes'
import { termById } from '../model/terms'
import { requirementsForUseCase } from '../model/requirements'
import { conflictForTerm } from './conflicts'
import { overallCoverage } from './coverage'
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
 * The ORDER of the checks below is the answer's meaning, not an
 * optimisation. Meaning is settled before supply is even asked about — an
 * attribute nobody has defined, or one whose term is still awaiting
 * approval, is not a coverage question but a question about whether we
 * agree what the thing is. Only once the concept holds does it become worth
 * asking how much of it arrived.
 *
 * 'have-it-elsewhere' is never returned here: it needs the cross-domain
 * search, which does not exist today and is not built until a later plan.
 * Returning it from a guess would claim a capability the environment does
 * not have.
 */
export function availabilityFor(attributeId: string, period: Period): AvailabilityDegree {
  const attribute = attributeById(attributeId)

  if (attribute.orphan) return 'data-without-concept'

  const term = termById(attribute.termId)
  if (term.approvedAt === null) return 'concept-without-data'
  if (conflictForTerm(term.id) !== null) return 'have-it-differently'

  const coverage = overallCoverage(attributeId, period)
  if (coverage === 0) return 'have-nothing'
  if (coverage < 0.55) return 'have-it-partially'
  if (coverage < 0.85 && attribute.derived) return 'have-it-partially'
  return 'have-it'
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
