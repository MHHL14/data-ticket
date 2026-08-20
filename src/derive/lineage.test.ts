import {
  brokenChains,
  lineageGraph,
  lineageNodeId,
  parseLineageNodeId,
  walk,
  whatBreaksIfThisChanges,
  whereItCameFrom,
} from './lineage'
import { buildFor, consumersServed, productHolding } from './build'
import { attributes } from '../model/attributes'
import { useCasesForAttribute } from '../model/requirements'
import { registrationsAsAt } from '../model/sources'
import { rulesForAttributeAsAt } from '../model/dqRules'
import { CURRENT_PERIOD } from '../model/periods'

/**
 * The graph is collected, not authored. Every edge below has to be traceable
 * to a relation one of the models already expresses — which is why these tests
 * check the walk against the derivations that were already answering half the
 * question, rather than against a list written here.
 */
describe('lineageGraph', () => {
  test('every edge names two nodes the graph actually holds', () => {
    const graph = lineageGraph(CURRENT_PERIOD)
    const ids = new Set(graph.nodes.map((node) => node.id))

    expect(graph.nodes.length).toBeGreaterThan(0)
    for (const edge of graph.edges) {
      expect(ids.has(edge.from)).toBe(true)
      expect(ids.has(edge.to)).toBe(true)
    }
  })

  test('a node id splits back into the kind and the model id it was made from', () => {
    // Rule, control and evidence ids carry colons of their own, so the split
    // has to be on the first one rather than on every one.
    expect(parseLineageNodeId(lineageNodeId('rule', 'days-past-due:r1'))).toEqual({
      kind: 'rule',
      modelId: 'days-past-due:r1',
    })
  })

  /**
   * The estate had fewer rules, fewer entities and fewer products in 2022, so
   * a graph drawn as at then is smaller. A graph that did not move with the
   * period would make every chain a claim about today wearing an earlier date.
   */
  test('walking as at an earlier period gives a smaller graph', () => {
    expect(lineageGraph('2022-03').nodes.length).toBeLessThan(lineageGraph(CURRENT_PERIOD).nodes.length)
    expect(lineageGraph('2022-03').edges.length).toBeLessThan(lineageGraph(CURRENT_PERIOD).edges.length)
  })
})

