import type { UseCase, UseCaseKind } from '../model/types'
import { attributeById, findAttribute } from '../model/attributes'
import { termById } from '../model/terms'
import { requirementsForUseCase, useCasesForAttribute } from '../model/requirements'
import { useCaseById, useCases } from '../model/useCases'
import { entities } from '../model/entities'
import { sourcesAsAt } from '../model/sources'
import { dataProductById } from '../model/dataProducts'
import { periodLabel, type Period } from '../model/periods'
import { labelFor, lineageNodeId, walk } from './lineage'
import { goldenSourceAsAt } from './sourcing'
import { productHolding } from './build'

/**
 * THE OTHER TWO WAYS SOMETHING NEW ARRIVES, AND WHY THEY ARE NOT THE FIRST ONE
 * AGAIN.
 *
 * Raising a report runs the chain forwards from nothing. These two enter it
 * somewhere else, and each has exactly one thing it must be able to say that
 * the intake cannot.
 *
 * **A delta must say what does not have to be redone.** It is the path that
 * carries the volume in real life — nobody stands up a new return every week,
 * and everybody changes one — and the only reason it is not cheap today is that
 * nobody can say what is untouched without redoing the intake to find out. The
 * large set is the answer here, which is unusual: most of this environment
 * exists to draw attention to small ones.
 *
 * **A source change must lead with impact.** A supplier gives notice, or an
 * entity falls away, and the first question is the blast radius: which
 * attributes, which products, which consumer data sets, which reports, and
 * which of those are regulatory. Only then is a repair worth proposing.
 * Offering the repair first would be fixing something nobody had established
 * was broken, which is exactly how a fortnight's work becomes a year.
 *
 * **The walk is the lineage graph's, with the direction as an argument.** Not a
 * second traversal written for this screen. `lineage.ts` already walks both
 * ways from one adjacency, and two traversals of one graph would eventually
 * answer differently — which would put one chain on two screens saying two
 * things, in the block whose whole subject is that a chain can be trusted.
 */

/* ============================================== C2 · a delta on a report */

export interface ReexamineRow {
  attributeId: string
  attributeName: string
  /** Why this one cannot simply be left alone. */
  why: string
}

export interface RemovalRow {
  attributeId: string
  attributeName: string
  /** The reports that would still be asking for it afterwards. */
  stillAskedForBy: string[]
  says: string
}

export interface DownstreamRow {
  kind: 'data-product' | 'consumer-data-set' | 'report'
  id: string
  name: string
  why: string
  /** Whether this is a regulatory obligation, where the row is a report. */
  regulatory: boolean
}

export interface Delta {
  useCaseId: string
  useCaseName: string
  /** The rows nothing about this change reaches. The large set, and the point. */
  unaffected: string[]
  reexamine: ReexamineRow[]
  added: string[]
  removed: RemovalRow[]
  downstream: DownstreamRow[]
  says: string
}

/**
 * The consumers whose figures are a regulatory obligation rather than an
 * internal choice. Counted from what each consumer *is* rather than flagged,
 * because the kinds are the model's own and a second list would drift from
 * them.
 */
const REGULATORY_KINDS: readonly UseCaseKind[] = ['statistical', 'supervisory', 'capital', 'accounting']

export function isRegulatory(useCase: UseCase): boolean {
  return REGULATORY_KINDS.includes(useCase.kind)
}

/**
 * WHAT A CHANGE TO A REPORT ACTUALLY REACHES, AND WHAT IT DOES NOT.
 *
 * Three tests, in order of how much they cost to satisfy. A row shares a term
 * with something being added or removed: the definition may move under it, so
 * it has to be looked at. A row sits in the same data product as something
 * being added: the build changes around it. Everything else is untouched, and
 * that is not a shrug — it is the finding.
 *
 * Null rather than a throw for a report the estate does not hold, because the
 * id arrives from a URL and a link to a report that was reset away is not a
 * crash.
 */
