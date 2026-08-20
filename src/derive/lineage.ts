import type { BlockId } from '../model/types'
import { periodLabel, type Period } from '../model/periods'
import { attributeById, attributes, findAttribute } from '../model/attributes'
import { existsAsAt as termExistsAsAt, termById, terms } from '../model/terms'
import { lineageNodeId, parseLineageNodeId, type LineageNodeKind } from '../model/nodeIds'
import { useCaseById, useCases } from '../model/useCases'
import { requirementsAsAt, useCasesForAttribute } from '../model/requirements'
import { registrationsAsAt, sourceById, sourcesAsAt } from '../model/sources'
import { deliversIn, entities, entityById } from '../model/entities'
import { deliveryFor } from '../model/deliveries'
import { agreementFor, agreementInForceAsAt } from '../model/agreements'
import {
  dataProductById,
  dataProductsAsAt,
  existsAsAt as productExistsAsAt,
} from '../model/dataProducts'
import {
  findTransformation,
  inputsAsAt,
  transformationById,
  transformationsAsAt,
  type Transformation,
} from '../model/transformations'
import { findRule, ruleById, rulesAsAt } from '../model/dqRules'
import { runsIn } from '../model/dqRuns'
import { controlById, controlsAsAt, findControl, regimeLabel } from '../model/controls'
import { packFor } from '../model/evidence'
import { consumersServed, productHolding } from './build'

/**
 * THE CHAIN FROM A REPORTED FIGURE BACK TO THE SOURCE IT CAME FROM.
 *
 * Nothing here is a new model. Every edge below is a relation one of the four
 * blocks already expresses, collected into one typed list so it can be walked:
 * a term defines an attribute, a register is the record for it, a step reads
 * that register and writes a product, a set is assembled from products and
 * serves a consumer, a rule guards the attribute and runs every month, a
 * control stands over it and is evidenced — or is not.
 *
 * **No relation is invented here.** Two of them are joins across relations
 * rather than single fields, and both are stated rather than assumed. A step is
 * taken to produce an attribute where the step reads a register that is the
 * registered record for that attribute *and* writes a product that publishes
 * it — two model facts, joined, rather than a step-to-column mapping nobody in
 * this estate holds. And a product feeds a consumer data set through the
 * assembly step that reads it, rather than through the set's own `drawsFromIds`
 * list: the two say the same thing, and only the step can say whether anybody
 * wrote down what happens in between.
 *
 * **One walk, two directions.** `walk` takes a direction and reads the
 * adjacency the other way round; upstream and downstream are the same function
 * and cannot come apart. Two traversals would eventually disagree, and the
 * first place they disagreed would be an impact analysis that missed somebody.
 *
 * **The walked consumers are not the requirement register, and both are
 * carried.** A consumer data set carries a whole product, so it reaches
 * consumers that never asked for the attribute; and consumers that did ask
 * often have no built path at all and take an extract nothing in this estate
 * models. Reporting either one alone tells the wrong people, which is why they
 * are two fields on the walk and why the second is also reported as a break.
 *
 * **A completeness percentage is not the output.** `breaks` is: the specific
 * steps nobody wrote down, the attributes no register feeds, the controls with
 * no assembled pack for the month, and the consumers reached by nothing the
 * estate can draw.
 */

/* ========================================================== NODES AND EDGES */

/*
  The node kinds and the two functions that build and read a node id live in
  `model/nodeIds.ts` and are re-exported here, where every existing caller
  already looks for them. An id names an object; it counts nothing and no
  decision can change what one says — which is why it is the one thing a
  screen may reach for without going through the session layer, and why it
  had to stop living inside a derivation for that to be a rule with no
  exceptions in it.
*/
export { lineageNodeId, parseLineageNodeId, type LineageNodeKind } from '../model/nodeIds'

/**
 * Which of the four blocks a node belongs to. It is a property of the object
 * rather than of the screen it is drawn on — the same rule the touchpoints
 * follow — and it is what gives the drawing its four lanes.
 */
