import type { Provenance, UseCase } from './types'
import { useCases } from './useCases'

/**
 * Three tiers, visible per figure, with the label always present.
 *
 * This is counter-intuitive and it is what wins trust. Someone who finds one
 * visibly labelled assumption stops mistrusting the rest; someone who finds an
 * unannounced one mistrusts everything, including the figures that were true.
 * The tier therefore travels with the consumer wherever the consumer is named
 * — it is not a footnote on a page nobody opens.
 *
 * The blanket alternative, one line in the nav saying every figure here is
 * invented, is the opposite of this argument rather than a short form of it:
 * it flattens the single publicly verifiable anchor into the same bucket as
 * the eight assumptions and spends the anchor for nothing. One checkable
 * figure does more than a hundred plausible ones, and only if it is visibly
 * distinguished from them.
 */

export const PROVENANCE_LABELS: Record<Provenance, string> = {
  established: 'Established',
  derived: 'Derived',
  assumed: 'Assumed',
}

/** What the tier claims, in one line, wherever it needs spelling out. */
export const PROVENANCE_CLAIMS: Record<Provenance, string> = {
  established: 'Publicly verifiable: the figure can be checked against a published source.',
  derived: 'A verifiable ratio applied to an established figure.',
  assumed: 'Filled in so the environment works, and consistent with everything else in it.',
}

/** The tiers in the order they are argued, strongest claim first. */
export const PROVENANCE_TIERS: readonly Provenance[] = ['established', 'derived', 'assumed']

export function useCasesInTier(tier: Provenance): UseCase[] {
  return useCases.filter((useCase) => useCase.provenance === tier)
}
