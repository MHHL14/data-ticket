import {
  registers,
  registerById,
  existingRegisters,
  registersToBuild,
  registersOnTheDrawing,
  registersOffTheDrawing,
  infrastructureRegisterIds,
  bandsHoldingNoRegister,
} from './registers'
import { bands } from './bands'

describe('registers', () => {
  test('a register that is placed on a band is placed on one that exists', () => {
    const known = new Set(bands.map((band) => band.id))
    for (const register of registers.filter((register) => register.bandId !== null)) {
      expect(known.has(register.bandId!)).toBe(true)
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

describe('what the existing drawing does and does not depict', () => {
  test('a register carries a band or a layer, never both', () => {
    for (const register of registers) {
      expect(register.bandId !== null && register.layer !== null).toBe(false)
    }
  })

  test('a register carries neither only where it is explicitly infrastructure', () => {
    for (const register of registers) {
      if (register.bandId === null && register.layer === null) {
        expect(infrastructureRegisterIds).toContain(register.id)
      }
    }
    for (const id of infrastructureRegisterIds) {
      expect(registerById(id).bandId).toBeNull()
      expect(registerById(id).layer).toBeNull()
    }
  })

  test('the two helper lists partition the registers between them', () => {
    expect(registersOnTheDrawing().length + registersOffTheDrawing().length).toBe(registers.length)
    for (const register of registersOnTheDrawing()) expect(register.bandId).not.toBeNull()
    for (const register of registersOffTheDrawing()) expect(register.bandId).toBeNull()
  })

  test('more registers sit off the drawing than on it — which is the finding', () => {
    expect(registersOffTheDrawing().length).toBeGreaterThan(registersOnTheDrawing().length)
  })

  test('both layers off the drawing are populated', () => {
    for (const layer of ['meaning', 'assurance'] as const) {
      expect(registers.filter((register) => register.layer === layer).length).toBeGreaterThan(0)
    }
  })

  test('every band either holds a register or is recorded as holding none, with a reason', () => {
    const held = new Set(registersOnTheDrawing().map((register) => register.bandId))
    for (const band of bands) {
      if (held.has(band.id)) continue
      const record = bandsHoldingNoRegister.find((entry) => entry.bandId === band.id)
      expect(record, `band ${band.id} holds no register and says nothing about why`).toBeDefined()
      expect(record!.why.length).toBeGreaterThan(20)
    }
  })

  test('a band recorded as holding none really holds none', () => {
    const held = new Set(registersOnTheDrawing().map((register) => register.bandId))
    for (const record of bandsHoldingNoRegister) {
      expect(held.has(record.bandId)).toBe(false)
    }
  })
})
