import { bands, bandById, bandFor } from './bands'

describe('bands', () => {
  test('there are four, in the order of the existing drawing', () => {
    expect(bands.map((band) => band.id)).toEqual(['upstream', 'delivery', 'creation', 'consumption'])
  })

  test('every band carries the label the bank already uses', () => {
    expect(bandById('upstream').label).toBe('Upstream golden source data')
    expect(bandById('consumption').label).toBe('Finance & Risk use case delivery')
  })

  test('a system name, where there is one, sits behind the functional name', () => {
    const creation = bandById('creation')
    const named = creation.systems.filter((system) => system.systemName !== null)
    expect(named.length).toBeGreaterThan(0)
    for (const system of named) {
      expect(system.name).not.toBe(system.systemName)
    }
  })

  test('no system identifier appears anywhere', () => {
    const text = JSON.stringify(bands)
    expect(text).not.toMatch(/AAB\.SYS/i)
  })

  test('every band holds at least one system', () => {
    for (const band of bands) {
      expect(band.systems.length).toBeGreaterThan(0)
    }
  })
})

describe('bandFor', () => {
  test('places a register in its band', () => {
    expect(bandFor('pdm')).toBe('creation')
    expect(bandFor('source-registrations')).toBe('upstream')
  })

  test('answers null for a register the existing drawing does not depict', () => {
    expect(bandFor('lexicon')).toBeNull()
    expect(bandFor('dq-rule-catalogue')).toBeNull()
  })
})
