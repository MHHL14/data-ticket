import type { BlockId } from '../model/types'
import type { BandId } from '../model/bands'
import type { Register, RegisterLayer } from '../model/registers'
import { bands } from '../model/bands'
import { bandsHoldingNoRegister, registerById, registers } from '../model/registers'
import { blocks } from '../model/blocks'
import { capabilities, capabilityById } from '../model/capabilities'
import { touchpoints } from '../model/touchpoints'

/**
 * The architecture, counted rather than drawn.
 *
 * **An architecture drawing somebody made is an opinion; one that falls out of
 * what every answer on every screen declares it read is a finding.** Nothing
 * here is stored. Who reads a register, how much of the environment stops if it
 * is missing, and which blocks the bank's own pipeline drawing has no room for
 * are all recomputed from the capability catalogue, the register placements and
 * the touchpoints the views declare — so a screen added by a later plan moves
 * these answers without anybody remembering to come back and edit them.
 */

/**
 * Where something is kept: one of the four bands the existing drawing shows, or
 * one of the two layers it does not. The union is the whole point — the
 * question "is this block on the drawing" is the question "is its home a band
 * or a layer", and keeping both kinds in one type is what makes that a
 * comparison rather than a special case.
 */
export type Home = BandId | RegisterLayer

export interface RegisterUsage {
  registerId: string
  /** Capability ids that read it. */
  readBy: string[]
  /** Capability ids that write to it. */
  writtenBy: string[]
  /**
   * How many declared places would stop without it, counted through the
   * capabilities that use it. Zero is a real and common answer: a register can
   * be wanted by capabilities the environment has not yet needed anywhere.
   */
  placesDependingOnIt: number
}

/** The capabilities touching a register, in either direction. */
function usersOf(registerId: string): { readBy: string[]; writtenBy: string[] } {
  return {
    readBy: capabilities.filter((capability) => capability.reads.includes(registerId)).map((c) => c.id),
    writtenBy: capabilities.filter((capability) => capability.writes.includes(registerId)).map((c) => c.id),
  }
}

/** Places that name any of these capabilities. A place names exactly one, so nothing is counted twice. */
function placesNeeding(capabilityIds: Iterable<string>): number {
  const wanted = new Set(capabilityIds)
  return touchpoints.filter((touchpoint) => wanted.has(touchpoint.capabilityId)).length
}

/**
 * One register, and what stands on it.
 *
 * An unknown id throws, by way of `registerById`. That is deliberate: a caller
 * asking about a register this model does not have has a bug, and answering it
 * with a tidy zero would hide the bug behind a plausible number — in the one
 * part of the environment whose entire claim is that its numbers are counted.
 */
export function registerUsage(registerId: string): RegisterUsage {
  registerById(registerId)
  const { readBy, writtenBy } = usersOf(registerId)

  return {
    registerId,
    readBy,
    writtenBy,
    placesDependingOnIt: placesNeeding([...readBy, ...writtenBy]),
  }
}

export interface BandUsage {
  bandId: BandId
  label: string
  /** The registers placed on this band. Empty exactly when `holdsNone` is set. */
  registers: Register[]
  /**
   * Why this band holds no register, taken from what was recorded against it in
   * `registers.ts`. Null when it holds some.
   */
  holdsNone: string | null
  placesDependingOnIt: number
}

/**
 * The four bands, each either with its registers or with the reason it has
 * none.
 *
 * Two of the four hold nothing, and that is not a gap to be filled. Delivery is
 * a handoff between domains — things cross it, nothing is written down on it —
 * and consumption is where a visitor lands rather than a block of the
 * ecosystem. An earlier draft of this file's test asserted that every band
 * holds at least one register; passing it would have meant pushing a register
 * onto a band to satisfy the assertion, which is how a finding gets quietly
 * deleted by a test. So an empty band reports the sentence recorded against it
 * instead, and the shape of the answer makes silence impossible: either
 * registers, or a reason.
 */
