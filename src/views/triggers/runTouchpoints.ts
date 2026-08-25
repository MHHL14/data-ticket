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
 * screen the pixels are on — which is why "did the deliveries arrive" is a
 * Sourcing touchpoint and "what does this break reach" is a Quality one, though
 * both are drawn here.
 *
 * **Nothing here inflates.** The deliveries, the rebuilds, the runs and the
 * deviations are all records this environment already holds, and none of them
 * is declared. What is declared is the four places Run asks a question no
 * register in the bank answers today: nobody is watching whether a delivery
 * turned up, nobody can say which report a failed run cost, nobody sees the
 * movement no rule was written for, and nothing keeps what was decided about a
 * break where the next person to meet it will find it.
 */
export const touchpoints: Touchpoint[] = [
  {
    capabilityId: 'sourcing-agreement-consistency',
    blockId: 'sourcing',
    triggerId: 'run',
    place: 'run-view:arrivals',
    need: 'Whether what was promised actually turned up, and on which day — noticed by the system rather than by whoever happens to open the file, which is what makes a late delivery a warning instead of a post-mortem.',
  },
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