export function deltaFor(
  useCaseId: string,
  added: readonly string[],
  removed: readonly string[],
  period: Period,
  /**
   * A report the visitor raised themselves, which the record has never heard
   * of. Handed in rather than looked up, because this file may not read the
   * session — and a delta path that worked on the ten that shipped and not on
   * the one somebody made would be the eleventh consumer visibly not being one
   * of the others, on the path where that matters most.
   */
  raised?: { name: string; existing: readonly string[] },
): Delta | null {
  if (raised === undefined && !useCases.some((candidate) => candidate.id === useCaseId)) return null

  const useCaseName = raised?.name ?? useCaseById(useCaseId).name
  const existing =
    raised?.existing.slice() ?? requirementsForUseCase(useCaseId, period).map((requirement) => requirement.attributeId)

  const touched = [...added, ...removed].filter((id) => findAttribute(id) !== null)

  /* The terms the change moves, and the products it lands in. */
  const termsTouched = new Set(
    touched.map((id) => attributeById(id)).filter((attribute) => !attribute.orphan).map((attribute) => attribute.termId),
  )
  const productsTouched = new Set(
    touched.map((id) => productHolding(id)?.id).filter((id): id is string => id !== undefined),
  )

  const reexamine: ReexamineRow[] = []
  const unaffected: string[] = []

  for (const attributeId of existing) {
    const attribute = attributeById(attributeId)
    const sharesTerm = !attribute.orphan && termsTouched.has(attribute.termId)
    const sharesProduct = productsTouched.has(productHolding(attributeId)?.id ?? '')

    if (sharesTerm) {
      reexamine.push({
        attributeId,
        attributeName: attribute.name,
        why: `It reads ${termById(attribute.termId).name}, which this change also touches — so whatever is settled about that term settles under this row too.`,
      })
      continue
    }

    if (sharesProduct) {
      reexamine.push({
        attributeId,
        attributeName: attribute.name,
        why: `It is built in the same data product as something you are changing, so the rebuild moves around it even though what it means does not.`,
      })
      continue
    }

    unaffected.push(attributeId)
  }

  const removals: RemovalRow[] = removed
    .filter((id) => findAttribute(id) !== null)
    .map((attributeId) => {
      const others = useCasesForAttribute(attributeId, period).filter((id) => id !== useCaseId)

      return {
        attributeId,
        attributeName: attributeById(attributeId).name,
        stillAskedForBy: others,
        /*
          Nothing in an estate is ever switched off, because switching something
          off means knowing that nobody else needs it — and that is the question
          nobody can answer today. Here it can be answered, so it is.
        */
        says:
          others.length === 0
            ? `Nothing else asks for it as at ${periodLabel(period)}. Dropping it here would leave it sourced, stored and rebuilt every month for nobody — which is how estates accumulate.`
            : `${others.length} other ${others.length === 1 ? 'report still asks' : 'reports still ask'} for it, so dropping it here changes this report and nothing else. The feed stays.`,
      }
    })

  const downstream = downstreamOf(added, useCaseId, period)

  return {
    useCaseId,
    useCaseName,
    unaffected,
    reexamine,
    added: added.filter((id) => findAttribute(id) !== null),
    removed: removals,
    downstream,
    /*
      A clause about nothing is left out rather than printed at nought: *0 need
      re-examining, and 0 things downstream are affected* is two counts of no
      rows, and the sentence reads as though something had been found.
    */
    says:
      touched.length === 0
        ? `You have changed nothing yet, so nothing has to be re-examined and nothing downstream moves. All ${existing.length} requirements of ${useCaseName} stand as they were.`
        : `${
            unaffected.length === 0
              ? `Not one of the ${existing.length} requirements is untouched`
              : `${unaffected.length} of ${existing.length} requirements are untouched`
          }. ${
            reexamine.length === 0 && downstream.length === 0
              ? 'Nothing has to be re-examined and nothing downstream moves'
              : reexamine.length === 0
                ? `Nothing has to be re-examined, and ${downstream.length} ${downstream.length === 1 ? 'thing' : 'things'} downstream ${downstream.length === 1 ? 'is' : 'are'} affected`
                : downstream.length === 0
                  ? `${reexamine.length} ${reexamine.length === 1 ? 'needs' : 'need'} re-examining, and nothing downstream moves`
                  : `${reexamine.length} ${reexamine.length === 1 ? 'needs' : 'need'} re-examining, and ${downstream.length} ${downstream.length === 1 ? 'thing' : 'things'} downstream ${downstream.length === 1 ? 'is' : 'are'} affected`
          }.`,
  }
}

