import { registers, registerById, existingRegisters, registersToBuild } from './registers'
import { bands } from './bands'

describe('registers', () => {
  test('every register sits in a band that exists', () => {
    const known = new Set(bands.map((band) => band.id))
    for (const register of registers) {
      expect(known.has(register.bandId)).toBe(true)
    }
  })

  test('most of the bank already exists; a minority has to be built', () => {
    expect(existingRegisters().length).toBeGreaterThan(registersToBuild().length)
    expect(registersToBuild().length).toBeGreaterThan(0)
  })

  test('the lexicon exists and the structured index does not', () => {
    expect(registerById('lexicon').status).toBe('exists')
    expect(registerById('structured-lexicon-index').status).toBe('to-build')
  })

  test('every register says what it holds', () => {
    for (const register of registers) {
      expect(register.holds.length).toBeGreaterThan(20)
    }
  })

  test('no system identifier appears anywhere', () => {
    expect(JSON.stringify(registers)).not.toMatch(/AAB\.SYS/i)
  })

  test('ids are unique', () => {
    expect(new Set(registers.map((register) => register.id)).size).toBe(registers.length)
  })
})
