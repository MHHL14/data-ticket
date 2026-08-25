import type { Runnable } from '../model/actions'
import { setUpAUseCase } from './setUpAUseCase'
import { changeAUseCase } from './changeAUseCase'
import { sourceADataGap } from './sourceADataGap'
import { defineSourceImpact } from './defineSourceImpact'
import { performAQualityCheck } from './performAQualityCheck'
import { reconcileTwoReports } from './reconcileTwoReports'
import { validateControls } from './validateControls'
import { establishLineage } from './establishLineage'

/**
 * THE EIGHT SITUATIONS, AS THINGS THAT RUN.
 *
 * `model/situations.ts` says what the eight *are* — the verb-first title, the
 * group, the ordered chain of agents — and is read by the entrance screen, by
 * the field model and by the marks. This is where each of them becomes
 * something a person can set going: a question in their own words, the name of
 * the work on the button, what they supply, and the agents taking their turns.
 *
 * The two are kept apart deliberately. The list of eight is read by half the
 * environment and must stay cheap to import; a declaration pulls in the whole
 * estate. And the test that matters here is the one that puts them back
 * together: every declaration's agents are its situation's chain, in its
 * situation's order, or one of the two has drifted.
 *
 * **A situation runs through the same shell as an action.** `ui/Action.tsx`
 * draws all fifteen actions and all eight situations, and no branch in it knows
 * which of the twenty-three it is drawing. That property is the most valuable
 * thing in this codebase and every one of the eight below is written to keep
 * it: where a situation seemed to need something the shell could not do, what
 * changed was what a declaration may say — a handover, a condition, a block of
 * registered facts — and never a branch in the component.
 */
export const SITUATION_RUNS: readonly Runnable[] = [
  setUpAUseCase,
  changeAUseCase,
  sourceADataGap,
  defineSourceImpact,
  performAQualityCheck,
  reconcileTwoReports,
  validateControls,
  establishLineage,
]

/**
 * The declaration behind one situation, or null.
 *
 * Null rather than a throw, on the rule every lookup reached from a URL
 * follows: an address is typed, truncated and forwarded, and a blank screen
 * with a stack trace is the one failure this environment cannot afford in front
 * of the people it is being shown to.
 */
export function situationRunFor(situationId: string): Runnable | null {
  return SITUATION_RUNS.find((run) => run.id === situationId) ?? null
}
