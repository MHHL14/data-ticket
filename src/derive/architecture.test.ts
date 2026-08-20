import { registerUsage, bandUsage, coverageOfBands } from './architecture'
import { bands } from '../model/bands'
import { bandsHoldingNoRegister } from '../model/registers'
import { capabilityById } from '../model/capabilities'
import { touchpoints } from '../model/touchpoints'

describe('registerUsage', () => {
  test('reports who reads and who writes a register', () => {
    const usage = registerUsage('lexicon')
    expect(usage.readBy.length).toBeGreaterThan(0)
    expect(usage.writtenBy.length).toBeGreaterThan(0)
    expect(usage.readBy).toContain('frim-bldm-proposal')
  })

  test('counts how many places depend on it, through the capabilities that use it', () => {
    const usage = registerUsage('structured-lexicon-index')
    expect(usage.placesDependingOnIt).toBeGreaterThan(0)

    const users = new Set([...usage.readBy, ...usage.writtenBy])
    expect(usage.placesDependingOnIt).toBe(touchpoints.filter((touchpoint) => users.has(touchpoint.capabilityId)).length)
  })

  /**
   * A register can be real, wanted and depended on by nothing the environment
   * has built yet. Zero is the true answer and it has to be sayable, or every
   * later count has to be guarded by a caller who knows which registers are
   * safe to ask about.
   *
   * THE FIXTURE MOVED, BECAUSE THE ESTATE DID. This asked about the snapshot
   * store, which was depended on by nothing while the quality block had no
   * screen. It has one now, and the period tab declares that it cannot find
   * the movement no rule was ever written for — which needs how that figure
   * has behaved before, which is the snapshot store. The old fixture was
   * asserting a fact that stopped being true, so it is replaced rather than
   * relaxed: the orchestration register is now the one nothing declared
   * depends on, and the property under test is unchanged.
   */
  test('a register no declared place depends on reports zero rather than throwing', () => {
    const usage = registerUsage('agent-orchestration')
    expect(usage.readBy.length).toBeGreaterThan(0)
    expect(usage.placesDependingOnIt).toBe(0)
  })

  test('an unknown register is an error, not a silent zero', () => {
    expect(() => registerUsage('no-such-register')).toThrow()
  })
})

describe('bandUsage', () => {
  test('covers the four bands, in the order of the existing drawing', () => {
    expect(bandUsage().map((usage) => usage.bandId)).toEqual(bands.map((band) => band.id))
  })

  /**
   * The plan asked for a test that every band holds at least one register.
   * Two of them hold none — delivery is a handoff between domains and
   * consumption is where you land — and both were placed that way on purpose.
   * A test demanding the emptiness away would have driven a register onto a
   * band to satisfy it, erasing the finding rather than proving it. So the
   * requirement is the honest one: a band either reports its registers or
   * reports why it holds none, and never neither.
   */
  test('a band either reports its registers or reports why it holds none', () => {
    for (const usage of bandUsage()) {
      if (usage.holdsNone === null) expect(usage.registers.length).toBeGreaterThan(0)
      else expect(usage.registers).toHaveLength(0)
    }
  })

  test('the reason a band holds none is the one recorded against it, not one invented here', () => {
    const empty = bandUsage().filter((usage) => usage.holdsNone !== null)
    expect(empty.map((usage) => usage.bandId)).toEqual(bandsHoldingNoRegister.map((entry) => entry.bandId))

    for (const usage of empty) {
      const recorded = bandsHoldingNoRegister.find((entry) => entry.bandId === usage.bandId)
      expect(usage.holdsNone).toBe(recorded!.why)
    }
  })

  test('a band with no register has nothing depending on it either', () => {
    for (const usage of bandUsage().filter((candidate) => candidate.holdsNone !== null)) {
      expect(usage.placesDependingOnIt).toBe(0)
    }
  })
})

describe('coverageOfBands', () => {
  test('states which blocks the existing drawing does not depict', () => {
    const missing = coverageOfBands().blocksNotOnTheDrawing
    expect(missing).toContain('requirements')
    expect(missing).toContain('quality')
  })

  test('and which it does', () => {
    const covered = coverageOfBands().blocksOnTheDrawing
    expect(covered).toContain('sourcing')
    expect(covered).toContain('integration')
  })

  /**
   * The answer is not written down anywhere. Each block is placed by counting
   * what the places in it read: a block whose reading is mostly of registers
   * held in the meaning or assurance layer is a block the drawing has no room
   * for. This test proves the verdict follows the count rather than sitting
   * beside it — recompute the tally by hand and the two must agree.
   */
  test('every verdict follows from the tally it reports', () => {
    for (const home of coverageOfBands().blocks) {
      const counted = new Map<string, number>()
      for (const touchpoint of touchpoints.filter((candidate) => candidate.blockId === home.blockId)) {
        for (const registerId of capabilityById(touchpoint.capabilityId).reads) {
          counted.set(registerId, (counted.get(registerId) ?? 0) + 1)
        }
      }

      const total = [...counted.values()].reduce((sum, count) => sum + count, 0)
      expect(home.tally.reduce((sum, entry) => sum + entry.places, 0)).toBe(total)

      if (home.home === null) continue
      expect(home.tally[0]!.home).toBe(home.home)
      expect(home.onTheDrawing).toBe(bands.some((band) => band.id === home.home))
    }
  })

  test('a block nothing has declared yet is left undecided rather than guessed at', () => {
    const coverage = coverageOfBands()
    for (const home of coverage.blocks.filter((candidate) => candidate.home === null)) {
      expect(coverage.blocksOnTheDrawing).not.toContain(home.blockId)
      expect(coverage.blocksNotOnTheDrawing).not.toContain(home.blockId)
      expect(coverage.blocksUndecided).toContain(home.blockId)
    }
  })

  test('every block lands in exactly one of the three', () => {
    const coverage = coverageOfBands()
    const placed = [...coverage.blocksOnTheDrawing, ...coverage.blocksNotOnTheDrawing, ...coverage.blocksUndecided]
    expect(new Set(placed).size).toBe(placed.length)
    expect(placed).toHaveLength(coverage.blocks.length)
  })
})
