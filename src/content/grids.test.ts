import { describe, expect, test } from 'vitest'
import { grids } from './grids'

describe('grids', () => {
  test('has the four grids', () => {
    expect(grids.map((g) => g.name).sort()).toEqual(
      ['Financial Risk Grid', 'Modelling', 'Non-Financial Risk Grid', 'Reporting Grid'].sort(),
    )
  })

  test('every grid has an id, a name and a non-empty description', () => {
    for (const grid of grids) {
      expect(grid.id.length).toBeGreaterThan(0)
      expect(grid.name.length).toBeGreaterThan(0)
      expect(grid.description.length).toBeGreaterThan(0)
    }
  })

  test('every grid id is unique', () => {
    const ids = grids.map((g) => g.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})