/** What sits below the rows being added: the products that would carry them, and who else reads those. */
function downstreamOf(added: readonly string[], useCaseId: string, period: Period): DownstreamRow[] {
  const rows: DownstreamRow[] = []
  const seen = new Set<string>()

  for (const attributeId of added) {
    if (findAttribute(attributeId) === null) continue

    const down = walk(lineageNodeId('attribute', attributeId), 'downstream', period)

    for (const step of down.steps) {
      if (step.node.kind !== 'data-product') continue
      if (seen.has(step.node.id)) continue
      seen.add(step.node.id)

      const product = dataProductById(step.node.modelId)
      rows.push({
        kind: product.kind === 'consumer-data-set' ? 'consumer-data-set' : 'data-product',
        id: product.id,
        name: product.name,
        why:
          product.kind === 'consumer-data-set'
            ? 'A consumer data set drawn from what this change touches — it is rebuilt with the change in it, for whoever it serves.'
            : 'The data product that would carry the new row, rebuilt every month.',
        regulatory: false,
      })
    }

    for (const otherId of useCasesForAttribute(attributeId, period)) {
      if (otherId === useCaseId || seen.has(otherId)) continue
      seen.add(otherId)

      const other = useCaseById(otherId)
      rows.push({
        kind: 'report',
        id: other.id,
        name: other.name,
        why: `${other.name} already asks for ${attributeById(attributeId).name}, so whatever this change settles about it settles under that report too.`,
        regulatory: isRegulatory(other),
      })
    }
  }

  return rows
}

/* ================================= C3 · a source or entity change, backwards */

export interface ImpactRow {
  kind: 'attribute' | 'data-product' | 'consumer-data-set' | 'report'
  id: string
  name: string
  /** Whether the row is a regulatory obligation. Only ever true of a report. */
  regulatory: boolean
  /**
   * Reports only: whether this one is reached through a consumer data set the
   * estate models, or through an extract it does not.
   *
   * The second is the dangerous half and it is why the report list is not
   * simply the walk's `consumers`. A report served by a modelled data set has
   * somebody who can be told; a report taking an extract straight out of a
   * product is downstream of this change with nothing anywhere recording that
   * it is, so nobody thinks to tell it. Reporting only the first would have the
   * environment understate its own blast radius — on the one path whose entire
   * job is not to.
   */
  throughAnExtract?: boolean
}

export interface Repair {
  what: string
  because: string
  /** The desk it would go to. A role, because that is where the lead time is. */
  waitingOn: string
}

export interface ChangeImpact {
  origin: string
  originLabel: string
  /** How many nodes the walk reached, so a caller can say it is the graph's own answer. */
  walked: number
  attributes: ImpactRow[]
  products: ImpactRow[]
  dataSets: ImpactRow[]
  reports: ImpactRow[]
  regulatoryCount: number
  /** The blast radius in one line, which is the first thing anybody asks for. */
  says: string
  /** Only after the impact. Forwards, and none of it signed here. */
  repairs: Repair[]
}

/**
 * The places a supplier change can start from: the registers of record standing
 * at the period, and the entities delivering into the estate. Both, because
 * they are genuinely different events — a register changing what it holds and a
 * legal entity ceasing to send — and an environment that offered only the first
 * would have nothing to say about the second, which is the one that actually
 * happens after an acquisition.
 */
