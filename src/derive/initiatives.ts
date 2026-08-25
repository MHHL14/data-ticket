import type { BlockId } from '../model/types'
import { blocks } from '../model/blocks'
import { capabilities, capabilityById } from '../model/capabilities'
import { initiatives } from '../model/initiatives'
import { blocksFor, touchpointCount } from '../model/touchpoints'

/**
 * The project organisation, counted — and the places where it disagrees with
 * the ecosystem.
 *
 * **The crossings are derived, not listed, and that is the whole value of this
 * file.** Two of them came out of the owner conversations in August 2026: the
 * availability agent belongs to the translation initiative but its places land
 * in sourcing, and the impact of a sourcing change belongs to sourcing but
 * rested on lineage work owned by somebody else. Writing those two down would
 * have carried exactly those two forever, and a screen that shows the two
 * crossings somebody already knew about tells a management team nothing it did
 * not walk in with.
 *
 * The second of the two no longer exists here, and how it went is worth more
 * than it was worth while it stood: the lineage work it rested on was not
 * selected, so there is no longer another initiative on the other side of it.
 * A crossing has two owners. What that capability has now is an unbuilt
 * dependency, recorded on the capability itself — see
 * `crossingsAlreadyRecorded` below.
 *
 * Written as *rules* instead, the first still turns up — and a good many more
 * with it, including the one this environment most wants to be able to say out
 * loud: the structured policy & regulation index belongs to no initiative, and
 * two different initiatives are waiting on it. That register did not appear on
 * anybody's list until August and three agents cannot do their work without
 * it; nobody has recorded the dependency anywhere. The same is true of the
 * structured lexicon index, which four of one owner's five use cases and the
 * whole of another owner's one rest on. It falls out of the model because the
 * model keeps the ecosystem as the structure and the initiatives as a label;
 * take the initiatives as the structure, which is how a programme normally
 * draws itself, and every one of these becomes invisible.
 *
 * **The home block is the anchor, and it has to be the declared one.** A
 * crossing of place is a capability whose places land outside the block its
 * initiative says it lands in — so the comparison is against
 * `primaryBlock`, which is a declaration, and never against the blocks the
 * initiative's own capabilities happen to reach. Derive the home from the
 * touchpoints and the question answers itself: every initiative would carry
 * every block its work touches, and no crossing could ever exist.
 *
 * **Nothing here is a warning.** Each of these is a question for the room —
 * who picks this up, and does the owner know they cannot finish alone — and
 * dressing a question as an alarm answers it for them.
 */

export interface InitiativeSummary {
  initiativeId: string
  name: string
  owner: string
  /** Where the initiative says its work lands. The anchor every crossing of place is measured against. */
  homeBlock: BlockId
  capabilities: number
  /** How many of those are still to be built. Every one of them today, and that is a fact rather than a rounding. */
  toBuild: number
  /** Places in the environment that need one of its capabilities. Zero is a real answer and stays visible as one. */
  places: number
  /** The blocks those places land in. Empty when nothing has declared it yet — a screen not built, not a gap. */
  landsIn: BlockId[]
}

export function initiativeSummaries(): InitiativeSummary[] {
  return initiatives.map((initiative) => {
    const owned = capabilities.filter((capability) => capability.initiativeIds.includes(initiative.id))
    const landsIn = [...new Set(owned.flatMap((capability) => blocksFor(capability.id)))]

    return {
      initiativeId: initiative.id,
      name: initiative.name,
      owner: initiative.owner,
      homeBlock: initiative.primaryBlock,
      capabilities: owned.length,
      toBuild: owned.filter((capability) => capability.status === 'to-build').length,
      places: owned.reduce((total, capability) => total + touchpointCount(capability.id), 0),
      landsIn: blocks.map((block) => block.id).filter((id) => landsIn.includes(id)),
    }
  })
}

/**
 * The blocks no initiative calls home. One of the four, and it is the
 * integration block — which is not an oversight in this model, it is what the
 * August conversations produced, and it is worth a room noticing rather than a
 * footnote absorbing.
 */
export function blocksNoInitiativeCovers(): BlockId[] {
  return blocks
    .map((block) => block.id)
    .filter((id) => !initiatives.some((initiative) => initiative.primaryBlock === id))
}

/**
 * The two crossings the August 2026 owner conversations actually produced, kept
 * here as history rather than as content.
 *
 * Nothing is derived *from* this list — the crossings are found by rule, and
 * these two ids only decide which of the found ones get to say they were
 * already known. That is the distinction the screen is making: a room that is
 * shown the two crossings it agreed on last month has been told nothing, and a
 * room that can see which of the others were nobody's finding until now has
 * been told something. Remove this list and the crossings are all still there;
 * remove the rules and there is nothing to label.
 *
 * **Recorded by kind, not by id, and the reason is a mistake this made.** It
 * was one flat list, and it worked only while each of the two ids could
 * produce a crossing of one kind. The August conversation about the
 * availability agent was about *place* — the question is asked at intake and
 * answered in sourcing. The day the structured lexicon index stopped belonging
 * to the translation initiative, that same agent acquired a crossing of
 * *sequence* as well, and a flat list marked it "agreed with the owners in
 * August". Nobody agreed it; nobody had noticed it. A screen whose whole claim
 * is that it can tell a known finding from a new one cannot afford to hand the
 * new one the old one's label.
 */