const LANES: Record<LineageNodeKind, BlockId> = {
  term: 'requirements',
  attribute: 'requirements',
  'use-case': 'requirements',
  delivery: 'sourcing',
  entity: 'sourcing',
  source: 'sourcing',
  transformation: 'integration',
  'data-product': 'integration',
  rule: 'quality',
  run: 'quality',
  control: 'quality',
  evidence: 'quality',
}

export interface LineageNode {
  /** `${kind}:${modelId}`, unique across every kind of object in the estate. */
  id: string
  kind: LineageNodeKind
  /** The id the model itself uses, for a caller opening the object's own drawer. */
  modelId: string
  label: string
  /** One line saying what kind of thing it is, in the estate's own words. */
  sub: string
  lane: BlockId
}

export type LineageEdgeKind =
  | 'defines'
  | 'delivered-by'
  | 'delivers-against'
  | 'record-for'
  | 'read-by'
  | 'produces'
  | 'writes'
  | 'carried-into'
  | 'serves'
  | 'asked-for-by'
  | 'checked-by'
  | 'ran-as'
  | 'stands-over'
  | 'evidenced-by'

export interface LineageEdge {
  from: string
  to: string
  kind: LineageEdgeKind
  /** What the relation says, in words, so a drawing never has to be decoded. */
  says: string
  /**
   * Whether the chain can be read across this edge. **False does not mean the
   * data does not flow** — every one of these steps runs every month. It means
   * nobody can say what happens in between.
   */
  broken: boolean
}

export interface LineageGraph {
  nodes: LineageNode[]
  edges: LineageEdge[]
}


/* ================================================================ COLLECTION */

class Collector {
  readonly nodes = new Map<string, LineageNode>()
  readonly edges: LineageEdge[] = []

  node(kind: LineageNodeKind, modelId: string, label: string, sub: string): string {
    const id = lineageNodeId(kind, modelId)
    if (!this.nodes.has(id)) this.nodes.set(id, { id, kind, modelId, label, sub, lane: LANES[kind] })
    return id
  }

  edge(from: string, to: string, kind: LineageEdgeKind, says: string, broken = false): void {
    this.edges.push({ from, to, kind, says, broken })
  }
}

/** Whether anybody can say what this step does. The break the whole block turns on. */
function stepIsBroken(step: Transformation): boolean {
  return !step.documented
}

function stepSub(step: Transformation): string {
  const where = step.where === 'outside-platform' ? 'a step run outside the platform by hand' : 'a step inside the platform'
  return step.documented ? where : `${where}, and nobody wrote down what it does`
}

/**
 * The attributes a step produces: the ones its output product publishes that
 * one of the registers it reads is the registered record for, as at the period.
 * Two model facts joined, rather than a step-to-column mapping nobody holds.
 */
function attributesProducedBy(step: Transformation, period: Period): string[] {
  const registers = new Set(
    inputsAsAt(step, period)
      .filter((input) => input.kind === 'source')
      .map((input) => input.id),
  )
  if (registers.size === 0) return []

  const output = dataProductById(step.output.id)
  return output.attributeIds.filter((attributeId) =>
    registrationsAsAt(attributeId, period).some((registration) => registers.has(registration.sourceId)),
  )
}

