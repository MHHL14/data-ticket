import { describe, expect, test } from 'vitest'
import { initiatives } from './initiatives'
import { steps } from './process'

describe('initiatives', () => {
  test('has four initiatives numbered one to four', () => {
    expect(initiatives.map((i) => i.number)).toEqual([1, 2, 3, 4])
  })

  test('every initiative has at least one owner with initials', () => {
    for (const initiative of initiatives) {
      expect(initiative.owners.length).toBeGreaterThan(0)
      for (const owner of initiative.owners) {
        expect(owner.initials).toMatch(/^[A-Z]{2,3}$/)
      }
    }
  })

  test('initiatives three and four deliberately have no fte baseline', () => {
    expect(initiatives.find((i) => i.number === 3)!.fteBaseline).toBeNull()
    expect(initiatives.find((i) => i.number === 4)!.fteBaseline).toBeNull()
  })

  test('initiatives one and two carry their known fte baseline', () => {
    expect(initiatives.find((i) => i.number === 1)!.fteBaseline).toBe(16)
    expect(initiatives.find((i) => i.number === 2)!.fteBaseline).toBe(22)
  })

  test('every referenced step number exists', () => {
    const known = new Set(steps.map((s) => s.number))
    for (const initiative of initiatives) {
      for (const number of initiative.stepNumbers) {
        expect(known.has(number)).toBe(true)
      }
    }
  })

  test('every initiative has a lane colour, and all four are distinct', () => {
    for (const initiative of initiatives) {
      expect(initiative.laneColor).toBeTruthy()
    }
    const colors = initiatives.map((i) => i.laneColor)
    expect(new Set(colors).size).toBe(colors.length)
  })
})