export function bandUsage(): BandUsage[] {
  return bands.map((band) => {
    const held = registers.filter((register) => register.bandId === band.id)
    const recorded = bandsHoldingNoRegister.find((entry) => entry.bandId === band.id)

    if (held.length === 0 && recorded === undefined) {
      throw new Error(`Band ${band.id} holds no register and no reason was recorded for it`)
    }

    const users = new Set(
      held.flatMap((register) => {
        const { readBy, writtenBy } = usersOf(register.id)
        return [...readBy, ...writtenBy]
      }),
    )

    return {
      bandId: band.id,
      label: band.label,
      registers: held,
      holdsNone: held.length === 0 ? recorded!.why : null,
      placesDependingOnIt: placesNeeding(users),
    }
  })
}

export interface BlockHome {
  blockId: BlockId
  /**
   * Where the places in this block do their reading, most-read home first. One
   * point per register read at one place, so a block asking the same question
   * twice counts twice — the unit is the place, as it is everywhere else here.
   */
  tally: { home: Home; places: number }[]
  /** The home at the head of the tally, or null when there is nothing to go on or nothing separating the top two. */
  home: Home | null
  /** True when that home is one of the bands the existing drawing shows. */
  onTheDrawing: boolean
}

export interface BandCoverage {
  blocks: BlockHome[]
  blocksOnTheDrawing: BlockId[]
  blocksNotOnTheDrawing: BlockId[]
  /** Blocks nothing has declared enough about to place. Neither depicted nor missing — not yet asked. */
  blocksUndecided: BlockId[]
}

/**
 * Which of the four blocks the bank's own architecture drawing depicts, worked
 * out rather than written down.
 *
 * The rule is one sentence: **a block is kept where its answers do their
 * reading.** Every place in a block reads through a capability, every
 * capability reads registers, and every register is either on one of the four
 * bands or in one of the two layers the drawing has no room for. Count those
 * reads, take the home at the top, and the verdict follows — a block whose
 * reading is mostly of the meaning layer or mostly of the assurance layer is a
 * block the drawing does not contain.
 *
 * It comes out at Requirements and Quality, which is the finding the spec draws
 * out of the bank's own picture: a pipeline drawing depicts transport, so the
 * two blocks carrying nearly every opportunity in this programme are precisely
 * the two that do not appear on it. Deriving it rather than stating it means
 * the claim cannot rot — add a screen whose answers read from the bands and the
 * verdict moves on its own, which is what a finding has to be able to do if it
 * is going to be believed.
 *
 * **Two honesties in the arithmetic.** A block with nothing declared, or with
 * its top two homes level, is reported undecided rather than pushed into
 * whichever list looks better; and Integration currently leads on the creation
 * band by three reads to two, which is thin enough that one more screen could
 * move it. The tally is returned alongside the verdict for exactly that reason:
 * a reader who wants to know how close it was can see, instead of being handed
 * a conclusion with its working thrown away.
 *
 * A place whose capability reads nothing at all — the provenance log, which
 * only ever writes — casts no vote here. That is correct rather than a
 * rounding: it depends on no register existing, so it says nothing about where
 * its block is kept.
 */
export function coverageOfBands(): BandCoverage {
  const homes: BlockHome[] = blocks.map((block) => {
    const counted = new Map<Home, number>()

    for (const touchpoint of touchpoints.filter((candidate) => candidate.blockId === block.id)) {
      for (const registerId of capabilityById(touchpoint.capabilityId).reads) {
        const register = registerById(registerId)
        const home = register.bandId ?? register.layer
        // Infrastructure under the whole picture belongs to no band and no
        // layer, so it has no vote on where a block is kept.
        if (home === null) continue
        counted.set(home, (counted.get(home) ?? 0) + 1)
      }
    }

    const tally = [...counted]
      .map(([home, places]) => ({ home, places }))
      .sort((a, b) => b.places - a.places || a.home.localeCompare(b.home))

    const decided = tally.length > 0 && (tally.length === 1 || tally[0]!.places > tally[1]!.places)
    const home = decided ? tally[0]!.home : null

    return {
      blockId: block.id,
      tally,
      home,
      onTheDrawing: home !== null && bands.some((band) => band.id === home),
    }
  })

  return {
    blocks: homes,
    blocksOnTheDrawing: homes.filter((entry) => entry.onTheDrawing).map((entry) => entry.blockId),
    blocksNotOnTheDrawing: homes
      .filter((entry) => entry.home !== null && !entry.onTheDrawing)
      .map((entry) => entry.blockId),
    blocksUndecided: homes.filter((entry) => entry.home === null).map((entry) => entry.blockId),
  }
}