function collect(period: Period): LineageGraph {
  const into = new Collector()

  /* -------------------------------------------------- what it means */
  for (const term of terms) {
    if (!termExistsAsAt(term, period)) continue
    into.node('term', term.id, term.name, `a lexicon term, resting on ${term.basis}`)
  }

  for (const attribute of attributes) {
    const attributeNode = into.node(
      'attribute',
      attribute.id,
      attribute.name,
      attribute.cde ? 'a critical data element' : 'an attribute in the estate',
    )

    if (attribute.orphan) continue
    const term = termById(attribute.termId)
    if (!termExistsAsAt(term, period)) continue

    into.edge(
      lineageNodeId('term', term.id),
      attributeNode,
      'defines',
      `${term.name} is the lexicon term this attribute carries.`,
    )
  }

  for (const useCase of useCases) {
    into.node('use-case', useCase.id, useCase.name, `a consumer, ${useCase.cadence.toLowerCase()}, ${useCase.granularity.toLowerCase()}`)
  }

  /*
    The requirement is the edge rather than a node: it is the relation between a
    consumer and an attribute and carries nothing else a chain can pass through.
  */
  for (const requirement of requirementsAsAt(period)) {
    into.edge(
      lineageNodeId('attribute', requirement.attributeId),
      lineageNodeId('use-case', requirement.useCaseId),
      'asked-for-by',
      `${useCaseById(requirement.useCaseId).name} asked for it in ${periodLabel(requirement.raisedAt)}.`,
    )
  }

  /* ------------------------------------------- where it comes from */
  for (const source of sourcesAsAt(period)) {
    into.node(
      'source',
      source.id,
      source.name,
      source.authoritative ? 'a register of record' : 'a copy that is the record of nothing',
    )
  }

  for (const entity of entities) {
    if (!deliversIn(entity, period)) continue
    const entityNode = into.node('entity', entity.id, entity.name, 'a delivering entity')

    const delivery = deliveryFor(entity.id, period)
    if (delivery !== null) {
      /*
        The arrival is the far end of the upstream walk: "where did this come
        from" ends at a file that landed on a date, this complete and this late.
        So the delivery points at the entity rather than the other way round —
        everything downstream of the arrival depends on it.
      */
      const deliveryNode = into.node(
        'delivery',
        `${entity.id}:${period}`,
        `${entity.name} · ${periodLabel(period)}`,
        `${Math.round(delivery.completeness * 100)} per cent complete, ${
          delivery.daysLate === 0 ? 'inside the deadline' : `${delivery.daysLate} days late`
        }`,
      )
      into.edge(deliveryNode, entityNode, 'delivered-by', `${entity.name} delivered it for ${periodLabel(period)}.`)
    }

    const agreement = agreementFor(entity.id)
    if (!agreementInForceAsAt(agreement, period)) continue

    for (const sourceId of agreement.authorisedSourceIds) {
      const sourceNode = lineageNodeId('source', sourceId)
      if (!into.nodes.has(sourceNode)) continue
      into.edge(
        entityNode,
        sourceNode,
        'delivers-against',
        `The authorised source list for ${entity.name} names ${sourceById(sourceId).name}.`,
      )
    }
  }

  for (const attribute of attributes) {
    for (const registration of registrationsAsAt(attribute.id, period)) {
      const sourceNode = lineageNodeId('source', registration.sourceId)
      if (!into.nodes.has(sourceNode)) continue
      into.edge(
        sourceNode,
        lineageNodeId('attribute', attribute.id),
        'record-for',
        registration.claim,
      )
    }
  }

  /* ---------------------------------------------- how it gets built */
  for (const product of dataProductsAsAt(period)) {
    into.node(
      'data-product',
      product.id,
      product.name,
      product.kind === 'product' ? 'a data product' : 'a consumer data set',
    )
  }

  for (const product of dataProductsAsAt(period)) {
    if (product.kind !== 'consumer-data-set') continue
    for (const useCaseId of product.useCaseIds) {
      into.edge(
        lineageNodeId('data-product', product.id),
        lineageNodeId('use-case', useCaseId),
        'serves',
        `${product.name} was built for ${useCaseById(useCaseId).name}.`,
      )
    }
  }

  for (const step of transformationsAsAt(period)) {
    const stepNode = into.node('transformation', step.id, step.name, stepSub(step))
    const broken = stepIsBroken(step)
    const outputNode = lineageNodeId('data-product', step.output.id)

    for (const input of inputsAsAt(step, period)) {
      const inputNode = lineageNodeId(input.kind === 'source' ? 'source' : 'data-product', input.id)
      if (!into.nodes.has(inputNode)) continue
      into.edge(
        inputNode,
        stepNode,
        'read-by',
        `${step.name} reads it.`,
        broken,
      )
    }

    if (into.nodes.has(outputNode)) {
      into.edge(stepNode, outputNode, 'writes', `${step.name} writes ${dataProductById(step.output.id).name}.`, broken)

      for (const attributeId of attributesProducedBy(step, period)) {
        into.edge(
          stepNode,
          lineageNodeId('attribute', attributeId),
          'produces',
          `${step.name} is what turns the register into ${attributeById(attributeId).name.toLowerCase()}.`,
          broken,
        )
      }
    }
  }

  /*
    Which product carries the attribute onward. Counted from the products, so an
    attribute that moves between them moves in one place — and pointing from the
    attribute to the product rather than back keeps the walk column-level: a
    chain through one datum does not fan out into every other column the product
    happens to hold.
  */
  for (const attribute of attributes) {
    const product = productHolding(attribute.id)
    if (product === null || !productExistsAsAt(product, period)) continue
    into.edge(
      lineageNodeId('attribute', attribute.id),
      lineageNodeId('data-product', product.id),
      'carried-into',
      `${product.name} publishes it.`,
    )
  }

  /* --------------------------- can we trust it, and can we prove it */
  for (const rule of rulesAsAt(period)) {
    const ruleNode = into.node('rule', rule.id, rule.checks, `a ${rule.category} check`)
    into.edge(
      lineageNodeId('attribute', rule.attributeId),
      ruleNode,
      'checked-by',
      `A ${rule.category} check guards it.`,
    )
  }

  for (const run of runsIn(period)) {
    const runNode = into.node(
      'run',
      `${run.ruleId}:${run.entityId}:${run.period}`,
      `${entityById(run.entityId).name} · ${periodLabel(run.period)}`,
      run.outcome === 'passed'
        ? 'the check passed'
        : run.outcome === 'deviated'
          ? `${run.recordsDeviating} of ${run.recordsChecked} records deviated`
          : 'the check did not run',
    )
    into.edge(lineageNodeId('rule', run.ruleId), runNode, 'ran-as', `It ran at ${entityById(run.entityId).name}.`)
  }

  for (const control of controlsAsAt(period)) {
    const controlNode = into.node(
      'control',
      control.id,
      regimeLabel(control.regime),
      `a control regime, signed by ${control.signedBy}`,
    )
    into.edge(
      lineageNodeId('attribute', control.attributeId),
      controlNode,
      'stands-over',
      `${regimeLabel(control.regime)} stands over it, ${control.cadence.toLowerCase()}.`,
    )

    const pack = packFor(control.id, period)
    if (pack === null) continue
    const packNode = into.node(
      'evidence',
      pack.id,
      `Evidence pack · ${periodLabel(pack.period)}`,
      `assembled by working day ${pack.assembledOnDay}, signed on day ${pack.signedOffOnDay}`,
    )
    into.edge(controlNode, packNode, 'evidenced-by', pack.occasion)
  }

  return { nodes: [...into.nodes.values()], edges: into.edges }
}