export function impactOrigins(period: Period): { nodeId: string; id: string; name: string; kind: 'source' | 'entity' }[] {
  return [
    ...sourcesAsAt(period).map((source) => ({
      nodeId: lineageNodeId('source', source.id),
      id: source.id,
      name: source.name,
      kind: 'source' as const,
    })),
    ...entities.map((entity) => ({
      nodeId: lineageNodeId('entity', entity.id),
      id: entity.id,
      name: entity.name,
      kind: 'entity' as const,
    })),
  ]
}

export function changeImpact(originId: string, period: Period): ChangeImpact {
  /*
    One walk, the graph's own, with the direction as an argument. Everything
    below is a projection of `down.steps` — nothing here traverses anything.
  */
  const down = walk(originId, 'downstream', period)

  const attributes: ImpactRow[] = []
  const products: ImpactRow[] = []
  const dataSets: ImpactRow[] = []

  for (const step of down.steps) {
    if (step.node.kind === 'attribute') {
      attributes.push({ kind: 'attribute', id: step.node.modelId, name: step.node.label, regulatory: false })
      continue
    }

    if (step.node.kind === 'data-product') {
      const product = dataProductById(step.node.modelId)
      const row: ImpactRow = {
        kind: product.kind === 'consumer-data-set' ? 'consumer-data-set' : 'data-product',
        id: product.id,
        name: product.name,
        regulatory: false,
      }
      if (product.kind === 'consumer-data-set') dataSets.push(row)
      else products.push(row)
    }
  }

  /*
    The consumers the walk itself reached, plus the ones taking an extract that
    nothing models. The second group is the more dangerous of the two — nobody
    downstream of a change through an extract finds out about it — and dropping
    them because the graph has no edge for them would be the environment
    reporting a smaller blast radius than the real one.
  */
  const served = new Set([...down.consumers, ...down.takingAnExtract])

  /*
    Everybody asking for anything the walk reached. `down.consumers` alone is
    the consumers a *built* path carries this to, and for an entity origin the
    walk's own extract list is empty by construction — so a supplier that feeds
    143 attributes was reporting four affected reports where the real number is
    every report reading any of them. Counted from the demand register over the
    attributes the graph found, which is the register's question rather than a
    second traversal of the graph.
  */
  for (const row of attributes) {
    for (const useCaseId of useCasesForAttribute(row.id, period)) served.add(useCaseId)
  }

  const reports: ImpactRow[] = [...served].map((useCaseId) => {
    const useCase = useCaseById(useCaseId)
    return {
      kind: 'report' as const,
      id: useCase.id,
      name: useCase.name,
      regulatory: isRegulatory(useCase),
      throughAnExtract: !down.consumers.includes(useCaseId),
    }
  })

  const regulatoryCount = reports.filter((report) => report.regulatory).length

  return {
    origin: originId,
    originLabel: down.origin?.label ?? labelFor(originId, period),
    walked: down.steps.length,
    attributes,
    products,
    dataSets,
    reports,
    regulatoryCount,
    says:
      down.steps.length === 0
        ? `Nothing in the estate reads this as at ${periodLabel(period)}, so a change to it reaches nothing — which is an answer, and worth having before anybody spends a fortnight assuming otherwise.`
        : reaches(attributes.length, products.length, dataSets.length, reports.length, regulatoryCount),
    repairs: repairsFor(attributes, reports, period),
  }
}

/**
 * WHAT A CHANGE AT THE SOURCE REACHES, IN ONE LINE.
 *
 * Written once because it is said twice — the record's own impact, and the same
 * impact with the reports this visitor raised added to it — and the two copies
 * are exactly where a sentence starts saying different things about one figure.
 *
 * Each kind is named only where the change actually reaches one: *4 attributes,
 * 0 data products, 0 consumer data sets and 2 reports* spends three quarters of
 * the line on things nothing happened to. And *0 of them regulatory* is the good
 * news written as a nought, so it is said the way somebody would say it.
 */