export const crossingsAlreadyRecorded = {
  /** The capability whose places land outside its initiative's home block. */
  place: ['availability-readiness'] as readonly string[],
  /**
   * Empty, and it is the selection rather than an oversight that emptied it.
   *
   * The owners recorded one crossing of sequence in August: the impact of a
   * sourcing change belongs to sourcing and could not be finished without the
   * lineage initiative's impact analysis, so its owner could not deliver her
   * own use case alone. Impact analysis was then not selected. What that
   * capability waits on is no longer another initiative's work — it is nobody's
   * work — so it is not a crossing any more, and forcing it to stay one would
   * make this screen offer a second owner to go and talk to who does not exist.
   *
   * It has not been lost. It is an unbuilt dependency on the capability that
   * pays for it, named there with what its absence costs, and the investment
   * list prints it in the column a room reads for what is in the way. This
   * list is history: the day the owners record another crossing of sequence,
   * it goes in here and the screen says so.
   */
  sequence: [] as readonly string[],
}

/** How many crossings the owner conversations produced, across both kinds. */
export function recordedCrossingCount(): number {
  return crossingsAlreadyRecorded.place.length + crossingsAlreadyRecorded.sequence.length
}

export interface PlaceCrossing {
  capabilityId: string
  initiativeId: string
  /** Whether this one came out of the owner conversations, or only out of the model. */
  recorded: boolean
  /** The block the initiative declares as its own. */
  homeBlock: BlockId
  /** The blocks its places actually land in, other than that one. Never empty — an entry with none is not a crossing. */
  landsIn: BlockId[]
}

/**
 * A capability whose work is needed somewhere its owner's initiative does not
 * claim. The question is asked in one block and answered in another, and the
 * owner is still the owner.
 */
export function crossingsOfPlace(): PlaceCrossing[] {
  const found: PlaceCrossing[] = []

  for (const capability of capabilities) {
    for (const initiativeId of capability.initiativeIds) {
      const initiative = initiatives.find((candidate) => candidate.id === initiativeId)
      if (initiative === undefined) continue

      const landsIn = blocksFor(capability.id).filter((blockId) => blockId !== initiative.primaryBlock)
      if (landsIn.length === 0) continue

      found.push({
        capabilityId: capability.id,
        initiativeId,
        recorded: crossingsAlreadyRecorded.place.includes(capability.id),
        homeBlock: initiative.primaryBlock,
        landsIn,
      })
    }
  }

  return found
}

export interface SequenceCrossing {
  /** The capability being waited on. */
  dependencyId: string
  /** The initiatives that own it. Empty means nobody does, which is the sharper case. */
  ownedBy: string[]
  /** Who cannot finish without it, and under whose initiative. */
  waiting: { capabilityId: string; initiativeId: string }[]
  /** Whether this one came out of the owner conversations, or only out of the model. */
  recorded: boolean
}

/**
 * Work an initiative cannot deliver on its own, grouped by the thing it is
 * waiting on rather than by the thing waiting.
 *
 * The grouping is what makes the third crossing visible. Listed the other way
 * round, two initiatives waiting on the unowned snapshot store are two
 * unremarkable rows about two different agents; grouped, they are one sentence
 * about one register nobody has been made responsible for — which is the
 * finding, and it is a project organisation question rather than a technical
 * one.
 */
export function crossingsOfSequence(): SequenceCrossing[] {
  const grouped = new Map<string, { capabilityId: string; initiativeId: string }[]>()

  for (const capability of capabilities) {
    for (const dependencyId of capability.dependsOn) {
      const dependency = capabilityById(dependencyId)

      for (const initiativeId of capability.initiativeIds) {
        if (dependency.initiativeIds.includes(initiativeId)) continue

        const waiting = grouped.get(dependencyId) ?? []
        waiting.push({ capabilityId: capability.id, initiativeId })
        grouped.set(dependencyId, waiting)
      }
    }
  }

  return [...grouped].map(([dependencyId, waiting]) => ({
    dependencyId,
    ownedBy: [...capabilityById(dependencyId).initiativeIds],
    waiting,
    // A sequence crossing is recorded when the capability that cannot finish
    // alone is the one the owners named as unable to finish alone — the
    // conversation was about Christel's fourth use case, not about the graph
    // underneath it. Asked of the sequence list rather than of both, because
    // the other recorded id was recorded for a crossing of the other kind.
    recorded: waiting.some((entry) => crossingsAlreadyRecorded.sequence.includes(entry.capabilityId)),
  }))
}