/**
 * Built once per period and kept. The data is immutable and the collection is
 * pure, so the second ask is the same graph — and the screens ask for it on
 * every render.
 */
const GRAPHS = new Map<Period, LineageGraph>()

export function lineageGraph(period: Period): LineageGraph {
  const cached = GRAPHS.get(period)
  if (cached) return cached

  const graph = collect(period)
  GRAPHS.set(period, graph)
  return graph
}

interface Adjacency {
  byId: Map<string, LineageNode>
  out: Map<string, LineageEdge[]>
  into: Map<string, LineageEdge[]>
}

const ADJACENCY = new Map<Period, Adjacency>()

function adjacency(period: Period): Adjacency {
  const cached = ADJACENCY.get(period)
  if (cached) return cached

  const graph = lineageGraph(period)
  const built: Adjacency = {
    byId: new Map(graph.nodes.map((node) => [node.id, node])),
    out: new Map(),
    into: new Map(),
  }

  for (const edge of graph.edges) {
    const outgoing = built.out.get(edge.from)
    if (outgoing) outgoing.push(edge)
    else built.out.set(edge.from, [edge])

    const incoming = built.into.get(edge.to)
    if (incoming) incoming.push(edge)
    else built.into.set(edge.to, [edge])
  }

  ADJACENCY.set(period, built)
  return built
}

