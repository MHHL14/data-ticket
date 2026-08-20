import {
  CONTROL_REGIMES,
  controlById,
  controls,
  controlsForAttribute,
  controlsAsAt,
  criticalElementsWithoutControl,
  elementsWithStackedControls,
  missingChecks,
  rulesRequiredBy,
  whyNoControl,
} from './controls'
import { attributeById, attributes } from './attributes'
import { criticalElementsWithoutRule, ruleById, rulesForAttribute } from './dqRules'
import { CURRENT_PERIOD, recordIndex } from './periods'

/**
 * The control regime over the critical data elements. A control is not a
 * check: it is somebody's answer to "prove it", which means it names what has
 * to run, what counts as proof, and who signs. What is interesting is which
 * critical elements have one — and the two quite different reasons the rest
 * do not.
 */
describe('controls', () => {
  test('every control is over a critical data element and names a regime', () => {
    for (const control of controls) {
      expect(attributeById(control.attributeId).cde).toBe(true)
      expect(CONTROL_REGIMES).toContain(control.regime)
      expect(control.proof.length).toBeGreaterThan(0)
      expect(control.signedBy.length).toBeGreaterThan(0)
    }
  })

  test('every control id is its own, and controlById refuses one that is not', () => {
    expect(new Set(controls.map((control) => control.id)).size).toBe(controls.length)
    expect(() => controlById('no-such-control')).toThrow()
  })

  /**
   * A control with nothing running under it is a promise rather than a
   * control. Where nothing checks the datum, nobody set one up — which is why
   * the uncovered population below is the rule catalogue's gap seen from the
   * other side rather than a second list.
   */
  test('no control stands over an element nothing checks', () => {
    for (const control of controls) {
      expect(rulesRequiredBy(control).length).toBeGreaterThan(0)
      for (const rule of rulesRequiredBy(control)) {
        expect(rule.attributeId).toBe(control.attributeId)
        expect(control.requires).toContain(rule.category)
      }
    }

    for (const attribute of criticalElementsWithoutRule()) {
      expect(controlsForAttribute(attribute.id)).toHaveLength(0)
    }
  })

  test('no control predates the checks it requires', () => {
    for (const control of controls) {
      const earliest = Math.min(...rulesRequiredBy(control).map((rule) => recordIndex(rule.inForceFrom)))
      expect(recordIndex(control.since)).toBeGreaterThanOrEqual(earliest)
    }
  })

  test('fewer controls stand at the start of the record than at the end', () => {
    expect(controlsAsAt('2022-01').length).toBeLessThan(controlsAsAt(CURRENT_PERIOD).length)
    expect(controlsAsAt(CURRENT_PERIOD)).toHaveLength(controls.length)
  })

  /**
   * THE UNCOVERED CRITICAL ELEMENTS, AND THE TWO REASONS.
   *
   * Most have nothing checking them at all. The rest are checked perfectly
   * well and carry the wrong checks for the framework that claims them, or are
   * asked for only by consumers no framework covers at all. The three cost
   * quite different things to fix, so the model keeps them apart.
   */
  test('critical elements with no control at all are counted, and every one has a reason', () => {
    const uncovered = criticalElementsWithoutControl()
    expect(uncovered.length).toBeGreaterThanOrEqual(12)

    for (const attribute of uncovered) {
      expect(attribute.cde).toBe(true)
      expect(controlsForAttribute(attribute.id)).toHaveLength(0)
      expect(whyNoControl(attribute.id)).not.toBeNull()
    }

    // And all three causes are real in this estate, because a single count
    // hides three decisions that cost quite different things.
    const reasons = new Set(uncovered.map((attribute) => whyNoControl(attribute.id)))
    expect(reasons.has('nothing-checks-it')).toBe(true)
    expect(reasons.has('the-checks-it-has-are-not-the-ones-asked-for')).toBe(true)

    // An element something does stand over has no reason to give.
    for (const control of controls) expect(whyNoControl(control.attributeId)).toBeNull()

    // Every critical element the rule catalogue leaves unguarded is in here,
    // counted the same way rather than recounted differently.
    for (const attribute of criticalElementsWithoutRule()) {
      expect(uncovered.map((candidate) => candidate.id)).toContain(attribute.id)
    }
  })

  /**
   * Where two regimes both claim a datum, two controls stand over it, signed
   * by two different people, asking for overlapping evidence. Nobody decided
   * that; it is what happens when control frameworks are written one regime at
   * a time.
   */
  test('some elements carry two controls, signed by different people', () => {
    const stacked = elementsWithStackedControls()
    expect(stacked.length).toBeGreaterThan(3)

    for (const attribute of stacked) {
      const over = controlsForAttribute(attribute.id)
      expect(over.length).toBeGreaterThan(1)
      expect(new Set(over.map((control) => control.regime)).size).toBe(over.length)
      expect(new Set(over.map((control) => control.signedBy)).size).toBe(over.length)
    }
  })

  test('a control asking for a check nothing provides says so', () => {
    const short = controls.filter((control) => missingChecks(control).length > 0)
    expect(short.length).toBeGreaterThan(0)

    for (const control of short) {
      for (const category of missingChecks(control)) {
        expect(control.requires).toContain(category)
        expect(rulesForAttribute(control.attributeId).some((rule) => rule.category === category)).toBe(false)
      }
    }
  })

  test('nothing outside the critical population carries a control', () => {
    const covered = new Set(controls.map((control) => control.attributeId))
    for (const attribute of attributes) {
      if (!attribute.cde) expect(covered.has(attribute.id)).toBe(false)
    }
  })

  test('every rule a control requires is a rule the catalogue holds', () => {
    for (const control of controls) {
      for (const rule of rulesRequiredBy(control)) expect(ruleById(rule.id)).toBe(rule)
    }
  })
})
