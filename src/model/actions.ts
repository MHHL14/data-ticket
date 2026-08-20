import type { BlockId, TriggerId } from './types'

/**
 * THE FIFTEEN THINGS A PERSON CAN COME HERE TO DO.
 *
 * The blocks are where you are; the triggers are what you came to do. Until
 * now those were two axes of navigation — pick a way in, then pick a block —
 * and a visitor had to choose twice before seeing anything. They are one axis
 * now: an action is a thing you do *inside* a block, and this file is the only
 * place the fifteen are written down.
 *
 * One declaration, read by three screens. The home dashboard lists a block's
 * actions on its tile, the block screen lists them again under its table, and
 * the action shell will run them. Three lists of the same fifteen, written
 * three times, is how two of them come to disagree about what this environment
 * can do — which in a place whose entire argument is that the same figure
 * counted twice must agree is not a tidiness problem.
 *
 * **Fifteen and not sixteen.** Integration & Products has three: no capability
 * in the catalogue answers *was it built properly this month*, and drawing an
 * action with no agent behind it would fill the grid at the cost of hiding the
 * one finding that block exists to make — that it is served entirely by its
 * neighbours' agents and owns none of its own.
 *
 * **The button never says Run.** It says the name of the work, because a
 * person about to hand a question to four agents should be able to read what
 * they are about to set going without having read the paragraph above it.
 */

export interface Action {
  id: string
  block: BlockId
  trigger: TriggerId
  /** The question somebody arrives with, in their words rather than the model's. */
  question: string
  /** The name of the work. Never "Run". */
  button: string
  /** What comes back, so a tile can say what it would produce before it produces it. */
  returns: string
  /**
   * THE SCREEN THAT ALREADY ANSWERS THIS, WHERE ONE DOES.
   *
   * Four of the fifteen have an answer in the environment today — the four
   * screens that used to be the "ways in", each of which turns out to be one
   * block's action of one trigger wearing a navigation group as a hat. They
   * are addressed through the block now: `#/requirements?do=explore` rather
   * than `#/explore`.
   *
   * The other eleven answer null, and the screens listing them say so in
   * words. A declaration that claimed an answer which is not there would put
   * a button on a tile that leads nowhere, and a button that visibly does
   * nothing does not read as candid — it reads as broken.
   */
  answeredBy: TriggerId | null
}