export function findLineageNode(id: string, period: Period): LineageNode | null {
  return adjacency(period).byId.get(id) ?? null
}

/* ===================================================================== WALK */

export type LineageDirection = 'upstream' | 'downstream'

export type LineageBreakKind =
  | 'undocumented-transformation'
  | 'no-source'
  | 'no-evidence'
  | 'extract-not-modelled'

export interface LineageBreak {
  kind: LineageBreakKind
  /** The node the chain stops at, or the one it cannot be read through. */
  nodeId: string
  label: string
  says: string
}

export interface LineageStep {
  node: LineageNode
  /** How many edges from the origin. Zero is the origin itself. */
  depth: number
  /** The edge that reached it. Null for the origin. */
  via: LineageEdge | null
}

export interface LineageWalk {
  origin: LineageNode | null
  direction: LineageDirection
  period: Period
  /** The limit asked for, so a caller can say whether it bound. */
  depth: number
  /** Every node reached, origin first, in the order the walk found them. */
  steps: LineageStep[]
  edges: LineageEdge[]
  breaks: LineageBreak[]
  /**
   * Downstream only: the consumers a built path actually carries this to. For
   * an attribute it is the estate's answer rather than the bounded walk's —
   * see below — because who is served does not depend on how far somebody
   * chose to walk.
   */
  consumers: string[]
  /**
   * The consumers this particular walk reached through a `serves` edge. Equal
   * to `consumers` once the walk is complete, and smaller while it is bound.
   */
  consumersWalked: string[]
  /**
   * Downstream only: the consumers that asked for it and have no built path.
   * They are downstream of this too, through an extract nobody models.
   */
  takingAnExtract: string[]
  /** False where the depth limit stopped the walk rather than the graph running out. */
  complete: boolean
}

const NOWHERE: Omit<LineageWalk, 'origin' | 'direction' | 'period' | 'depth'> = {
  steps: [],
  edges: [],
  breaks: [],
  consumers: [],
  consumersWalked: [],
  takingAnExtract: [],
  complete: true,
}

/**
 * ONE WALK, AND THE DIRECTION IS AN ARGUMENT.
 *
 * *Where did this come from* reads the incoming edges; *what breaks if this
 * changes* reads the outgoing ones. Everything else — the ordering, the depth,
 * the breaks — is identical, because they are the same question asked from
 * opposite ends and two traversals would eventually answer it differently.
 */
