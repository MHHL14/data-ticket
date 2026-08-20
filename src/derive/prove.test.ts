import { originArtefact, originOf, packArtefact, packAssembly, reproduce } from './prove'
import { coverageOfControlsAsAt, uncoveredAsAt } from './coverageOfControls'
import { lineageNodeId, whereItCameFrom } from './lineage'
import { requirementsForUseCase } from '../model/requirements'
import { useCaseById } from '../model/useCases'
import { controls } from '../model/controls'
import { packFor } from '../model/evidence'
import { CURRENT_PERIOD } from '../model/periods'

/**
 * SHOW IT, AND SHOW THAT IT HOLDS.
 *
 * Four paths, and the fourth is the one this whole block is finally judged on.
 * Reproducing a past period is the requirement model validation actually has,
 * and it is the path leaning hardest on what does not exist yet — which is why
 * the tests below check that the environment says what it *cannot* do as
 * plainly as what it can.
 *
 * Nothing here recounts a figure another derivation already counts. Coverage in
 * particular is asserted to be the same object plan 5 derives, because a second
 * count of the critical elements nothing watches would eventually disagree with
 * the quality block on the estate's most quotable number.
 */

const AT = CURRENT_PERIOD

const attributesOf = (useCaseId: string, period: string) =>
  requirementsForUseCase(useCaseId, period).map((requirement) => requirement.attributeId)

describe('showing the origin', () => {
  const chain = originOf(lineageNodeId('attribute', 'default-status'), AT)

  test('walks the chain the lineage graph walks, and does not walk it again', () => {
    expect(chain.walk).toEqual(whereItCameFrom(lineageNodeId('attribute', 'default-status'), AT))
    expect(chain.walk.steps.length).toBeGreaterThan(1)
    expect(chain.label).not.toBe('')
  })

  /** An artefact somebody can put in a folder, which is the whole point of the path. */
  test('exports as text carrying the period, the chain and the breaks', () => {
    const artefact = originArtefact(chain)

    expect(artefact).toContain('Jun 2026')
    expect(artefact).toContain(chain.label)
    for (const step of chain.walk.steps) expect(artefact).toContain(step.node.label)
    for (const gap of chain.walk.breaks) expect(artefact).toContain(gap.says)
  })

  test('a node the estate does not hold answers a walk that reaches nothing', () => {
    expect(originOf('attribute:nothing-like-this', AT).walk.steps).toEqual([])
  })
})

describe('assembling an evidence pack', () => {
  const control = controls[0]!

  test('says what ran, on what, with what result, and who has to sign', () => {
    const assembly = packAssembly(control.id, AT)!

    expect(assembly.runs.length).toBeGreaterThan(0)
    expect(assembly.passed + assembly.deviated + assembly.notRun).toBe(assembly.runs.length)
    expect(assembly.signedOffBy).toBe(control.signedBy)
  })

  /**
   * The finding, and it is not the pack — it is that most months have none.
   * The cost of assembling one is read from the evidence model's own
   * arithmetic rather than restated here, so it moves when the estate does.
   */
  test('says whether anybody ever assembled one, and what it would take', () => {
    const assembly = packAssembly(control.id, AT)!

    expect(assembly.assembled).toEqual(packFor(control.id, AT))
    expect(assembly.cost!.signedOffOnDay).toBeGreaterThan(assembly.cost!.dataReadyOnDay)
    expect(assembly.says).not.toBe('')
  })

  test('exports as text naming every run in it', () => {
    const assembly = packAssembly(control.id, AT)!
    const artefact = packArtefact(assembly)

    expect(artefact).toContain(assembly.controlName)
    expect(artefact).toContain('Jun 2026')
    expect(artefact).toContain(assembly.signedOffBy)
  })

  test('a control the estate does not hold answers null rather than throwing', () => {
    expect(packAssembly('no-such-control', AT)).toBeNull()
  })
})

/**
 * Coverage is plan 5's derivation, asked. This test exists to keep it that
 * way: the moment this screen counts the uncovered critical elements itself,
 * two screens are counting one population and the estate's most quotable
 * number has two values.
 */
describe('coverage', () => {
  test('is the derivation plan 5 already has, and not a second one', () => {
    expect(uncoveredAsAt(AT).length).toBe(coverageOfControlsAsAt(AT).uncovered)
  })
})

describe('reproducing a past period', () => {
  /**
   * THE PERIOD WITH SOMETHING TO SAY.
   *
   * January 2023 sits behind two definition changes that had not happened yet
   * and a set of checks whose records were repaired the following month. Both
   * causes are stated on the difference rather than left to a reader.
   */
  const then = reproduce('ifrs9-ecl', useCaseById('ifrs9-ecl').name, attributesOf('ifrs9-ecl', '2023-01'), '2023-01')

  test('returns differences with a stated cause for each', () => {
    expect(then.identical).toBe(false)
    expect(then.differences.length).toBeGreaterThan(0)

    for (const difference of then.differences) {
      expect(difference.because).not.toBe('')
      expect(difference.asReported).not.toBe('')
      expect(difference.asRecomputed).not.toBe('')
      expect(difference.asReported).not.toBe(difference.asRecomputed)
    }
  })

  test('names a definition that changed after the period, and dates it', () => {
    const changed = then.differences.filter((difference) => difference.cause === 'definition-changed')

    expect(changed.length).toBeGreaterThan(0)
    for (const difference of changed) expect(difference.since > '2023-01').toBe(true)
  })

  test('names a deviation whose records were later repaired', () => {
    const corrected = then.differences.filter((difference) => difference.cause === 'deviation-corrected')

    expect(corrected.length).toBeGreaterThan(0)
    for (const difference of corrected) expect(difference.since > '2023-01').toBe(true)
  })

  /**
   * And the third cause, which is the one journey three walks into: a report
   * whose consumer data set failed on day sixteen was filed at the close
   * without it.
   */
  test('names a run the close was struck without', () => {
    const latest = reproduce('ifrs9-ecl', useCaseById('ifrs9-ecl').name, attributesOf('ifrs9-ecl', AT), AT)
    const missed = latest.differences.filter((difference) => difference.cause === 'missed-the-close')

    expect(missed.length).toBeGreaterThan(0)
    expect(missed[0]!.because).toContain('Clearing')
  })

  /** A period with nothing to report says so plainly rather than rendering an empty list. */
  test('says plainly where nothing has moved', () => {
    const quiet = reproduce('anacredit', useCaseById('anacredit').name, attributesOf('anacredit', AT), AT)

    expect(quiet.identical).toBe(true)
    expect(quiet.differences).toEqual([])
    expect(quiet.says).toContain('reproduces exactly')
  })

  test('says what it is, and is not, reproducing', () => {
    expect(then.says).not.toBe('')
    expect(then.reproduces).not.toBe('')
  })
})
