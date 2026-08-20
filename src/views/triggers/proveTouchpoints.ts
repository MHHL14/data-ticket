import type { Touchpoint } from '../../model/types'

/**
 * WHAT PROVE CANNOT ANSWER ON ITS OWN.
 *
 * Beside the screen rather than inside it, for the reason
 * `exploreTouchpoints.ts` sets out: every screen reads its figures through the
 * session layer, the session layer reads this count, and a declaration living
 * in the view module puts the environment in an import cycle.
 *
 * **This is the densest list in the environment, and that is the finding rather
 * than a failure.** Prove asks the four questions an estate is finally judged
 * on, and three of the four cannot be answered today at all: the chain is
 * walkable only by somebody who can read a lineage graph, the pack is assembled
 * by hand or not at all, and reproducing a close needs a snapshot of it that
 * nobody has ever taken. The fourth — coverage — is the cheapest real win in the
 * whole catalogue, and the contrast between them is the argument.
 *
 * Each entry names the block whose *question* is asked rather than the screen
 * the pixels are on.
 */
export const touchpoints: Touchpoint[] = [
  {
    capabilityId: 'lineage-qa',
    blockId: 'quality',
    triggerId: 'prove',
    place: 'prove-view:origin',
    need: 'Where a figure came from, answered in ordinary language rather than as a graph — so the question stops needing somebody who can read one, which today is the constraint rather than the data.',
  },
  {
    capabilityId: 'regulatory-lineage',
    blockId: 'requirements',
    triggerId: 'prove',
    place: 'prove-view:origin-article',
    need: 'The other half of the chain, and the half nothing in this estate holds: from the figure back to the article of regulation that requires it, so that a supervisor’s question about a clause can be answered with a path rather than a person’s memory.',
  },
  {
    capabilityId: 'control-evidence-assembly',
    blockId: 'quality',
    triggerId: 'prove',
    place: 'prove-view:pack',
    need: 'Putting the evidence behind a control sign-off together — what ran, on what data, with what result, over what chain — instead of somebody rebuilding it by hand each quarter, which is why most closes in this record have nothing behind them at all.',
  },
  {
    capabilityId: 'control-evidence-store',
    blockId: 'quality',
    triggerId: 'prove',
    place: 'prove-view:pack-store',
    need: 'Somewhere for an assembled pack to live once it exists. Assembling it a second time from scratch because nobody could find the first one is the cost that never appears in anybody’s estimate.',
  },
  {
    capabilityId: 'coverage-analysis',
    blockId: 'quality',
    triggerId: 'prove',
    place: 'prove-view:coverage',
    need: 'Which critical elements have no control standing over them and where controls stack up on the same element — set arithmetic over registers the bank already has, and the cheapest real win in the catalogue.',
  },
  {
    capabilityId: 'snapshot-store',
    blockId: 'quality',
    triggerId: 'prove',
    place: 'prove-view:reproduce',
    need: 'A frozen copy of each close, so that a figure reported two years ago can be recomputed exactly as it stood then. Without it the environment can name every reason a figure would come out differently and cannot produce the figure — which is precisely the gap model validation keeps finding.',
  },
  {
    capabilityId: 'provenance-log',
    blockId: 'quality',
    triggerId: 'prove',
    place: 'prove-view:reproduce-trail',
    need: 'What was decided about each of those differences, and by whom, kept where the next person asked to explain the same period finds it instead of reconstructing the argument from nothing.',
  },
]
