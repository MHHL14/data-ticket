import { describe, expect, test } from 'vitest'
import { attributes } from './attributes'
import { DELIVERING_ENTITIES } from './types'

describe('attribute journeys', () => {
  test('every delivering entity, including ABF and Bethmann, is mentioned somewhere in the journeys', () => {
    const allText = attributes
      .flatMap((a) => a.journey.map((j) => j.narrative))
      .join(' ')
    for (const entity of DELIVERING_ENTITIES) {
      expect(allText).toContain(entity)
    }
  })

  test('the sme-indicator step 1 narrative introduces all eight entities', () => {
    const sme = attributes.find((a) => a.id === 'sme-indicator')!
    const step1 = sme.journey.find((j) => j.stepNumber === 1)!.narrative
    for (const entity of DELIVERING_ENTITIES) {
      expect(step1).toContain(entity)
    }
  })
})
