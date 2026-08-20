import type { DefinitionDifference, DefinitionVariant } from '../model/types'
import { periodIndex, periodLabel, type Period } from '../model/periods'
import { attributes } from '../model/attributes'
import { definitionVariants } from '../model/definitionVariants'
import { definitionAt, termById, type TermOverlay } from '../model/terms'
import { useCaseById, useCases } from '../model/useCases'
import { useCasesForAttribute } from '../model/requirements'
import { sourceById } from '../model/sources'
import {
  lineageNodeId,
  servedThrough,
  whereItCameFrom,
  type LineageNode,
} from './lineage'

/**
 * WHERE TWO REPORTS ON ONE TERM STOP AGREEING.
 *
 * The very first screen in this environment shows that two consumers read one
 * term differently. That is an observation, and on its own it is the weaker
 * half of the answer: a management team asked to do something about it needs to
 * know *where* the two part company, because the four places cost four
 * completely different things to fix.
 *
 * At the definition, the two reports mean different things by the same word,
 * and no amount of data work will make them tie. At the window, they mean the
 * same thing counted over different months. At the population, over different
 * sets of exposures. At the period end, the same figure struck on two different
 * closes. Only the first is a conversation about the lexicon; the other three
 * are arithmetic somebody can reconcile once they know which one it is.
 *
 * **Both chains are walked rather than compared in the abstract.** The upstream
 * lineage behind each consumer's reading is collected from the graph, and where
 * the two chains run through the same registers the derivation says so — which
 * is what makes "at the definition rather than at the data" a finding rather
 * than a claim. It is also the payoff for having dated every deviation back in
 * plan 1: a divergence that cannot be dated can only ever be reported as having
 * always been true.
 *
 * **How a consumer receives the figure is not a divergence.** One consumer has
 * a data set built for it and the other takes an extract from the same product.
 * That is a real difference and it is reported — but the two figures come from
 * the same place, so counting it as a divergence would put a reconciliation
 * difference in front of a reader where there is none.
 */

export type DivergenceKind = DefinitionDifference | 'source' | 'build'

/** Which half of the estate the two part company in. */
export type DivergenceWhere = 'the definition' | 'the demand' | 'the chain'

export interface Divergence {
  kind: DivergenceKind
  where: DivergenceWhere
  /** The node or term the divergence sits at. */
  at: string
  atLabel: string
  says: string
  /** The period from which it has held, or null where nothing dates it. */
  since: Period | null
}

export interface ConsumerChain {
  useCaseId: string
  useCaseName: string
  /** The attributes of this term the consumer asked for, as at the period. */
  attributeIds: string[]
  /** Every node the chain behind those attributes runs through. */
  nodes: LineageNode[]
  /** The registers of record at the far end of it. */
  sourceIds: string[]
  /** The definition this consumer applies: the lexicon's, or its own reading. */
  definition: string
  /** Its departure from the lexicon, or null where it does not depart. */
  deviation: DefinitionVariant | null
  /** Whether a consumer data set carries it, or it is taken as an extract. */
  builtPath: boolean
  /** The close the figure is struck on, in the consumer's own words. */
  periodEnd: string
}

export interface Reconciliation {
  termId: string
  termName: string
  left: ConsumerChain
  right: ConsumerChain
  /** Whether both consumers actually ask for the term as at the period. */
  bothAsk: boolean
  /** The nodes both chains run through — where the two figures still agree. */
  shared: LineageNode[]
  /** Where they part company, nearest the meaning first. */
  divergences: Divergence[]
  ties: boolean
  /** The earliest dated divergence, or null where nothing separates them. */
  since: Period | null
}

/** The attributes carrying this term. */
function attributesOf(termId: string): string[] {
  return attributes.filter((attribute) => attribute.termId === termId).map((attribute) => attribute.id)
}