export const ACTIONS: readonly Action[] = [
  /* ------------------------------------------- Requirements & Definitions */
  {
    id: 'search-the-repository',
    block: 'requirements',
    trigger: 'explore',
    question: 'I want to search the requirements repository',
    button: 'Search the repository',
    returns: 'whether this concept exists already, in which reports, under which definition — and the near misses',
    answeredBy: 'explore',
  },
  {
    id: 'derive-data-requirements',
    block: 'requirements',
    trigger: 'change',
    question: 'A new reporting demand is arriving. What do I need?',
    button: 'Derive data requirements',
    returns: 'requirements in stacks, each with its term, attribute, critical status, quality demands and availability',
    answeredBy: 'change',
  },
  {
    id: 'check-the-approval-queue',
    block: 'requirements',
    trigger: 'run',
    question: 'What is waiting for approval, and on whose desk?',
    button: 'Check the approval queue',
    returns: 'the new terms that are stuck, how long they have waited, and who is holding each one',
    answeredBy: null,
  },
  {
    id: 'show-the-definition-as-it-stood',
    block: 'requirements',
    trigger: 'prove',
    question: 'Which definition held in June 2024?',
    button: 'Show the definition as it stood',
    returns: 'the wording of the time, the change that replaced it, and the reason it was replaced',
    answeredBy: null,
  },

  /* ------------------------------------------------------------- Sourcing */
  {
    id: 'check-availability',
    block: 'sourcing',
    trigger: 'explore',
    question: 'Do we have this already, and for which entities?',
    button: 'Check availability',
    returns: 'the seven-degree answer per entity, with how far back the history goes',
    answeredBy: null,
  },
  {
    id: 'propose-the-golden-source',
    block: 'sourcing',
    trigger: 'change',
    question: 'Where should this come from?',
    button: 'Propose the golden source',
    returns: 'the authoritative register with its reasoning, the candidates that contradict it, and a draft amendment',
    answeredBy: null,
  },
  {
    id: 'check-this-periods-deliveries',
    block: 'sourcing',
    trigger: 'run',
    question: 'What arrived this month?',
    button: 'Check the deliveries',
    returns: 'per entity: on time, complete, and where it departs from what was signed',
    answeredBy: null,
  },
  {
    id: 'trace-to-source',
    block: 'sourcing',
    trigger: 'prove',
    question: 'Where did this figure come from?',
    button: 'Trace to source',
    returns: 'the path back to the register it originated in, with the breaks in it marked',
    answeredBy: null,
  },

  /* --------------------------------------------- Integration & Products */
  {
    id: 'explain-this-transformation',
    block: 'integration',
    trigger: 'explore',
    question: 'What does this step actually do?',
    button: 'Explain this transformation',
    returns: 'the logic in plain language, tied back to the lexicon term and the attribute',
    answeredBy: null,
  },
  {
    id: 'propose-the-mapping',
    block: 'integration',
    trigger: 'change',
    question: 'How does this get from source to data product?',
    button: 'Propose the mapping',
    returns: 'the proposed step and where it would land',
    answeredBy: null,
  },
  {
    id: 'show-the-build-chain',
    block: 'integration',
    trigger: 'prove',
    question: 'Show me the chain from source to reported line',
    button: 'Show the build chain',
    returns: 'the whole chain, with the undocumented steps marked as undocumented',
    answeredBy: null,
  },

  /* --------------------------------------- Quality, Controls & Lineage */
  {
    id: 'show-the-rules',
    block: 'quality',
    trigger: 'explore',
    question: 'Which rules watch this, and what do they check?',
    button: 'Show the rules',
    returns: 'the rules standing over this attribute, or the fact that there are none',
    answeredBy: null,
  },
  {
    id: 'propose-dq-requirements',
    block: 'quality',
    trigger: 'change',
    question: 'Which quality demands follow from this?',
    button: 'Propose DQ requirements',
    returns: 'draft checks derived from the definition and the critical status',
    answeredBy: null,
  },
  {
    id: 'run-the-checks',
    block: 'quality',
    trigger: 'run',
    question: 'Run the checks on a month and show me what broke',
    button: 'Run the checks',
    returns: 'outcomes per entity, with the deviations and how large each one is',
    answeredBy: 'run',
  },
  {
    id: 'assemble-the-evidence-pack',
    block: 'quality',
    trigger: 'prove',
    question: 'Somebody is asking what stands behind this control',
    button: 'Assemble the evidence pack',
    returns: 'what ran, what came out, and who signs — as something you can hand over',
    answeredBy: 'prove',
  },
]

export function actionsForBlock(blockId: BlockId): Action[] {
  return ACTIONS.filter((action) => action.block === blockId)
}

export function actionsForTrigger(trigger: TriggerId): Action[] {
  return ACTIONS.filter((action) => action.trigger === trigger)
}

/**
 * Null rather than a throw, for the reason every other lookup reached from a
 * URL answers null: an address is typed, truncated and forwarded, and a blank
 * screen with a stack trace is the one failure this environment cannot afford
 * in front of the people it is being shown to.
 */
export function actionById(id: string): Action | null {
  return ACTIONS.find((action) => action.id === id) ?? null
}

/** The action a block answers with a given trigger, where it has one. */
export function actionFor(blockId: BlockId, trigger: TriggerId): Action | null {
  return ACTIONS.find((action) => action.block === blockId && action.trigger === trigger) ?? null
}