describe('walking in both directions', () => {
  test('a walk upstream from a consumer reaches a register of record', () => {
    const up = whereItCameFrom(lineageNodeId('use-case', 'anacredit'), CURRENT_PERIOD)
    const sources = up.steps.filter((step) => step.node.kind === 'source')

    expect(sources.length).toBeGreaterThan(0)
    expect(up.steps[0]!.node.id).toBe(lineageNodeId('use-case', 'anacredit'))
    expect(up.steps[0]!.via).toBeNull()
  })

  test('a walk downstream from a register of record reaches a consumer', () => {
    const down = whatBreaksIfThisChanges(lineageNodeId('source', 'arrears-register'), CURRENT_PERIOD)
    expect(down.steps.filter((step) => step.node.kind === 'use-case').length).toBeGreaterThan(0)
  })

  /**
   * One function, the direction reversed. Whatever an upstream walk from A
   * reaches at depth one, a downstream walk from that node reaches A back —
   * and if the two were two traversals they would eventually disagree.
   */
  test('the two directions are the same walk with the arrows turned round', () => {
    const origin = lineageNodeId('attribute', 'days-past-due')
    const up = whereItCameFrom(origin, CURRENT_PERIOD, 1)

    for (const step of up.steps.slice(1)) {
      const back = whatBreaksIfThisChanges(step.node.id, CURRENT_PERIOD, 1)
      expect(back.steps.map((candidate) => candidate.node.id)).toContain(origin)
    }
  })

  test('depth is honoured, and the walk says whether it ran out of graph or out of depth', () => {
    const origin = lineageNodeId('attribute', 'collateral-value')
    const shallow = walk(origin, 'upstream', CURRENT_PERIOD, 1)

    expect(Math.max(...shallow.steps.map((step) => step.depth))).toBe(1)
    expect(shallow.complete).toBe(false)
    expect(walk(origin, 'upstream', CURRENT_PERIOD, 20).complete).toBe(true)
  })

  /**
   * The chain has to say the same thing the requirements drawer already says
   * about the same attribute, because a visitor can hold the two open side by
   * side.
   */
  test('the chain for an attribute matches what its own drawer says built it', () => {
    const built = buildFor('collateral-value', CURRENT_PERIOD)
    const down = whatBreaksIfThisChanges(lineageNodeId('attribute', 'collateral-value'), CURRENT_PERIOD)
    const reachedDown = new Set(down.steps.map((step) => step.node.id))

    expect(reachedDown.has(lineageNodeId('data-product', built.product!.id))).toBe(true)
    for (const set of built.dataSets) {
      expect(reachedDown.has(lineageNodeId('data-product', set.id))).toBe(true)
    }

    /*
      The steps that build it are upstream of it, which is where the drawer
      puts them too — the chain into the product, not out of it. Every step the
      walk reaches is one that chain already names, and none is invented here.
      It is a subset rather than the whole chain on purpose: the year-end
      revaluation writes the same product from the market data store, which is
      the record for nothing this attribute is registered against, so nothing
      in the estate says it touches this column.
    */
    const up = whereItCameFrom(lineageNodeId('attribute', 'collateral-value'), CURRENT_PERIOD)
    const walked = up.steps.filter((step) => step.node.kind === 'transformation').map((step) => step.node.modelId)
    const named = built.chain.steps.map((step) => step.id)

    expect(walked.length).toBeGreaterThan(0)
    for (const step of walked) expect(named).toContain(step)
  })

  test('an upstream walk reaches the registers the sourcing block registered, and no others', () => {
    const up = whereItCameFrom(lineageNodeId('attribute', 'collateral-value'), CURRENT_PERIOD, 1)
    const reached = up.steps
      .filter((step) => step.node.kind === 'source')
      .map((step) => step.node.modelId)
      .sort()

    expect(reached).toEqual(registrationsAsAt('collateral-value', CURRENT_PERIOD).map((row) => row.sourceId).sort())
  })

  test('a walk downstream from an attribute reaches the rules that guard it', () => {
    const down = whatBreaksIfThisChanges(lineageNodeId('attribute', 'days-past-due'), CURRENT_PERIOD, 1)
    const rules = down.steps.filter((step) => step.node.kind === 'rule').map((step) => step.node.modelId).sort()

    expect(rules).toEqual(rulesForAttributeAsAt('days-past-due', CURRENT_PERIOD).map((rule) => rule.id).sort())
  })
})

/**
 * THE WALKED CONSUMERS ARE NOT THE REQUIREMENT REGISTER, AND THE GRAPH CARRIES
 * BOTH.
 *
 * A consumer data set carries a whole product, so it reaches consumers that
 * never asked for the attribute; and consumers that did ask often have no built
 * path at all and take an extract nothing models. An impact walk reporting one
 * of them tells the wrong people.
 */