export function walk(
  originId: string,
  direction: LineageDirection,
  period: Period,
  depth = Number.POSITIVE_INFINITY,
): LineageWalk {
  const graph = adjacency(period)
  const origin = graph.byId.get(originId) ?? null

  if (origin === null) return { origin: null, direction, period, depth, ...NOWHERE }

  const steps: LineageStep[] = [{ node: origin, depth: 0, via: null }]
  const edges: LineageEdge[] = []
  const seen = new Set([originId])
  let complete = true

  for (let at = 0; at < steps.length; at += 1) {
    const step = steps[at]!
    if (step.depth >= depth) {
      // Only a node with somewhere left to go makes the walk incomplete: a
      // leaf at the limit did not stop, it ended.
      const onward = (direction === 'downstream' ? graph.out : graph.into).get(step.node.id) ?? []
      if (onward.length > 0) complete = false
      continue
    }

    for (const edge of (direction === 'downstream' ? graph.out : graph.into).get(step.node.id) ?? []) {
      const nextId = direction === 'downstream' ? edge.to : edge.from
      edges.push(edge)
      if (seen.has(nextId)) continue

      const node = graph.byId.get(nextId)
      if (node === undefined) continue

      seen.add(nextId)
      steps.push({ node, depth: step.depth + 1, via: edge })
    }
  }

  /**
   * Read off the edges rather than off how each node happened to be reached
   * first. A consumer is usually met through the requirement register before
   * the built path gets to it — `asked-for-by` is one edge from the attribute,
   * the data set is five — and taking the first arrival would have reported
   * every served consumer as an extract reader.
   */
  const consumersWalked =
    direction === 'downstream'
      ? [
          ...new Set(
            edges
              .filter((edge) => edge.kind === 'serves' && seen.has(edge.to))
              .map((edge) => parseLineageNodeId(edge.to).modelId),
          ),
        ]
      : []

  /**
   * WHO IS SERVED IS A PROPERTY OF THE DATUM, NOT OF HOW FAR SOMEBODY CHOSE TO
   * WALK.
   *
   * The built path from an attribute to a consumer is five edges long — the
   * product, the assembly step, the set, the consumer — and a reader looking at
   * two edges of it has not walked it yet. Counted off the bounded walk, that
   * read "9 of the 9 consumers have no built path to it" on a screen showing a
   * chain two edges deep, which is a statement about the depth control wearing
   * the clothes of a finding about the estate.
   *
   * So for an attribute the split comes from the estate, through the same
   * function `derive/quality` reports a deviation's consumers with — one
   * arithmetic, two blocks. `consumersWalked` is kept beside it so the two can
   * be checked against each other at full depth, which is where they must agree.
   */
  const servedByEstate = origin.kind === 'attribute' && direction === 'downstream'
  const consumers = servedByEstate ? servedThrough(origin.modelId, period) : consumersWalked

  return {
    origin,
    direction,
    period,
    depth,
    steps,
    edges,
    breaks: breaksIn(steps, edges, period, consumers, direction),
    consumers,
    consumersWalked,
    takingAnExtract:
      direction === 'downstream' && origin.kind === 'attribute'
        ? useCasesForAttribute(origin.modelId, period).filter((useCaseId) => !consumers.includes(useCaseId))
        : [],
    complete,
  }
}

/** Where did this come from. */
export function whereItCameFrom(originId: string, period: Period, depth?: number): LineageWalk {
  return walk(originId, 'upstream', period, depth)
}

/** What breaks if this changes. */
export function whatBreaksIfThisChanges(originId: string, period: Period, depth?: number): LineageWalk {
  return walk(originId, 'downstream', period, depth)
}

/**
 * THE SPECIFIC BREAKS, WHICH IS THE OUTPUT — NOT A PERCENTAGE.
 *
 * Four things stop a chain being readable end to end, and each one costs
 * something different to fix, which is why they are four kinds rather than one
 * count. A step nobody described: the chain runs and cannot be explained. An
 * attribute no register feeds: the chain has no beginning. A control with no
 * pack for the month: the chain to proof has no end. And a consumer reached by
 * nothing the estate draws: an extract, invisible from every screen.
 */
