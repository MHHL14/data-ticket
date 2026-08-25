import type {
  ActionInput,
  ActionOutcome,
  ActionRun,
  ActionAgent,
  AgentAnswer,
  Handover,
  HandoverItem,
} from './actions'

/**
 * WHAT TURNS A LIST OF AGENTS INTO A CHAIN.
 *
 * A situation is not four agents drawn one under the other. It is four agents
 * **taking their turn**, each working on what the one before it handed over,
 * with a person deciding in between — and two of the three things in that
 * sentence are invisible unless the model holds them. This file holds them.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * THE HANDOVER
 * ─────────────────────────────────────────────────────────────────────────
 *
 * §6 of the design answers, per situation, exactly what passes: the intake
 * hands each requirement its verbal description, its legal reference chain and
 * — where the text leaves room — the question it weighed with the options it
 * considered. The mapping agent reads those three plus the granularity and the
 * accounting framework. The quality generator takes the term definition, the
 * attribute with its datatype and value list, and the element expression.
 *
 * Two properties make that a chain rather than a caption. The receiving agent
 * genuinely reads it — `answers` is handed the parcel and nothing else about
 * its predecessors — and what is in the parcel is a function of **what the
 * visitor decided**, so a requirement somebody turned down between two agents
 * does not reach the second one. That second property is the whole of what
 * "you decide between them" means; without it a decision is a record of an
 * opinion.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * THE CONDITION, WHICH IS THE ARGUMENT AND NOT THE DECORATION
 * ─────────────────────────────────────────────────────────────────────────
 *
 * *"Runs only for what availability cannot answer at home."* An agent that
 * starts only where the one before it could not answer is what makes the
 * expensive capability affordable, and it is the single most persuasive thing
 * a chain can show about its own economics. So a condition is declared with
 * the agent, **evaluated against what the chain actually handed over**, and
 * rendered as the reason it is standing down. It is never a fixed sentence: a
 * dimmed circle with a hard-coded line under it would be theatre, and this
 * environment's whole claim is that what it shows was counted.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * NOTHING HERE IS ASYNCHRONOUS, AND NOTHING HERE IS A MODEL
 * ─────────────────────────────────────────────────────────────────────────
 *
 * `runChain` is a pure function of the estate, the period and what the person
 * supplied. Call it twice and it answers twice the same. The screen paces the
 * reveal so that a person can watch one agent finish before the next starts,
 * and that pacing is a rendering decision that never touches a figure — the
 * counter counts what came back, not how long the timer has been running.
 */

/** What a chain has handed one agent, by the agent that handed it. */
export interface Handed {
  /** What that agent handed on. An agent that handed nothing gives an empty parcel rather than nothing at all. */
  handed: (capabilityId: string) => Handover
}

/** What an agent in a chain is given: the question, the estate, and the parcel. */
export interface ChainInput extends ActionInput, Handed {}

/**
 * WHAT AN AGENT RUNS ONLY FOR.
 *
 * Three parts and each has a job. `only` is the condition in the words a
 * visitor reads, present tense, and it is shown whether or not it held —
 * because it says what the agent is for. `needed` decides, from what the chain
 * has handed over, whether there is anything to do. `otherwise` says what came
 * back instead, counted: *"availability answered all six at home"* is a
 * different statement from *"nothing to do"*, and only the first one is worth
 * putting on a screen.
 */
export interface ChainCondition {
  only: string
  needed: (input: ChainInput) => boolean
  otherwise: (input: ChainInput) => string
}

/** One agent's turn in a chain. */
export interface ChainAgent extends ActionAgent {
  /** Its own work, over the estate and over what it was handed. */
  answers: (input: ChainInput) => AgentAnswer
  /** What it waits for, where it waits for more than its turn. */
  runsWhen?: ChainCondition
}

const NOTHING: Handover = { of: 'nothing', carries: [], items: [] }

/** A parcel, written as the design's own tables write one. */
export function handedOn(of: string, carries: readonly string[], items: readonly HandoverItem[]): Handover {
  return { of, carries, items }
}

/**
 * THE CHAIN, RUN.
 *
 * In declared order, each agent handed what the ones before it passed on, each
 * either answering or standing down with its condition on it. The result is an
 * ordinary `ActionOutcome`, which is what lets a chain hand its results to the
 * table every other answer in this environment is drawn in.
 */
export function runChain(agents: readonly ChainAgent[], input: ActionInput): ActionOutcome {
  const outcome: ActionOutcome = {}
  const parcels = new Map<string, Handover>()

  for (const agent of agents) {
    const given: ChainInput = { ...input, handed: (capabilityId) => parcels.get(capabilityId) ?? NOTHING }

    if (agent.runsWhen !== undefined && !agent.runsWhen.needed(given)) {
      /*
        It did not run, so it found nothing and hands nothing on — which is
        what makes a chain fall quiet behind a condition that did not hold
        rather than the next agent inventing work out of an empty parcel.
      */
      outcome[agent.capabilityId] = {
        rows: [],
        condition: agent.runsWhen.only,
        waiting: `${agent.runsWhen.only} — ${agent.runsWhen.otherwise(given)}`,
      }
      continue
    }

    const answer = agent.answers(given)
    outcome[agent.capabilityId] =
      agent.runsWhen === undefined ? answer : { ...answer, condition: agent.runsWhen.only }
    if (answer.hands !== undefined) parcels.set(agent.capabilityId, answer.hands)
  }

  return outcome
}

/**
 * A DECLARATION WHOSE AGENTS TAKE THEIR TURNS.
 *
 * The shell's contract is unchanged — one `run` that answers the whole
 * question — and what changes is where that answer comes from. A declaration
 * that assembled its four blocks in one function could compute the fourth
 * without the first, and nothing would show; here the fourth is handed the
 * third's parcel or it is handed nothing.
 */
export function chainRun(parts: Omit<ActionRun, 'agents' | 'run'> & { agents: readonly ChainAgent[] }): ActionRun {
  return { ...parts, run: (input) => runChain(parts.agents, input) }
}
