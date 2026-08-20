import type { BlockId, Capability, Rung, Size, TriggerId } from '../model/types'
import { capabilitiesToBuild, capabilityById } from '../model/capabilities'
import { ladder, type LadderRung } from '../model/agentLadder'
import { initiativeById } from '../model/initiatives'
import { blocksFor, touchpointCount, triggersFor } from '../model/touchpoints'

/**
 * The investment agenda, derived rather than written down.
 *
 * **The ranking is counted, the sizes are estimated, and the environment must
 * never let those two look alike.** `places` is a fact about this model: the
 * number of spots where a screen has said, in its own words, that it cannot
 * answer something without this capability. A room can dispute whether a
 * screen should ask that question; it cannot dispute that the screen asks it,
 * because they clicked it on the way in. `build` and `materiality` are one
 * person's t-shirt sizes and carry none of that weight — they are here to
 * start an argument with the owner, and an owner who has one is giving you
 * exactly what you came for.
 *
 * **Three orderings, and they answer three different questions.** The ranking
 * is *what matters most* and it is counted. The wave is *what can be started*
 * and it is authored. The rung is *how deep does it reach*, which is what a
 * room means when it asks about risk — and it is neither counted nor
 * scheduled, it is a property of the capability. Keeping them apart is what
 * lets the environment answer each one without the others quietly leaning on
 * the answer.
 *
 * **The waves encode four rules, in this order of precedence:** registers
 * before the agents that read them · questions that stop work before questions
 * that do work · broad and cheap before deep and expensive · compositions
 * last. They are authored, not computed — but the dependency graph proves them
 * consistent, and where the two disagree it is the wave assignment that is
 * wrong.
 *
 * The fourth rule currently orders nothing, and that is worth saying rather
 * than quietly dropping: the only entry that was ever a composition turned out
 * to be a leaf agent, and it moved from the last wave to the second when it
 * stopped being glue. The rule stays because it is the one that stops a
 * programme starting with its most impressive screen, and that temptation is
 * not a thing that gets fixed once.
 */

const SIZE_ORDER: Record<Size, number> = { S: 1, M: 2, L: 3, XL: 4 }

export interface Wave {
  number: number
  name: string
  /** Why these, here. The sentence a management team will actually ask for. */
  why: string
  capabilityIds: string[]
}

export const waves: readonly Wave[] = [
  {
    number: 1,
    name: 'Foundation',
    why: 'The provenance log is cheap now and expensive later, and without it nothing above it is accountable to anybody. The lexicon index sits underneath four agents in two blocks; until it exists, every question about a definition is somebody reading documents.',
    capabilityIds: ['provenance-log', 'structured-lexicon-index'],
  },
  {
    number: 2,
    name: 'The questions that stop the chain',
    why: 'The largest single saving is in "we already have it", because that is where the chain stops. The FRIM & BLDM agent carries maximum materiality against an effort anyone would call feasible — and it is where the brake sits as well as the accelerator, because the comparison that spots a near-duplicate term is the same agent that proposes one. The availability agent is the expensive one here, and the reason is the part of its question that reaches into another domain: access to another domain\'s models does not exist today and is real work rather than configuration.',
    capabilityIds: [
      // Every question in this wave is asked *of* something, and today that
      // something is a loose question in somebody's own words. This agent is
      // the on-ramp: cheap, dependent only on the index below it, and the
      // difference between four agents that can be demonstrated and four
      // agents that can be reached. Placed here rather than in wave 1 because
      // it reads the index, and rather than later because leaving it out
      // means the wave that carries the biggest saving has no front door.
      // It used to share this wave with a separate `request-interpreter` and a
      // separate policy-and-definition agent, both doing part of that same
      // on-ramping; all three are one id now, so one line carries the job.
      //
      // Moved out of the last wave, where it sat as an orchestration of four
      // agents that had to exist first. It is not one: it helps a person write
      // a request and runs nothing. Nothing holds it at the back of the
      // schedule any more, and the questions in this wave are asked of what it
      // produces — leaving it in wave 6 would schedule the answers years ahead
      // of anything worth asking them about.
      'intake-agent',
      'availability-readiness',
      // Two entries used to sit beside this one in this wave: the element
      // expression and the cross-report conflict detection. Both are this
      // agent's own behaviour, and the second is why this line matters more
      // than the schedule. Conflict detection is the brake on definition
      // drift; keeping it as a separate row is what would let a programme fund
      // the accelerator in wave 2 and postpone the brake to wave 5. It cannot
      // be postponed now, because there is nothing separate to postpone.
      'frim-bldm-proposal',
    ],
  },
  {
    number: 3,
    name: 'Where most of the people are',
    why: 'The precondition first: while the delivery arrangement, the register of authorised sources and the feed definition are three documents, carrying a change through them consistently means editing text in three places. Only then the things that run on them.',
    capabilityIds: [
      'structured-delivery-agreements',
      'golden-source',
      'sourcing-agreement-consistency',
      // Runs on the structured agreements, in the wave the spec reserves for
      // exactly that — "the precondition first, then what runs on it". It
      // cannot start until the agreements exist, which is why it sits behind
      // them inside this wave rather than beside them.
      'delivery-monitoring',
    ],
  },
  {
    number: 4,
    name: 'Trust and evidence',
    why: 'Coverage analysis is the cheapest real win in the whole list and needs no model at all. The snapshot store is what turns reproducibility from a promise into a button.',
    capabilityIds: [
      'coverage-analysis',
      'control-quality-requirements',
      'dq-execution',
      'control-evidence-store',
      'control-evidence-assembly',
      'snapshot-store',
    ],
  },
  {
    number: 5,
    name: 'Closing the chain',
    why: 'The semantic bridge is the piece you cannot buy anywhere, and everything downstream of business lineage waits on it. The blast radius is what the graph is for once it can be read — and the mapping from a requirement to where it physically lands is the only thing anybody has proposed for the block no initiative covers.',
    capabilityIds: [
      'semantic-bridge',
      'impact-analysis',
      // Christel's fourth, and the second crossing: it is impact analysis
      // pointed at a source, so it lands in the wave that builds impact
      // analysis and sits behind it there. Putting it earlier would schedule
      // an initiative to deliver something it has no way of delivering; putting
      // it in wave 6 would file a sourcing owner's own use case under ambition.
      'impact-of-sourcing-change',
      'pdm-functional-mapping',
    ],
  },
  {
    number: 6,
    name: 'Ambition',
    why: 'The one integrated workflow is what everything above it comes to live in, and its whole saving — retyping and handovers removed — only arrives once there is something to remove it between. Orchestration is the same argument about state. Regulatory lineage is the highest ambition and the longest path, a direction of travel rather than a plan.',
    capabilityIds: [
      'one-integrated-workflow',
      'agent-orchestration',
      'reconciliation-explanation',
      'anomaly-detection',
      // Reads the graph the semantic bridge fills in, which is why it waits a
      // wave behind it. What it answers includes where the chain stops: that
      // used to be a `chain-gap-detection` entry in wave 5, and it was never a
      // separate act — you find a break by walking the chain.
      'lineage-qa',
      'regulatory-lineage',
    ],
  },
]