function variantFor(termId: string, useCaseId: string, period: Period): DefinitionVariant | null {
  return (
    definitionVariants.find(
      (variant) =>
        variant.termId === termId &&
        variant.useCaseId === useCaseId &&
        variant.deviation !== '' &&
        periodIndex(variant.since) <= periodIndex(period),
    ) ?? null
  )
}

/**
 * One consumer's chain behind one term: the attributes it asked for, walked
 * back to the registers they originate in.
 */
export function chainOf(termId: string, useCaseId: string, period: Period, overlay?: TermOverlay): ConsumerChain {
  const useCase = useCaseById(useCaseId)
  const term = termById(termId)
  const attributeIds = attributesOf(termId).filter((attributeId) =>
    useCasesForAttribute(attributeId, period).includes(useCaseId),
  )

  const nodes = new Map<string, LineageNode>()
  const sourceIds = new Set<string>()
  let builtPath = false

  for (const attributeId of attributeIds) {
    for (const step of whereItCameFrom(lineageNodeId('attribute', attributeId), period).steps) {
      nodes.set(step.node.id, step.node)
      if (step.node.kind === 'source') sourceIds.add(step.node.modelId)
    }

    if (servedThrough(attributeId, period).includes(useCaseId)) builtPath = true
  }

  const deviation = variantFor(termId, useCaseId, period)

  return {
    useCaseId,
    useCaseName: useCase.name,
    attributeIds,
    nodes: [...nodes.values()],
    sourceIds: [...sourceIds],
    definition: deviation?.definition ?? definitionAt(term, period, overlay) ?? '',
    deviation,
    builtPath,
    periodEnd: useCase.cadence,
  }
}

/**
 * Nearest the meaning first. The order is the argument: two reports that part
 * company at what the word means have not got a data problem, and printing the
 * register difference above it would send somebody to reconcile arithmetic that
 * already ties.
 */
const ORDER: Record<DivergenceWhere, number> = { 'the definition': 0, 'the demand': 1, 'the chain': 2 }

const SAYS: Record<DefinitionDifference, string> = {
  definition: 'means something different by the term',
  window: 'counts it over a different observation window',
  population: 'applies it to a different population',
  'period-end': 'strikes it on a different close',
}

function definitionDivergences(left: ConsumerChain, right: ConsumerChain, termId: string): Divergence[] {
  const found: Divergence[] = []

  for (const [one, other] of [
    [left, right],
    [right, left],
  ] as const) {
    if (one.deviation === null) continue
    // Where both deviate identically there is nothing between them; where both
    // deviate differently, each departure is its own divergence.
    if (other.deviation !== null && other.deviation.deviation === one.deviation.deviation) continue

    found.push({
      kind: one.deviation.differsIn,
      where: 'the definition',
      at: lineageNodeId('term', termId),
      atLabel: termById(termId).name,
      says: `${one.useCaseName} ${SAYS[one.deviation.differsIn]} — ${one.deviation.deviation.toLowerCase()} — and has done since ${periodLabel(
        one.deviation.since,
      )}. ${other.useCaseName} applies ${other.deviation === null ? 'the lexicon definition' : 'its own reading'}.`,
      since: one.deviation.since,
    })
  }

  return found
}