describe('who is downstream', () => {
  test('the served consumers are the ones a built path actually reaches', () => {
    const down = whatBreaksIfThisChanges(lineageNodeId('attribute', 'days-past-due'), CURRENT_PERIOD)
    const product = productHolding('days-past-due')!

    expect(down.consumers.slice().sort()).toEqual(consumersServed(product.id, CURRENT_PERIOD).slice().sort())
    // And the walk itself gets there, which is the check that the estate
    // function and the graph have not come apart.
    expect(down.consumersWalked.slice().sort()).toEqual(down.consumers.slice().sort())
  })

  /**
   * WHO IS SERVED DOES NOT DEPEND ON HOW FAR SOMEBODY CHOSE TO WALK.
   *
   * The built path is five edges long. Counted off a two-edge walk it reported
   * every consumer as taking an extract, which is a statement about the depth
   * control dressed up as a finding about the estate.
   */
  test('the split holds at every depth, even where the walk has not reached the data set yet', () => {
    const shallow = whatBreaksIfThisChanges(lineageNodeId('attribute', 'days-past-due'), CURRENT_PERIOD, 2)
    const full = whatBreaksIfThisChanges(lineageNodeId('attribute', 'days-past-due'), CURRENT_PERIOD)

    expect(shallow.consumersWalked).toHaveLength(0)
    expect(shallow.consumers.slice().sort()).toEqual(full.consumers.slice().sort())
    expect(shallow.takingAnExtract.slice().sort()).toEqual(full.takingAnExtract.slice().sort())
  })

  test('the consumers that asked and have no built path are kept apart from them', () => {
    const down = whatBreaksIfThisChanges(lineageNodeId('attribute', 'days-past-due'), CURRENT_PERIOD)
    const asking = useCasesForAttribute('days-past-due', CURRENT_PERIOD)

    expect(down.takingAnExtract.length).toBeGreaterThan(0)
    for (const useCaseId of down.takingAnExtract) {
      expect(asking).toContain(useCaseId)
      expect(down.consumers).not.toContain(useCaseId)
    }
  })

  /**
   * And the served list is not a subset of the register either, which is the
   * part that surprises people: a data set carries a whole product, so it
   * delivers an attribute to consumers that never requested it.
   */
  test('a data set carries a product to consumers that never asked for what is in it', () => {
    const carriedUnasked = attributes.find((attribute) => {
      const product = productHolding(attribute.id)
      if (product === null) return false
      const asking = useCasesForAttribute(attribute.id, CURRENT_PERIOD)
      return consumersServed(product.id, CURRENT_PERIOD).some((useCaseId) => !asking.includes(useCaseId))
    })!

    expect(carriedUnasked).toBeDefined()

    const down = whatBreaksIfThisChanges(lineageNodeId('attribute', carriedUnasked.id), CURRENT_PERIOD)
    const asking = useCasesForAttribute(carriedUnasked.id, CURRENT_PERIOD)
    expect(down.consumers.some((useCaseId) => !asking.includes(useCaseId))).toBe(true)
  })
})

describe('where a chain breaks', () => {
  test('a chain through a step nobody wrote down is marked broken, and the step is named', () => {
    const up = whereItCameFrom(lineageNodeId('attribute', 'collateral-value'), CURRENT_PERIOD)
    const undocumented = up.breaks.filter((row) => row.kind === 'undocumented-transformation')

    expect(undocumented.length).toBeGreaterThan(0)
    expect(undocumented.some((row) => row.nodeId === lineageNodeId('transformation', 'align-legacy-collateral-keys'))).toBe(
      true,
    )

    // The edge is marked too, so a drawing of the chain can show the break
    // rather than describing it underneath.
    expect(up.edges.some((edge) => edge.broken && edge.from === undocumented[0]!.nodeId)).toBe(true)

    // And it breaks in the other direction as well: the steering pack nobody
    // wrote down is downstream of the same datum.
    const down = whatBreaksIfThisChanges(lineageNodeId('attribute', 'collateral-value'), CURRENT_PERIOD)
    expect(
      down.breaks.some((row) => row.nodeId === lineageNodeId('transformation', 'assemble-portfolio-mi')),
    ).toBe(true)
  })

  test('an attribute with no register says the chain stops rather than showing nothing', () => {
    const up = whereItCameFrom(lineageNodeId('attribute', 'subordination-level-adjusted'), CURRENT_PERIOD)
    expect(up.breaks.some((row) => row.kind === 'no-source')).toBe(true)
  })

  /**
   * A completeness percentage is not the output. The list of the specific
   * chains that break, and what breaks each one, is.
   */
  test('the chains that break are counted and each one names what broke it', () => {
    const broken = brokenChains(CURRENT_PERIOD)
    expect(broken.length).toBeGreaterThan(0)

    for (const chain of broken) {
      expect(chain.breaks.length).toBeGreaterThan(0)
      for (const row of chain.breaks) expect(row.says.length).toBeGreaterThan(0)
    }
  })

  test('a control with no assembled pack for the period is a break in the chain to proof', () => {
    const down = whatBreaksIfThisChanges(lineageNodeId('attribute', 'days-past-due'), '2026-05')
    expect(down.breaks.some((row) => row.kind === 'no-evidence')).toBe(true)
  })
})
