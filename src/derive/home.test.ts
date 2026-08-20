import { EMPTY_SESSION } from '../model/session'
import { estateWith } from './withSession'
import { homeTiles } from './home'
import { blocks } from '../model/blocks'
import { actionsForBlock } from '../model/actions'
import { CURRENT_PERIOD } from '../model/periods'

const estate = estateWith(EMPTY_SESSION)

describe('the four tiles', () => {
  test('one per block, in the order the blocks are in', () => {
    const tiles = homeTiles(estate, CURRENT_PERIOD)
    expect(tiles.map((tile) => tile.block.id)).toEqual(blocks.map((block) => block.id))
  })

  test('every tile carries counted figures rather than a written number', () => {
    for (const tile of homeTiles(estate, CURRENT_PERIOD)) {
      expect(tile.figures.length).toBeGreaterThan(0)
      for (const figure of tile.figures) {
        expect(Number.isInteger(figure.count)).toBe(true)
        expect(figure.count).toBeGreaterThanOrEqual(0)
      }
    }
  })

  test('every tile carries that block’s actions, and nobody else’s', () => {
    for (const tile of homeTiles(estate, CURRENT_PERIOD)) {
      expect(tile.actions).toEqual(actionsForBlock(tile.block.id))
    }
  })

  /**
   * THE FIGURES ARE THE BLOCK'S OWN, NOT A SECOND COUNT OF THEM.
   *
   * Six rounds of this project have found the same failure: one quantity, two
   * expressions, drifting apart. The tile counts through the same estate the
   * block screen counts through, so a figure that moved on one moved on both.
   */
  test('the requirements tile counts the same requirements the block counts', () => {
    const tile = homeTiles(estate, CURRENT_PERIOD)[0]!
    const requirements = tile.figures.find((figure) => figure.id === 'requirements')!
    expect(requirements.count).toBe(estate.requirementTotal(CURRENT_PERIOD))
  })

  test('a figure moves with the period it is counted at', () => {
    const now = homeTiles(estate, CURRENT_PERIOD)[0]!.figures.find((figure) => figure.id === 'requirements')!
    const then = homeTiles(estate, '2022-06')[0]!.figures.find((figure) => figure.id === 'requirements')!
    expect(then.count).toBeLessThan(now.count)
  })

  test('what needs attention is counted and never negative', () => {
    for (const tile of homeTiles(estate, CURRENT_PERIOD)) {
      for (const item of tile.attention) {
        expect(item.count).toBeGreaterThan(0)
        expect(item.says.length).toBeGreaterThan(5)
      }
    }
  })

  test('as it stands, every block has something needing attention', () => {
    for (const tile of homeTiles(estate, CURRENT_PERIOD)) {
      expect(tile.attention.length).toBeGreaterThan(0)
    }
  })

  /**
   * The empty slot is a real state rather than a defensive one. In February
   * 2022 the two entities that had onboarded both delivered on time, complete,
   * and against agreements that had not yet drifted — so nothing in Sourcing
   * needs attending to, and the tile has to say that in words rather than draw
   * an empty list. See `HomeView`.
   */
  test('a block with nothing wrong yields nothing to attend to, rather than a zero', () => {
    const early = homeTiles(estate, '2022-02')
    const sourcing = early.find((tile) => tile.block.id === 'sourcing')!
    expect(sourcing.attention).toEqual([])
    expect(sourcing.figures.length).toBeGreaterThan(0)
  })
})