export interface InvestmentSummary {
  capabilityId: string
  /** Places that name this capability directly. The number the ranking runs on. */
  places: number
  /** Places its parts are needed, for a composition. Never added to `places`, or the glue would outrank what it glues. */
  inheritedPlaces: number
  blocks: BlockId[]
  triggers: TriggerId[]
  initiativeIds: string[]
  /** The people. Empty when nobody has been made responsible — which is a finding, not a blank. */
  owners: string[]
  dependsOn: string[]
  /** What stands between this and being startable: see `unblocked`. */
  blockedBy: string[]
  wave: number
  /** How deep into the process it reaches. The risk axis, carried alongside the cost one. */
  rung: Rung
}

export function waveFor(capabilityId: string): number {
  const wave = waves.find((candidate) => candidate.capabilityIds.includes(capabilityId))
  if (!wave) throw new Error(`Capability in no wave: ${capabilityId}`)
  return wave.number
}

/**
 * What still stands in the way.
 *
 * The obvious reading — "dependencies that have not been built" — returns
 * every dependency of everything, because nothing in this catalogue has been
 * built. Read that way the environment announces that not one thing can be
 * started, which is false and demoralising and the exact opposite of what it
 * is trying to say: the first wave rests on nothing and could begin on Monday.
 * So a **dependency** is out of the way once it either exists or is scheduled
 * in an earlier wave. Same wave is not earlier — the spec is explicit that
 * inside wave 3 the agreements come before the things that run on them.
 *
 * A **part** is judged more strictly. You can begin work on something whose
 * dependency is merely scheduled ahead of it: there is design, there is
 * interface, there is real work to do in parallel. A composition is nothing
 * but its parts, so until those parts exist there is no work to begin —
 * starting it means starting all of them, which is the four-things-half-built
 * trap rather than a plan. So a part counts as out of the way only when it
 * actually exists.
 *
 * No capability in the catalogue is composed of others today; the one that
 * claimed to be turned out to describe a leaf agent. This rule is therefore
 * dormant rather than dead, and it is exported so it can stay under test
 * against a composition the test builds — an unenforced `composedOf` would let
 * the next real one report itself startable when there is nothing in it to
 * start.
 */
