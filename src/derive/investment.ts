import type { BlockId, Capability, Rung, Size, TriggerId } from '../model/types'
import { capabilitiesToBuild, capabilityById, ownedCapabilities } from '../model/capabilities'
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
 * to be a leaf agent. The rule stays because it is the one that stops a
 * programme starting with its most impressive screen, and that temptation is
 * not a thing that gets fixed once.
 *
 * **A fifth thing overrides all four, once.** The lineage Q&A agent is the
 * September MVP, and it is the only entry on the selected list with a date
 * against it. A schedule derived purely from dependency and cost put it near
 * the back, which would have been a schedule the owner could disprove by
 * walking down the corridor. It is in wave 2. A commitment somebody has
 * already made beats an ordering somebody has just authored, and saying so
 * here is cheaper than letting the rule quietly acquire an exception.
 */

const SIZE_ORDER: Record<Size, number> = { S: 1, M: 2, L: 3, XL: 4 }

export interface Wave {
  number: number
  name: string
  /** Why these, here. The sentence a management team will actually ask for. */
  why: string
  capabilityIds: string[]
}

/**
 * The three the whole schedule stands on, named once so that the sentence
 * about them and the wave that contains them cannot come apart.
 */
const FOUNDATION = ['provenance-log', 'structured-lexicon-index', 'structured-policy-index']

/**
 * HOW MANY OF THE USE CASES CANNOT START UNTIL THE FOUNDATION IS THERE —
 * COUNTED, BECAUSE THE PARAGRAPH AT THE TOP OF THIS FILE SAYS IT MUST BE.
 *
 * The first wave's sentence ended *six of the thirteen cannot start without one
 * of them*, with both figures typed. They were right on the day they were
 * typed, which is the most dangerous state for a stored number to be in: this
 * whole file exists to keep the counted apart from the estimated, and a stored
 * count reads as a counted one while behaving like an authored one. Rename a
 * dependency, add a fourteenth use case, move the policy index and the
 * sentence goes on saying six with nothing to notice it.
 *
 * The preconditions are excluded from the denominator on purpose rather than
 * by accident of the filter: *the thirteen* is what the owners selected, and
 * agent orchestration waiting on the provenance log is the floor resting on
 * the floor, which is not the fact this sentence is making.
 */
function useCasesResting(on: readonly string[]): number {
  return ownedCapabilities().filter((capability) => capability.dependsOn.some((id) => on.includes(id))).length
}

/**
 * THE SECOND WAVE'S ROW, NAMED ONCE FOR THE REASON THE FOUNDATION IS.
 *
 * Its sentence counts the entries that are not the MVP — it said *the other
 * three* — and a wave's own membership is the last thing that should be typed
 * into the sentence about it. Move an entry in or out below and the sentence
 * moves with it; typed, it would go on saying three with nothing to notice.
 */
const MVP = 'lineage-qa'

const MVP_WAVE = [
  // The MVP. Nothing else on the list has a month against it, and a
  // schedule that put the one thing already being built behind five waves
  // of things nobody has started would be a schedule the owner could
  // disprove by walking down the corridor.
  MVP,
  // Every question in this wave is asked *of* something, and today that
  // something is a loose question in somebody's own words. This agent is
  // the on-ramp: cheap, dependent only on the two indexes below it, and
  // the difference between agents that can be demonstrated and agents that
  // can be reached.
  'intake-agent',
  'availability-readiness',
  // Conflict detection is the brake on definition drift, and it is inside
  // this row rather than beside it. Keeping it as a separate entry is what
  // would let a programme fund the accelerator in wave 2 and postpone the
  // brake to wave 5. It cannot be postponed now, because there is nothing
  // separate to postpone.
  'frim-bldm-proposal',
]

/** The third wave's row, named for the same reason: its sentence counts it. */
const PEOPLE_WAVE = ['golden-source', 'sourcing-agreement-consistency']

/**
 * THE HAND-KEPT DOCUMENTS ONE DELIVERY ARRANGEMENT IS SPREAD ACROSS, COUNTED
 * OFF WHAT THE AGENTS ACTUALLY READ.
 *
 * Wave 3's sentence said *three hand-kept documents* with the figure typed
 * out, next to a list of the same three in prose — two ways of saying one
 * thing, free to disagree. These are the registers the unselected precondition
 * would have held as one structured thing, and the count is how many of them
 * the wave's own agents still have to read separately. An agent that stopped
 * reading one, or a precondition that arrived and took one off this list,
 * moves the sentence without anybody remembering to.
 */
const HAND_KEPT = ['data-sharing-agreement', 'standard-feed-definition', 'source-registrations']

function handKeptDocuments(capabilityIds: readonly string[]): number {
  const read = new Set(capabilityIds.flatMap((id) => capabilityById(id).reads))
  return HAND_KEPT.filter((registerId) => read.has(registerId)).length
}