export function reconcile(
  termId: string,
  leftUseCaseId: string,
  rightUseCaseId: string,
  period: Period,
  overlay?: TermOverlay,
): Reconciliation {
  const term = termById(termId)
  const left = chainOf(termId, leftUseCaseId, period, overlay)
  const right = chainOf(termId, rightUseCaseId, period, overlay)
  const bothAsk = left.attributeIds.length > 0 && right.attributeIds.length > 0

  const rightIds = new Set(right.nodes.map((node) => node.id))
  const shared = left.nodes.filter((node) => rightIds.has(node.id))

  const divergences: Divergence[] = []

  if (bothAsk) {
    divergences.push(...definitionDivergences(left, right, termId))

    /*
      The demand: two consumers of one term that asked for different attributes
      of it are not counting the same rows, whatever the definition says. In
      this estate every term carries one attribute, so this fires only where one
      of the two has not asked — which `bothAsk` has already caught — and it
      stays because the estate is not obliged to stay that shape.
    */
    const onlyLeft = left.attributeIds.filter((id) => !right.attributeIds.includes(id))
    const onlyRight = right.attributeIds.filter((id) => !left.attributeIds.includes(id))

    if (onlyLeft.length > 0 || onlyRight.length > 0) {
      divergences.push({
        kind: 'population',
        where: 'the demand',
        at: lineageNodeId('term', termId),
        atLabel: term.name,
        says: `The two are not asking for the same attributes of this term: ${left.useCaseName} names ${left.attributeIds.length} and ${right.useCaseName} names ${right.attributeIds.length}.`,
        since: null,
      })
    }

    const onlyLeftSources = left.sourceIds.filter((id) => !right.sourceIds.includes(id))
    const onlyRightSources = right.sourceIds.filter((id) => !left.sourceIds.includes(id))

    if (onlyLeftSources.length > 0 || onlyRightSources.length > 0) {
      divergences.push({
        kind: 'source',
        where: 'the chain',
        at: lineageNodeId('source', [...onlyLeftSources, ...onlyRightSources][0]!),
        atLabel: sourceById([...onlyLeftSources, ...onlyRightSources][0]!).name,
        says: `The two chains do not read the same registers: ${[...onlyLeftSources, ...onlyRightSources]
          .map((id) => sourceById(id).name)
          .join(', ')} is read by one of them and not the other.`,
        since: null,
      })
    }

    if (left.periodEnd !== right.periodEnd) {
      divergences.push({
        kind: 'period-end',
        where: 'the chain',
        at: lineageNodeId('use-case', right.useCaseId),
        atLabel: right.useCaseName,
        says: `${left.useCaseName} strikes the figure ${left.periodEnd.toLowerCase()} and ${right.useCaseName} ${right.periodEnd.toLowerCase()}, so the two are never reporting the same close.`,
        since: null,
      })
    }
  }

  divergences.sort((one, other) => ORDER[one.where] - ORDER[other.where])

  const dated = divergences.map((row) => row.since).filter((since): since is Period => since !== null)

  return {
    termId,
    termName: term.name,
    left,
    right,
    bothAsk,
    shared,
    divergences,
    ties: divergences.length === 0,
    since:
      dated.length === 0
        ? null
        : dated.reduce((earliest, since) => (periodIndex(since) < periodIndex(earliest) ? since : earliest)),
  }
}

/**
 * Every pair worth reconciling on this term: each consumer that departs from
 * the lexicon, against every other consumer asking for it. A pair where neither
 * departs is left out — two readings of one definition tie by construction, and
 * a list that reported them would bury the ones that do not.
 */
export function reconciliationsFor(termId: string, period: Period, overlay?: TermOverlay): Reconciliation[] {
  const asking = useCases
    .map((useCase) => useCase.id)
    .filter((useCaseId) =>
      attributesOf(termId).some((attributeId) => useCasesForAttribute(attributeId, period).includes(useCaseId)),
    )

  const deviating = asking.filter((useCaseId) => variantFor(termId, useCaseId, period) !== null)
  const result: Reconciliation[] = []
  const already = new Set<string>()

  for (const left of deviating) {
    for (const right of asking) {
      if (left === right) continue
      const key = [left, right].sort().join('|')
      if (already.has(key)) continue
      already.add(key)
      result.push(reconcile(termId, left, right, period, overlay))
    }
  }

  return result.filter((row) => row.divergences.length > 0)
}

/** Every term two consumers read differently at this period, reconciled. */
export function reconciliations(period: Period, overlay?: TermOverlay): Reconciliation[] {
  return [...new Set(definitionVariants.map((variant) => variant.termId))].flatMap((termId) =>
    reconciliationsFor(termId, period, overlay),
  )
}