function breaksIn(
  steps: LineageStep[],
  edges: LineageEdge[],
  period: Period,
  consumers: string[],
  direction: LineageDirection,
): LineageBreak[] {
  const found: LineageBreak[] = []
  const already = new Set<string>()

  const add = (kind: LineageBreakKind, nodeId: string, label: string, says: string): void => {
    const key = `${kind}:${nodeId}`
    if (already.has(key)) return
    already.add(key)
    found.push({ kind, nodeId, label, says })
  }

  const reached = new Map(steps.map((step) => [step.node.id, step.node]))

  for (const edge of edges) {
    if (!edge.broken) continue
    /*
      Whichever end of it is the step, not whichever end the arrow happens to
      point at. A broken edge is broken because of the step it touches, and the
      step is upstream of it half the time — reading the target alone reported
      no break at all on a chain one edge deep, which is precisely the depth a
      reader looks at first.
    */
    const ends = [reached.get(edge.to), reached.get(edge.from)]
    const node = ends.find((candidate) => candidate?.kind === 'transformation')
    if (node === undefined) continue

    add(
      'undocumented-transformation',
      node.id,
      node.label,
      `${node.label} runs every month and nobody ever wrote down what it does, so a figure that passes through it can be traced but not explained.`,
    )
  }

  for (const step of steps) {
    if (step.node.kind === 'attribute') {
      if (registrationsAsAt(step.node.modelId, period).length === 0) {
        add(
          'no-source',
          step.node.id,
          step.node.label,
          `No register is registered for ${step.node.label.toLowerCase()} as at ${periodLabel(
            period,
          )}, so the chain stops here rather than reaching an origin.`,
        )
      }
      continue
    }

    if (step.node.kind === 'control' && packFor(step.node.modelId, period) === null) {
      add(
        'no-evidence',
        step.node.id,
        step.node.label,
        `No evidence pack has been assembled for ${periodLabel(
          period,
        )} under ${step.node.label}, so proving the month would start from nothing.`,
      )
    }
  }

  if (direction === 'downstream') {
    const origin = steps[0]!.node
    if (origin.kind === 'attribute') {
      const asking = useCasesForAttribute(origin.modelId, period)
      const extract = asking.filter((useCaseId) => !consumers.includes(useCaseId))

      if (extract.length > 0) {
        add(
          'extract-not-modelled',
          origin.id,
          origin.label,
          `${extract.length} of the ${asking.length} consumers that asked for it have no built path to it — ${extract
            .map((useCaseId) => useCaseById(useCaseId).name)
            .join(', ')} take an extract, and nothing in this estate models where that extract goes.`,
        )
      }
    }
  }

  return found
}

/* ============================================================ BROKEN CHAINS */

export interface BrokenChain {
  useCaseId: string
  useCaseName: string
  /** How many nodes the chain behind this consumer holds, as at the period. */
  size: number
  breaks: LineageBreak[]
}

/**
 * The chain behind every consumer, walked upstream, and what breaks each one.
 * A list rather than a share: "84 per cent complete" is a figure a management
 * team can neither check nor act on, and the four things below are each a
 * different piece of work.
 */
export function brokenChains(period: Period): BrokenChain[] {
  return useCases
    .map((useCase) => {
      const up = whereItCameFrom(lineageNodeId('use-case', useCase.id), period)
      return { useCaseId: useCase.id, useCaseName: useCase.name, size: up.steps.length, breaks: up.breaks }
    })
    .filter((chain) => chain.breaks.length > 0)
}

/**
 * The chain a figure is most often asked about: one attribute, end to end.
 * Exposed so a screen and a drawer ask for the same thing rather than each
 * composing its own.
 */
export function chainFor(attributeId: string, direction: LineageDirection, period: Period, depth?: number): LineageWalk {
  return walk(lineageNodeId('attribute', attributeId), direction, period, depth)
}

/** What the estate's own products say this attribute reaches, for a caller comparing the two. */
export function servedThrough(attributeId: string, period: Period): string[] {
  const product = productHolding(attributeId)
  return product === null ? [] : consumersServed(product.id, period)
}

/**
 * The step behind a node id, for a caller holding only the id.
 *
 * A node the graph does not hold at this period may still be something the
 * model knows the name of — an attribute that had not been requested yet, a
 * control that came into force later — so the model is asked second.
 *
 * And where the model does not hold it either, the id itself. Node ids arrive
 * from URLs now that Prove walks a chain from an address, and a label lookup
 * that threw on a hand-edited hash would take the whole screen down rather than
 * say that nothing goes by that name.
 */
export function labelFor(nodeId: string, period: Period): string {
  const node = findLineageNode(nodeId, period)
  if (node !== null) return node.label

  const { kind, modelId } = parseLineageNodeId(nodeId)
  switch (kind) {
    case 'attribute':
      return findAttribute(modelId)?.name ?? modelId
    case 'transformation':
      return findTransformation(modelId)?.name ?? modelId
    case 'rule':
      return findRule(modelId)?.checks ?? modelId
    case 'control': {
      const control = findControl(modelId)
      return control === null ? modelId : regimeLabel(control.regime)
    }
    default:
      return modelId
  }
}
