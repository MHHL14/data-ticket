import { changeImpact, deltaFor, impactOrigins } from './change'
import { requirementsForUseCase } from '../model/requirements'
import { lineageNodeId, walk } from './lineage'
import { useCases } from '../model/useCases'

const AT = '2026-06'

/**
 * THE OTHER TWO WAYS SOMETHING NEW ARRIVES.
 *
 * Both are the same chain as the first, entered somewhere else, and each one
 * has exactly one thing it must be able to say that the intake cannot.
 *
 * A delta must be able to say **what does not have to be redone**. That is the
 * whole reason the common case should be cheap, and it is the answer nobody can
 * give today without redoing the intake to find out.
 *
 * A source change must lead with **impact** and only then offer repair. Leading
 * with the repair would be proposing a fix before anybody had established what
 * was broken, which is precisely how a supplier's notice turns into a year.
 */

describe('a change to a report that already exists', () => {
  const REPORT = 'credit-risk-mi'

  test('reports what stays untouched, and that set is most of the report', () => {
    const delta = deltaFor(REPORT, ['pd-ifrs9-lifetime'], [], AT)!
    const total = requirementsForUseCase(REPORT, AT).length

    expect(delta.unaffected.length).toBeGreaterThan(0)
    /*
      The claim the path is built on. If adding one requirement disturbed half a
      report, there would be nothing to argue: this would be as expensive as
      raising a new one, which is the situation today.
    */
    expect(delta.unaffected.length).toBeGreaterThan(total / 2)
    expect(delta.unaffected.length + delta.reexamine.length).toBe(total)
  })

  test('every row is in exactly one of the three sets', () => {
    const delta = deltaFor(REPORT, ['pd-ifrs9-lifetime'], ['days-past-due'], AT)!
    const existing = requirementsForUseCase(REPORT, AT).map((requirement) => requirement.attributeId)

    for (const attributeId of existing) {
      const inUnaffected = delta.unaffected.includes(attributeId)
      const inReexamine = delta.reexamine.some((row) => row.attributeId === attributeId)
      expect([inUnaffected, inReexamine].filter(Boolean)).toHaveLength(1)
    }
  })

  /**
   * A removal is not a quieter addition. Taking a datum out of a report is
   * where an estate's rubbish accumulates — nothing is ever switched off,
   * because switching something off means knowing nobody else needs it — so the
   * delta has to say who else is still asking.
   */
  test('says who else still asks for something being removed', () => {
    const delta = deltaFor(REPORT, [], ['days-past-due'], AT)!
    const removal = delta.removed.find((row) => row.attributeId === 'days-past-due')!

    expect(removal.stillAskedForBy.length).toBeGreaterThan(0)
    expect(removal.stillAskedForBy).not.toContain(REPORT)
  })

  test('names what downstream is affected, and nothing that is not', () => {
    const delta = deltaFor(REPORT, ['pd-ifrs9-lifetime'], [], AT)!

    expect(delta.downstream.length).toBeGreaterThan(0)
    for (const row of delta.downstream) expect(row.why).not.toBe('')
  })

  test('a delta that changes nothing says so rather than reporting an empty change', () => {
    const delta = deltaFor(REPORT, [], [], AT)!

    expect(delta.reexamine).toEqual([])
    expect(delta.says).toContain('nothing')
  })

  test('refuses a report the estate does not hold rather than inventing one', () => {
    expect(deltaFor('not-a-report', ['days-past-due'], [], AT)).toBeNull()
  })
})

describe('a change at the source, run backwards', () => {
  const ORIGIN = lineageNodeId('source', impactOrigins(AT)[0]!.id)

  test('offers origins a supplier change could actually start from', () => {
    const origins = impactOrigins(AT)

    expect(origins.length).toBeGreaterThan(1)
    for (const origin of origins) expect(origin.name).not.toBe('')
  })

  /**
   * THE ONE THAT MATTERS ARCHITECTURALLY.
   *
   * The walk is the lineage graph's, with the direction as an argument, and it
   * is not a second traversal written for this screen. Two traversals of one
   * graph would eventually disagree, and this environment cannot survive a
   * chain that says two different things on two screens.
   */
  test('walks the lineage graph downstream rather than traversing it again', () => {
    const impact = changeImpact(ORIGIN, AT)
    const expected = walk(ORIGIN, 'downstream', AT)

    expect(impact.walked).toBe(expected.steps.length)
    for (const attribute of impact.attributes) {
      expect(expected.steps.some((step) => step.node.kind === 'attribute' && step.node.modelId === attribute.id)).toBe(
        true,
      )
    }
  })

  test('reports impact in every layer the chain runs through', () => {
    const impact = changeImpact(ORIGIN, AT)

    expect(impact.attributes.length).toBeGreaterThan(0)
    expect(impact.reports.length).toBeGreaterThan(0)
  })

  /**
   * Which of the affected reports are regulatory is the field that decides
   * whether this is a conversation or an incident, and it is the first thing
   * anybody asks. Counted from what each consumer is, not asserted.
   */
  test('says which of the affected reports are regulatory', () => {
    const impact = changeImpact(ORIGIN, AT)
    const regulatory = impact.reports.filter((report) => report.regulatory)

    expect(regulatory.length).toBeGreaterThan(0)
    expect(impact.regulatoryCount).toBe(regulatory.length)
    expect(impact.says).toContain('regulatory')
  })

  /** Impact first. A repair offered before the blast radius is drawn is a fix for something nobody has established. */
  test('offers repairs only after the impact, and every one names a desk', () => {
    const impact = changeImpact(ORIGIN, AT)

    expect(impact.repairs.length).toBeGreaterThan(0)
    for (const repair of impact.repairs) {
      expect(repair.waitingOn).not.toBe('')
      expect(repair.because).not.toBe('')
    }
  })

  test('an origin the graph does not hold answers an empty impact rather than throwing', () => {
    const impact = changeImpact('source:nothing-here', AT)

    expect(impact.attributes).toEqual([])
    expect(impact.says).toContain('nothing')
  })

  /**
   * An entity falling away is the other half of this path, and it is not a
   * register: it is a supplier that stops sending. The walk is the same one and
   * the answer is in the same shape, which is the point of the direction being
   * an argument.
   */
  test('answers the same shape for an entity as for a register', () => {
    const impact = changeImpact(lineageNodeId('entity', 'mainbank'), AT)

    expect(impact.attributes.length).toBeGreaterThan(0)
    expect(impact.reports.length).toBeGreaterThan(0)
    expect(useCases.some((useCase) => impact.reports.some((report) => report.id === useCase.id))).toBe(true)
  })
})