export const waves: readonly Wave[] = [
  {
    number: 1,
    name: 'Foundation',
    why: `The provenance log is cheap now and expensive later, and without it nothing above it is accountable to anybody. The two indexes are the same argument about content: until the lexicon and the policy library can be searched rather than read, every question about what a term means or what a requirement rests on is somebody opening documents. ${useCasesResting(
      FOUNDATION,
    )} of the ${ownedCapabilities().length} use cases cannot start without one of them.`,
    capabilityIds: [...FOUNDATION],
  },
  {
    number: 2,
    name: 'The MVP, and the questions that stop the chain',
    why: `One of these has a date on it: the lineage Q&A agent is the September MVP, the only entry on the selected list that is a commitment rather than an intention, and it rests on nothing but the lexicon index. The other ${
      MVP_WAVE.filter((id) => id !== MVP).length
    } carry the largest single saving, which is in "we already have it", because that is where the chain stops. The FRIM & BLDM agent carries maximum materiality against an effort anyone would call feasible — and it is where the brake sits as well as the accelerator, because the comparison that spots a near-duplicate term is the same agent that proposes one. The availability agent is the expensive one here, and the reason is the part of its question that reaches into another domain: access to another domain's models does not exist today and is real work rather than configuration.`,
    capabilityIds: [...MVP_WAVE],
  },
  {
    number: 3,
    name: 'Where most of the people are',
    why: `This wave used to open with its own precondition — the delivery arrangement, the register of authorised sources and the feed definition held as one structured thing — and that precondition was not selected. So the ${
      PEOPLE_WAVE.length
    } agents here start on ${handKeptDocuments(
      PEOPLE_WAVE,
    )} hand-kept documents rather than on data, which is not a reason to move them and is the reason the sourcing agreement agent carries an unbuilt dependency on its own row.`,
    capabilityIds: [...PEOPLE_WAVE],
  },
  {
    number: 4,
    name: 'Trust and evidence',
    why: 'The Data Quality Generator writes the checks; the monitoring agent runs them and watches for the movement nobody wrote one for; the Smart Control Framework reads the whole framework against what is actually there. The snapshot store is what turns reproducibility from a promise into a button, and both the monitoring agent and the reconciliation agent are waiting on it.',
    capabilityIds: [
      'control-quality-requirements',
      'snapshot-store',
      'control-evidence-store',
      // Behind the generator that writes the rules and the store that keeps
      // the history, both of which are in this wave and both of which come
      // before it inside it.
      'dq-monitoring',
      // Behind the monitoring agent and the evidence store, for the same
      // reason: a pack is assembled out of runs that have happened, and it
      // lands somewhere.
      'smart-control-framework',
    ],
  },
  {
    number: 5,
    name: 'Closing the chain',
    why: 'What is left is what leans on something else. The reconciliation agent needs a frozen close to compare two readings across. The mapping from a requirement to where it physically lands waits on the attribute being proposed in the first place. The sourcing impact agent waits on nothing in this catalogue — and that is the finding rather than the good news, because what it waits on is impact analysis, which was not selected.',
    capabilityIds: ['reconciliation-explanation', 'pdm-functional-mapping', 'impact-of-sourcing-change'],
  },
  {
    number: 6,
    name: 'Ambition',
    why: 'The one integrated workflow is what everything above it comes to live in, and its whole saving — retyping and handovers removed — only arrives once there is something to remove it between. It is also the largest build on the list, and none of it is intelligent. Orchestration is the same argument about state.',
    capabilityIds: ['one-integrated-workflow', 'agent-orchestration'],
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
 * it or beside it, and nothing it needs went unselected.
 *
 * Read the wave alongside it. This is not "start all of these on Monday": for
 * anything past wave 1 it means the schedule has already put its prerequisites
 * in front of it, so when its wave comes nothing will be holding it up. What
 * can begin literally today is the head of this list, the entries in wave 1.
 *
 * **The second clause was missing and the screen caught it.** This asked only
 * `blockedBy`, and the investment table's own column asks `blockedBy` *and*
 * whether anything the capability rests on is being built at all — so the
 * sentence over the table said seventeen while fifteen rows underneath it read
 * *Nothing ahead of it*. One quantity, two predicates, which is the fault this
 * environment has been bitten by more than any other.
 *
 * It is the harder clause that was missing, not the softer one. A prerequisite
 * scheduled for an earlier wave will arrive; a prerequisite the owners did not
 * select will not arrive at all, and a capability resting on one cannot be
 * started in any wave. So it belongs here on the meaning of the word as well
 * as on the arithmetic.
 */
export function unblocked(): InvestmentSummary[] {
  return capabilitiesToBuild()
    .map((capability) => investmentFor(capability.id))
    .filter(
      (summary) =>
        summary.blockedBy.length === 0 && capabilityById(summary.capabilityId).unbuiltDependencies.length === 0,
    )
    .sort((a, b) => a.wave - b.wave || a.capabilityId.localeCompare(b.capabilityId))
}
