import {
  chainTo,
  findTransformation,
  inputsAsAt,
  transformationById,
  transformations,
  transformationsOutsidePlatform,
  transformationsProducing,
  undocumentedTransformations,
} from './transformations'
import { dataProductById, findDataProduct } from './dataProducts'
import { findSource } from './sources'
import { entities } from './entities'
import { IN_FORCE_AT_OPEN, periodIndex, recordIndex } from './periods'

/**
 * The steps between what arrives and what is published — and the ones nobody
 * wrote down, which are the finding this block carries.
 */
describe('transformation steps', () => {
  test('every input and output resolves to something the estate has', () => {
    for (const step of transformations) {
      const endpoints = [...step.inputs, step.output]

      for (const endpoint of endpoints) {
        if (endpoint.kind === 'source') expect(findSource(endpoint.id)).not.toBeNull()
        else expect(findDataProduct(endpoint.id)).not.toBeNull()
      }
    }
  })

  test('every step publishes into a data product, and none publishes into a source', () => {
    for (const step of transformations) {
      expect(step.output.kind).toBe('data-product')
      expect(step.inputs.length).toBeGreaterThan(0)
    }
  })

  test('every entity a step names is an entity that delivers', () => {
    for (const step of transformations) {
      for (const entityId of step.entityIds) {
        expect(entities.some((entity) => entity.id === entityId)).toBe(true)
      }
    }
  })

  test('nothing is dated outside the record', () => {
    for (const step of transformations) {
      expect(() => recordIndex(step.since)).not.toThrow()
      if (step.until !== null) expect(periodIndex(step.until)).toBeGreaterThan(-1)
    }
  })

  /**
   * A step nobody wrote down cannot describe itself, and the model must not
   * invent a description for it. The absence is the datum.
   */
  test('an undocumented step says nothing rather than something made up', () => {
    const undocumented = undocumentedTransformations()

    expect(undocumented.length).toBeGreaterThan(0)
    for (const step of undocumented) expect(step.what).toBe('')
    for (const step of transformations.filter((candidate) => candidate.documented)) {
      expect(step.what.length).toBeGreaterThan(0)
    }
  })

  /**
   * Counted, not listed in prose. A screen that says "several steps are
   * undocumented" has told a management team nothing it can act on.
   */
  test('the undocumented steps and the ones outside the platform are counted, and are not the same set', () => {
    const undocumented = undocumentedTransformations()
    const outside = transformationsOutsidePlatform()

    expect(undocumented).toHaveLength(4)
    expect(outside).toHaveLength(4)

    // Undocumented and off-platform are two different axes, and the estate has
    // a case of each on its own: a step inside the platform nobody wrote down,
    // and a manual step that is written up and signed off.
    expect(undocumented.some((step) => step.where === 'in-platform')).toBe(true)
    expect(outside.some((step) => step.documented)).toBe(true)
  })

  /**
   * The May 2024 scar: the source register was replaced and a manual step
   * appeared beside it for two entities, which nobody has written down since.
   */
  test('the manual step introduced when the source register was replaced names two entities and starts in May 2024', () => {
    const step = transformationById('align-legacy-collateral-keys')

    expect(step.documented).toBe(false)
    expect(step.where).toBe('outside-platform')
    expect(step.since).toBe('2024-05')
    expect(step.entityIds).toHaveLength(2)
  })

  test('the steps producing a product are the ones whose output names it', () => {
    for (const step of transformationsProducing('exposure-and-arrears')) {
      expect(step.output.id).toBe('exposure-and-arrears')
    }

    expect(transformationsProducing('exposure-and-arrears').length).toBeGreaterThan(1)
  })

  /**
   * A chain is walked rather than listed, so a step added anywhere upstream
   * turns up in every chain that runs through it without anybody maintaining a
   * second list of what depends on what.
   */
  test('a chain from source to consumer data set returns the steps with the inputs before what consumes them', () => {
    const chain = chainTo('anacredit-delivery', '2026-06')
    const ids = chain.steps.map((step) => step.id)

    expect(ids.length).toBeGreaterThan(5)
    expect(ids[ids.length - 1]).toBe('assemble-anacredit-set')

    // Everything producing a product the set draws from comes before the
    // assembly that consumes it.
    for (const productId of dataProductById('anacredit-delivery').drawsFromIds) {
      for (const step of transformationsProducing(productId)) {
        if (!ids.includes(step.id)) continue
        expect(ids.indexOf(step.id)).toBeLessThan(ids.indexOf('assemble-anacredit-set'))
      }
    }
  })

  test('a chain to a product stops at the sources it reads', () => {
    const chain = chainTo('group-and-connections', '2026-06')

    expect(chain.steps.map((step) => step.id)).toEqual(['ingest-group-links'])
    expect(chain.documented).toBe(true)
    expect(chain.undocumented).toEqual([])
  })

  /**
   * Broken for documentation purposes and running perfectly well. Those are
   * different statements and the model has to be able to make the first
   * without implying the second.
   */
  test('a chain containing a step nobody wrote down is not documented, though nothing about it stops running', () => {
    const chain = chainTo('credit-portfolio-mi', '2026-06')

    expect(chain.documented).toBe(false)
    expect(chain.undocumented.length).toBeGreaterThan(0)
    expect(chain.steps.length).toBeGreaterThan(chain.undocumented.length)
    expect(chain.undocumented.every((step) => chain.steps.includes(step))).toBe(true)
  })

  /** The period switch reaches the chain: a step that did not exist yet is not in it. */
  test('a chain drawn as at an earlier period leaves out steps that had not started', () => {
    const now = chainTo('collateral-and-security', '2026-06').steps.map((step) => step.id)
    const then = chainTo('collateral-and-security', '2023-06').steps.map((step) => step.id)

    expect(now).toContain('align-legacy-collateral-keys')
    expect(then).not.toContain('align-legacy-collateral-keys')

    // And a step that has since been switched off was there at the time.
    expect(then).toContain('ingest-legacy-collateral')
    expect(now).not.toContain('ingest-legacy-collateral')
  })

  test('the inputs of a step are read as at the period, so one naming a product stood up later does not claim it earlier', () => {
    const step = transformationById('assemble-ecl-set')

    expect(step.inputs.map((input) => input.id)).toContain('lifetime-loss-parameters')
    expect(inputsAsAt(step, '2026-06').map((input) => input.id)).toContain('lifetime-loss-parameters')
    expect(inputsAsAt(step, '2024-06').map((input) => input.id)).not.toContain('lifetime-loss-parameters')
  })

  test('every step whose since is the marker was already running when the record opened', () => {
    expect(transformations.some((step) => step.since === IN_FORCE_AT_OPEN)).toBe(true)
    expect(transformations.some((step) => step.since !== IN_FORCE_AT_OPEN)).toBe(true)
  })

  test('an id from a URL resolves to null rather than throwing', () => {
    expect(findTransformation('nothing-of-the-sort')).toBeNull()
    expect(findTransformation('ingest-group-links')).not.toBeNull()
    expect(() => transformationById('nothing-of-the-sort')).toThrow()
  })
})
