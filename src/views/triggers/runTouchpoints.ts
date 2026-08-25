import type { Touchpoint } from '../../model/types'

/**
 * WHAT RUN CANNOT ANSWER ON ITS OWN.
 *
 * Beside the screen rather than inside it, for the reason
 * `exploreTouchpoints.ts` sets out: every screen reads its figures through the
 * session layer, the session layer reads this count, and a declaration living
 * in the view module puts the environment in an import cycle.
 *
 * Each entry names the block whose *question* is being asked rather than the
 * screen the pixels are on — which is why "which reports did a missed run
 * cost" is an Integration touchpoint and "what does this break reach" is a
 * Quality one, though both are drawn here.
 *
 * **Nothing here inflates.** The deliveries, the rebuilds, the runs and the
 * deviations are all records this environment already holds, and none of them
 * is declared. What is declared is the three places Run asks a question no
 * register in the bank answers today: nobody can say which report a failed run
 * cost, nobody sees the movement no rule was written for, and nothing keeps
 * what was decided about a break where the next person to meet it will find
 * it.
 *
 * IT WAS FOUR, AND THE FOURTH WAS *WHETHER WHAT WAS PROMISED ACTUALLY TURNED
 * UP, AND ON WHICH DAY*.
 *
 * Nobody is watching that either, and that has not changed. What changed is
 * who was being counted as about to. The place was declared against the
 * sourcing agreement agent, which had picked it up when *delivery monitoring*
 * was dropped from the catalogue — and the owners had modelled watching
 * arrivals as a capability of its own before deciding not to buy it. A place
 * handed to the nearest survivor is a dropped capability costing the count
 * nothing, which is the one thing the count exists to show. The arrivals table
 * on the screen says in words what this file no longer says in a declaration.
 */
export const touchpoints: Touchpoint[] = [
  {
    capabilityId: 'impact-of-sourcing-change',
    blockId: 'integration',
    triggerId: 'run',
    place: 'run-view:report',
    need: 'Which reports a run that missed the close actually cost, so that the month can be answered from the consumer’s side rather than from the batch log — the question a reporting owner asks and nobody can answer without tracing it by hand.',
  },
  {
    capabilityId: 'dq-monitoring',
    blockId: 'quality',
    triggerId: 'run',
    place: 'run-view:deviation',
    need: 'The movement in a figure that no rule was ever written for. Everything on this screen is a check somebody thought to write; what nobody wrote a check for is invisible here and everywhere else.',
  },
  {
    capabilityId: 'provenance-log',
    blockId: 'quality',
    triggerId: 'run',
    place: 'run-view:decision',
    need: 'What was decided about a break, by whom and on what grounds, kept where the next person meeting the same break in the next month finds it instead of deciding it again from nothing.',
  },
]
