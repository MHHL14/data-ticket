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
 * nobody has ever taken. The fourth — what nothing is watching — is set
 * arithmetic over registers the bank already keeps, and the contrast between
 * that and the other three is the argument.
 *
 * Two of these places name the Smart Control Framework, and they are not a
 * repetition. One asks for the pack behind a sign-off and the other asks what
 * that pack is silent about; the owners put both halves in one capability
 * precisely because a programme reading them as two funds the first.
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
    capabilityId: 'structured-policy-index',
    blockId: 'requirements',
    triggerId: 'prove',
    place: 'prove-view:origin-article',
    need: 'The other half of the chain, and the half nothing in this estate holds: the clause of regulation a figure is required by, quoted with a reference somebody can look up. While the policy library is a shelf of documents, the far end of that chain is a person’s memory of which article it was.',
  },
  {
    capabilityId: 'smart-control-framework',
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
    capabilityId: 'smart-control-framework',
    blockId: 'quality',
    triggerId: 'prove',
    place: 'prove-view:coverage',
    need: 'Which critical elements have no control standing over them and where controls stack up on the same element — set arithmetic over registers the bank already has, and the half of this capability that costs least and finds most.',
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