export function blockedBy(capability: Capability): string[] {
  const dependencies = capability.dependsOn.filter((dependencyId) => {
    if (capabilityById(dependencyId).status === 'exists') return false
    return waveFor(dependencyId) >= waveFor(capability.id)
  })
  const parts = capability.composedOf.filter((partId) => capabilityById(partId).status !== 'exists')

  return [...dependencies, ...parts]
}

/** A composition's places are its parts', all the way down. Dormant, exported, and tested — see `blockedBy`. */
export function inheritedPlaces(capability: Capability): number {
  return capability.composedOf.reduce((total, partId) => {
    const part = capabilityById(partId)
    return total + touchpointCount(partId) + inheritedPlaces(part)
  }, 0)
}

export function investmentFor(capabilityId: string): InvestmentSummary {
  const capability = capabilityById(capabilityId)

  return {
    capabilityId,
    places: touchpointCount(capabilityId),
    inheritedPlaces: inheritedPlaces(capability),
    blocks: blocksFor(capabilityId),
    triggers: triggersFor(capabilityId),
    initiativeIds: capability.initiativeIds,
    owners: capability.initiativeIds.map((id) => initiativeById(id).owner),
    dependsOn: capability.dependsOn,
    blockedBy: blockedBy(capability),
    wave: waveFor(capabilityId),
    rung: capability.rung,
  }
}

/**
 * The investment list, in the order the counting puts it.
 *
 * Ties are broken on how many blocks it carries, then on materiality, then on
 * the cheaper build — broad and cheap before deep and expensive, which is the
 * third of the four ordering rules. Everything ranks on its own places and
 * never on its parts', so a composition would sit at the bottom of the list
 * that says what to fund however impressive its screen. That is the argument,
 * not an accident of sorting — and it holds whether or not anything is
 * currently composed.
 */
export function rankedToBuild(): InvestmentSummary[] {
  return capabilitiesToBuild()
    .map((capability) => investmentFor(capability.id))
    .sort((a, b) => {
      if (b.places !== a.places) return b.places - a.places
      if (b.blocks.length !== a.blocks.length) return b.blocks.length - a.blocks.length

      const left = capabilityById(a.capabilityId)
      const right = capabilityById(b.capabilityId)
      if (SIZE_ORDER[right.materiality] !== SIZE_ORDER[left.materiality]) {
        return SIZE_ORDER[right.materiality] - SIZE_ORDER[left.materiality]
      }
      if (SIZE_ORDER[left.build] !== SIZE_ORDER[right.build]) {
        return SIZE_ORDER[left.build] - SIZE_ORDER[right.build]
      }
      return a.capabilityId.localeCompare(b.capabilityId)
    })
}

/**
 * THE SAME LIST, READ ALONG THE RISK AXIS INSTEAD OF THE NEED ONE.
 *
 * `rankedToBuild` answers *what matters most*, counted. This answers *how deep
 * does it reach*, which is the question a management team asks second and the
 * one it is usually asking underneath the first. Both orderings run over one
 * list, because two lists of the same thing is how two screens come to
 * disagree.
 *
 * Every rung comes back, including the one nothing is on. An empty rung
 * dropped from the result would leave a screen unable to say the thing the
 * ladder exists to say — that no capability in this design writes back to a
 * register on its own authority — and it would look like a rendering
 * oversight rather than the design.
 *
 * Inside a rung the counted ranking is preserved rather than re-sorted, so a
 * reader moving between the two views sees the same order twice.
 */
export interface RungGroup {
  ladder: LadderRung
  capabilities: InvestmentSummary[]
  /** Places the screens declare for everything on this rung. The claim about where the value is, counted. */
  places: number
}

export function byRung(): RungGroup[] {
  const ranked = rankedToBuild()

  return ladder.map((entry) => {
    const on = ranked.filter((summary) => summary.rung === entry.rung)

    return {
      ladder: entry,
      capabilities: on,
      places: on.reduce((total, summary) => total + summary.places, 0),
    }
  })
}

/**
 * Needed in more than one block. Skip one of these and the environment stops
 * in several places at once, which is a different kind of argument from
 * "expensive" or "impressive".
 */
export function loadBearing(): InvestmentSummary[] {
  return rankedToBuild().filter((summary) => summary.blocks.length > 1)
}

/**
 * What could be started, in wave order — nothing it needs is still ahead of
 * it or beside it.
 *
 * Read the wave alongside it. This is not "start all of these on Monday": for
 * anything past wave 1 it means the schedule has already put its prerequisites
 * in front of it, so when its wave comes nothing will be holding it up. What
 * can begin literally today is the head of this list, the entries in wave 1.
 */
export function unblocked(): InvestmentSummary[] {
  return capabilitiesToBuild()
    .map((capability) => investmentFor(capability.id))
    .filter((summary) => summary.blockedBy.length === 0)
    .sort((a, b) => a.wave - b.wave || a.capabilityId.localeCompare(b.capabilityId))
}