export function reaches(
  attributes: number,
  products: number,
  dataSets: number,
  reports: number,
  regulatory: number,
): string {
  const kinds = [
    attributes === 0 ? null : `${attributes} ${attributes === 1 ? 'attribute' : 'attributes'}`,
    products === 0 ? null : `${products} data ${products === 1 ? 'product' : 'products'}`,
    dataSets === 0 ? null : `${dataSets} consumer data ${dataSets === 1 ? 'set' : 'sets'}`,
    reports === 0 ? null : `${reports} ${reports === 1 ? 'report' : 'reports'}`,
  ].filter((kind): kind is string => kind !== null)

  if (kinds.length === 0) return 'Nothing in the estate reads this, so a change to it reaches nothing.'

  const said = kinds.length === 1 ? kinds[0]! : `${kinds.slice(0, -1).join(', ')} and ${kinds[kinds.length - 1]}`

  if (reports === 0) return `${said}, and no report among them.`
  return `${said}, ${regulatory === 0 ? 'none of them regulatory' : `${regulatory} of them regulatory`}.`
}

/**
 * THE REPAIR, AND ONLY AFTER THE IMPACT.
 *
 * Three kinds, in the order they have to happen: find somewhere else for the
 * datum to come from, change the agreement that says who sends it, and
 * re-examine the derivations computed on top of it. None of them is signed
 * here — each names the desk it goes to, which is the same handover the intake
 * ends in and for the same reason.
 */
function repairsFor(attributes: ImpactRow[], reports: ImpactRow[], period: Period): Repair[] {
  if (attributes.length === 0) return []

  const repairs: Repair[] = []

  const withAlternative = attributes.filter((row) => goldenSourceAsAt(row.id, period).candidates.length > 1)
  const derived = attributes.filter((row) => findAttribute(row.id)?.derived === true)
  const regulatory = reports.filter((report) => report.regulatory)

  repairs.push({
    what:
      withAlternative.length === 0
        ? `Find a register for ${attributes.length} ${attributes.length === 1 ? 'attribute' : 'attributes'} — no second authoritative claim stands for any of them as at ${periodLabel(period)}.`
        : `Switch ${withAlternative.length} of the ${attributes.length} attributes to the second register already claiming them, and find one for the rest.`,
    because:
      withAlternative.length === 0
        ? 'Where one register is the only claimant, a change at it has no alternative to fall back on. That is not a data problem, it is a single point of failure nobody had counted.'
        : 'A second authoritative claim on a datum is normally a contest to resolve. Here it is the only thing standing between a supplier notice and a gap.',
    waitingOn: 'Data Sourcing',
  })

  repairs.push({
    what: `Amend the delivery agreements naming this, from the period the change takes effect.`,
    because:
      'A delivery agreement is a signed document with an authorised source list in prose. Nothing compares it against the registrations, which is how one comes to go on naming a register that has stopped answering.',
    waitingOn: 'the agreement owner',
  })

  if (derived.length > 0) {
    repairs.push({
      what: `Re-examine ${derived.length} derived ${derived.length === 1 ? 'attribute' : 'attributes'} computed on top of what changed.`,
      because:
        'A computed value is never better than what it is computed from, and a change at the source moves the inputs without moving the derivation — which is the failure that shows up as a reconciliation break months later.',
      waitingOn: 'the data product owner',
    })
  }

  if (regulatory.length > 0) {
    repairs.push({
      what: `Agree a change window with ${regulatory.length} regulatory ${regulatory.length === 1 ? 'report' : 'reports'}: ${regulatory.map((report) => report.name).join(' · ')}.`,
      because:
        'A regulatory return has a filing date somebody outside the bank set. The window this change can happen in is decided by those dates and not by whoever is making the change.',
      waitingOn: 'each affected report owner',
    })
  }

  return repairs
}
