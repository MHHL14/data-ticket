import { AUDIENCES, PACK_LAYERS, layersFor, saysTo, scopeFor, signOffSays } from './evidencePack'
import { attributes } from './attributes'
import { controlsAsAt } from './controls'
import { requirementsForUseCase } from './requirements'
import { CURRENT_PERIOD } from './periods'

/**
 * ONE LAYERED PACK, NOT FOUR — AND FOR ONE OF THE THREE AUDIENCES THE WHOLE
 * MODEL IS WRONG.
 *
 * What is pinned here is that the audience genuinely decides the contents,
 * counted rather than captioned: a supervisor's pack contains the other three
 * and reaches further into the estate than either of them, and it says on the
 * screen that a curated pack is not what an inspection team will accept.
 */

const AT = CURRENT_PERIOD
const IN_SCOPE = [...new Set(requirementsForUseCase('anacredit', AT).map((requirement) => requirement.attributeId))]

describe('the three audiences', () => {
  test('§6.7’s three, and nothing else', () => {
    expect(AUDIENCES.map((audience) => audience.id)).toEqual(['supervisor', 'internal-audit', 'model-validation'])
  })
})

describe('the pack is layered', () => {
  test('a supervisor’s pack contains the other three layers', () => {
    const supervisor = layersFor('supervisor').map((layer) => layer.id)

    for (const audience of ['internal-audit', 'model-validation'] as const) {
      for (const layer of layersFor(audience)) expect(supervisor, audience).toContain(layer.id)
    }

    expect(supervisor.length).toBeGreaterThan(layersFor('internal-audit').length)
    expect(layersFor('internal-audit').length).toBeGreaterThan(layersFor('model-validation').length)
  })

  test('every layer is one of the declared ones', () => {
    const declared = new Set(PACK_LAYERS.map((layer) => layer.id))
    for (const audience of AUDIENCES) {
      for (const layer of layersFor(audience.id)) expect(declared).toContain(layer.id)
    }
  })

  test('two of the supervisor’s layers are things this estate cannot produce, and say so', () => {
    const cannot = layersFor('supervisor').filter((layer) => !layer.producible)
    expect(cannot.length).toBe(2)
    for (const layer of cannot) expect(layer.holds.trim()).not.toBe('')
    /* And neither of them is in anybody else's pack, or the claim would be about nothing. */
    expect(layersFor('internal-audit').every((layer) => layer.producible)).toBe(true)
  })
})

describe('the contents differ by audience, counted', () => {
  test('each audience reaches further into the estate than the one below it', () => {
    const forModels = scopeFor('model-validation', IN_SCOPE, AT)
    const forAudit = scopeFor('internal-audit', IN_SCOPE, AT)
    const forSupervisor = scopeFor('supervisor', IN_SCOPE, AT)

    expect(forModels.length).toBeGreaterThan(0)
    expect(forAudit.length).toBeGreaterThan(forModels.length)
    expect(forSupervisor.length).toBeGreaterThan(forAudit.length)

    for (const element of forModels) expect(forAudit).toContain(element)
    for (const element of forAudit) expect(forSupervisor).toContain(element)
  })

  /**
   * AND WHICH FRAMEWORK EACH LAYER READS, WHICH THE THREE COUNTS ABOVE DO NOT
   * PIN ON THEIR OWN.
   *
   * Three sets that merely grow would still be three sets if model validation
   * were handed the accounts' controls as well — the counts would go on
   * nesting and the pack would be about somebody else's framework. What makes
   * the layering the design's rather than an arbitrary ladder is *whose*
   * evidence each layer is.
   */
  test('model validation gets the model framework and not another one’s', () => {
    const models = new Set(
      controlsAsAt(AT).filter((control) => control.regime === 'model-risk').map((control) => control.attributeId),
    )

    for (const element of scopeFor('model-validation', IN_SCOPE, AT)) expect(models).toContain(element)

    /* And internal audit reaches elements the model framework never stood over, or the line above is drawn around everything. */
    expect(scopeFor('internal-audit', IN_SCOPE, AT).some((element) => !models.has(element))).toBe(true)
  })

  test('the supervisor’s reaches the elements nothing stands over, which is the point of it', () => {
    const standing = new Set(controlsAsAt(AT).map((control) => control.attributeId))
    const only = scopeFor('supervisor', IN_SCOPE, AT).filter((element) => !standing.has(element))
    expect(only.length).toBeGreaterThan(0)
  })

  test('a scope of nothing stays nothing for every audience', () => {
    for (const audience of AUDIENCES) expect(scopeFor(audience.id, [], AT)).toEqual([])
  })

  test('nothing outside the scope asked about is ever swept in', () => {
    const asked = IN_SCOPE.slice(0, 12)
    for (const audience of AUDIENCES) {
      for (const element of scopeFor(audience.id, asked, AT)) expect(asked).toContain(element)
    }
    /* And the estate holds elements outside this report, or the check above proves nothing. */
    expect(attributes.length).toBeGreaterThan(asked.length)
  })
})

describe('what the screen has to say out loud', () => {
  test('for a supervisor it says an assembled pack is the wrong model', () => {
    expect(saysTo('supervisor')).toMatch(/read-only/i)
    expect(saysTo('supervisor')).toMatch(/derive|re-derive/i)
  })

  test('and it does not say that to the two audiences it is not true of', () => {
    expect(saysTo('internal-audit')).not.toMatch(/read-only/i)
    expect(saysTo('model-validation')).not.toMatch(/read-only/i)
  })

  test('sign-off is worded as awareness, and nothing is certified', () => {
    const signed = signOffSays('the head of regulatory reporting')
    expect(signed.says).toMatch(/awareness of the issues/i)
    expect(`${signed.says} ${signed.detail}`).not.toMatch(/certif/i)
  })
})
