import type { BlockId, Capability } from './types'
import { capabilities, capabilityById } from './capabilities'

/**
 * THE TWELVE YOU CAN RUN ON THEIR OWN — THE SECOND OF THE TWO WAYS IN.
 *
 * The other door offers eight situations, each a chain of agents working in
 * turn. This one offers the agents themselves, one at a time, for a visitor
 * who already knows which piece of work they want doing. Twelve rather than
 * thirteen: *one integrated workflow* is one of the selected use cases and it
 * is not something anybody clicks — it is the environment, the chains and the
 * handovers between them — so it has no row here and `agents.test.ts` pins
 * that as a statement rather than leaving it to be discovered.
 *
 * **Counted out of the catalogue rather than listed again.** The twelve are
 * whatever `capabilities.ts` files as `kind: 'agent'`. A list of ids kept here
 * would be a second place the twelve are written down, and the day one is
 * renamed the two lists disagree without anybody being told.
 *
 * THE BLOCK BESIDE AN AGENT IS A SHELF, NOT A HOME, AND THAT DISTINCTION IS
 * THE WHOLE REASON IT IS DECLARED HERE RATHER THAN DERIVED.
 *
 * `capabilities.ts` is emphatic that a capability has no home: which blocks it
 * serves is *derived*, in `touchpoints.ts`, from the places the screens
 * declare they cannot answer without it. That derivation answers **where a
 * capability is needed**, and it is the honest answer to that question — which
 * is exactly why it is the wrong answer to this one. This asks something
 * narrower and more mundane: **under which of the four headings does a visitor
 * go looking for this agent.**
 *
 * The two genuinely differ, and they differ in ways that would be silently
 * wrong if this were computed:
 *
 * - The **reconciliation agent** has one declared touchpoint and it is in the
 *   requirements block, because that is where two readings of one term are
 *   drawn. Nobody looks for it there. Explaining why two reports disagree is
 *   quality work and a visitor scanning four headings will scan Quality.
 * - The **sourcing impact agent** is needed in all four blocks, one place
 *   each. Derived, it would be filed by whichever block happened to come first
 *   in a list; a heading chosen by tie-break is a heading chosen by nobody.
 * - The **lineage Q&A agent** ties three-all between Integration and Quality
 *   for the same reason.
 * - The **availability & readiness agent** is the case where the two agree and
 *   the agreement is the interesting part: it is owned by the translation
 *   initiative, needed entirely in Sourcing, and shelved in Sourcing. The
 *   crossing stays visible where it belongs — on the initiative — instead of
 *   being flattened here.
 *
 * So it is a declaration, deliberately, and the test pins the property that
 * makes a declaration safe: the four headings account for all twelve, each
 * exactly once, with no heading left empty.
 */
const LISTED_UNDER: Record<string, BlockId> = {
  'intake-agent': 'requirements',
  'frim-bldm-proposal': 'requirements',
  'availability-readiness': 'sourcing',
  'golden-source': 'sourcing',
  'sourcing-agreement-consistency': 'sourcing',
  'impact-of-sourcing-change': 'sourcing',
  'pdm-functional-mapping': 'integration',
  'control-quality-requirements': 'quality',
  'dq-monitoring': 'quality',
  'reconciliation-explanation': 'quality',
  'smart-control-framework': 'quality',
  'lineage-qa': 'quality',
}

/** The twelve, in the catalogue's own order. */
export function agents(): Capability[] {
  return capabilities.filter((capability) => capability.kind === 'agent')
}

/**
 * The heading this agent is listed under. Throws rather than defaulting: an
 * agent added to the catalogue and forgotten here would otherwise fall
 * quietly into whichever block the default named, and a visitor would look for
 * it under a heading nobody chose for it.
 */
export function listedUnder(agentId: string): BlockId {
  const block = LISTED_UNDER[agentId]
  if (block === undefined) throw new Error(`No heading declared for agent: ${agentId}`)
  return block
}

export function agentsUnder(blockId: BlockId): Capability[] {
  return agents().filter((agent) => listedUnder(agent.id) === blockId)
}

/**
 * WHAT A PERSON DOES WITH THIS AGENT, IN THE OWNERS' OWN IMPERATIVE LINE.
 *
 * Throws rather than defaulting, for the reason `listedUnder` does. The field
 * is optional on the catalogue because seven entries there are preconditions
 * nobody does anything with — but every one of the twelve has a line, and an
 * agent that arrived without one would otherwise be drawn with an empty
 * second column, which on a list somebody is choosing from is the one row
 * they cannot choose.
 */
export function whatYouDoWith(agentId: string): string {
  const line = capabilityById(agentId).whatYouDoWithIt
  if (line === undefined) throw new Error(`No line saying what you do with: ${agentId}`)
  return line
}

/**
 * THE AGENT WHOSE WORK IS ONLY MEANINGFUL IN COMPANY, AND WHY.
 *
 * Eleven of the twelve open a run of their own. One does not, and the entrance
 * says so in that agent's own words rather than leaving a row that looks
 * pressable and is not.
 *
 * **This is a refusal rather than a gap in the authoring.** The sourcing impact
 * agent asks which downstream products depend on a source, and the forward walk
 * that would answer it — *Impact analysis* — was put in front of the owners and
 * left out of the thirteen. What it can do without a neighbour is name the
 * elements a register is the record for and stop; the paths from there, the
 * consumers at the far end and the places those paths cannot be read through
 * are the lineage agent's, one step later in the chain. A run of its own would
 * therefore have been the one screen in this environment that answered a
 * question the catalogue records as unanswerable — and answered it half way,
 * under the agent's own name, contradicting the boundary its own info panel
 * states. `capabilities.ts` carries the same fact twice already, once as an
 * unbuilt dependency and once as the first thing this agent says it cannot do.
 *
 * It is not unreachable, and that is what makes the refusal affordable: it
 * leads the chain in *Define impact of a changing source*, where the lineage
 * agent walks each of those paths as far as the graph can be read and the
 * agreement agent says which supplier arrangements would have to move.
 *
 * **A map with one entry rather than a field on the capability**, because what
 * is recorded here is a fact about *this environment's doors* — which agents
 * this entrance opens — and not about the capability itself. A capability has
 * no home and no navigation; putting a sentence about what the agent list draws
 * onto the investment catalogue would be the second time this project put a
 * screen's business into that file.
 */
const ONLY_IN_A_CHAIN: Record<string, string> = {
  'impact-of-sourcing-change': 'Only in a chain — nothing on the selected list computes its reach',
}

/**
 * Why this agent has no run of its own, or null where it has one.
 *
 * Null rather than a throw, and it is the one lookup in this file that
 * defaults: the eleven that open a run are the ordinary case, and a screen
 * asking *is there a reason here* has to be able to be told no.
 */
export function onlyInAChain(agentId: string): string | null {
  return ONLY_IN_A_CHAIN[agentId] ?? null
}
