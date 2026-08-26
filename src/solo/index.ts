import { soloActionsFor, type Runnable } from '../model/actions'
import { bridgeTwoReports } from './bridgeTwoReports'
import { checkWhatWeCanGet } from './checkWhatWeCanGet'
import { draftTheQualityChecks } from './draftTheQualityChecks'
import { findWhereItOriginates } from './findWhereItOriginates'
import { mapItIntoTheModel } from './mapItIntoTheModel'
import { settleWhatItMeans } from './settleWhatItMeans'
import { writeTheRequest } from './writeTheRequest'

/**
 * THE AGENTS THAT RUN ON THEIR OWN, AS THINGS THAT RUN.
 *
 * `model/agents.ts` says what the twelve *are* — the heading each is listed
 * under, the imperative line saying what a person does with it, and the one
 * that runs only in company. This is where each of the rest becomes something a
 * person can set going on its own: a question in their own words, the name of
 * the work on the button, what they supply, and one agent doing its own work
 * and no neighbour's.
 *
 * **A run of its own is a chain of one.** Every declaration below goes through
 * `chainRun` — the same machinery the eight situations use — so a solo run
 * hands its answer to the same table, is drawn by the same shell, exports
 * through the same file, and is held to the same guard on what it may claim
 * about the rows that need nobody. Nothing in `ui/Action.tsx` learned that
 * these exist, which is the property this whole codebase is built on.
 *
 * **Seven declarations, eleven agents that open a run, and the twelfth is the
 * finding.** The three figures are different and each of them is worth being
 * exact about.
 *
 * *Seven here.* Four of the twelve are already the whole of the work in one of
 * the fifteen declared actions — the lineage agent twice over, and the
 * monitoring agent, the control framework and the agreement agent once each. A
 * declaration here beside those would be two doors onto one agent asking one
 * question, so the entrance offers the action that already exists.
 * `opensARunOfItsOwn` below is where the two kinds of door are counted as one,
 * so that no screen has to know which kind it is offering.
 *
 * *And the twelfth opens nothing.* The sourcing impact agent has no declaration
 * here, because the forward walk that would answer its question was put in
 * front of the owners and not selected — see `onlyInAChain` in
 * `model/agents.ts`, which carries the reason the entrance prints. Drawing a
 * run to fill the gap would have been the environment claiming a capability it
 * has not been given.
 *
 * **Kept apart from `model/agents.ts` on the rule the situations follow.** The
 * list of twelve is read by half the environment and must stay cheap to import;
 * a declaration pulls in the whole estate.
 */
/*
  In the order the entrance draws them — requirements, sourcing, integration,
  quality — rather than in the order they were written. A reader who has just
  scanned the list of twelve and wants to see what one of the rows opens should
  find these in the order they scanned.
*/
export const SOLO_RUNS: readonly Runnable[] = [
  writeTheRequest,
  settleWhatItMeans,
  checkWhatWeCanGet,
  findWhereItOriginates,
  mapItIntoTheModel,
  draftTheQualityChecks,
  bridgeTwoReports,
]

/**
 * The declaration behind one agent's own run, or null.
 *
 * Null rather than a throw, on the rule every lookup reached from a URL
 * follows: an address is typed, truncated and forwarded, and a blank screen
 * with a stack trace is the one failure this environment cannot afford in front
 * of the people it is being shown to.
 */
export function soloRunFor(capabilityId: string): Runnable | null {
  return SOLO_RUNS.find((run) => run.id === capabilityId) ?? null
}

/**
 * WHETHER THIS AGENT CAN BE PUT TO WORK ON ITS OWN AT ALL, BY EITHER DOOR.
 *
 * One predicate, in one place, because three things read it and they must not
 * come to disagree: the entrance counts it into *N of the twelve*, the row
 * decides what to draw, and the test asks whether every one of the twelve is
 * accounted for. Two of those reading it two ways is how a screen comes to
 * count eleven and draw ten.
 *
 * The two kinds of door are deliberately not distinguished here. A visitor does
 * not care whether the work they are about to set going is declared among the
 * fifteen actions or as a run of this agent's own; they care that exactly one
 * agent is about to do exactly the piece of work the row names.
 */
export function opensARunOfItsOwn(capabilityId: string): boolean {
  return soloRunFor(capabilityId) !== null || soloActionsFor(capabilityId).length > 0
}
