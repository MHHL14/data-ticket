import type { Runnable } from '../model/actions'
import { chainRun } from '../model/chain'
import { reconcileTwoReports, theBridge } from '../situations/reconcileTwoReports'
import { knownByOne } from './shared'

/**
 * THESE TWO OUGHT TO AGREE — CAN I NAME EVERY DIFFERENCE?
 *
 * The reconciliation agent, on its own, and it is the one run in this door
 * whose relationship to a situation has to be said out loud rather than left
 * for a reader to notice.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * WHY THIS EXISTS BESIDE A SITUATION THAT ASKS THE SAME QUESTION
 * ─────────────────────────────────────────────────────────────────────────
 *
 * *Reconcile two data sets or reports* runs three agents: this one builds the
 * bridge, the lineage agent walks the terms that did not come out clean, and
 * the mapping agent reads the lexicon for them. The two after it stand behind
 * conditions — *runs only for the terms that did not come out clean* — so on a
 * pair that reconciles they never start at all.
 *
 * That makes the difference between the two doors narrow, and it does not make
 * it nothing. A person who wants the bridge is holding a number and an
 * explanation, and they are not asking to have the chains behind the loose ends
 * walked; a person in the situation is asking exactly that, because their two
 * figures have already refused to tie. **This door is a decision taken in
 * advance not to trace.** That is a real thing to want and the other entrance
 * cannot express it: a chain decides for itself whether its later agents run.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * AND THE BLOCK IS WRITTEN ONCE
 * ─────────────────────────────────────────────────────────────────────────
 *
 * The agent below is the same object the situation's chain holds — imported,
 * not copied — and the questions are the situation's own. §8 calls a bridge one
 * of the three places where the export **is** the thing the process exists for,
 * so two expressions of one bridge would be two tables, two residuals and two
 * readings of what a cause is worth, on the artefact that leaves the room.
 * What is declared here is only what genuinely differs: the question in the
 * person's own words, the name of the work, and the fact that nothing follows.
 */
export const bridgeTwoReports: Runnable = {
  id: 'reconciliation-explanation',
  question: 'These two ought to agree. Can I name and quantify every difference?',
  button: 'Build the bridge',
  returns:
    'a bridge for every term the two share — what they differ by, what each cause you expected is worth, and what is left over that nothing names',

  runs: chainRun({
    exportAs: 'reconciliation-bridge',
    knows: knownByOne('reconciliation-explanation'),

    /*
      THE SITUATION'S OWN QUESTIONS, BECAUSE IT IS THE SAME QUESTION.

      Which two, at which reference date, what you expect to be behind it, and
      the band the residual is judged inside. A second copy of those five fields
      would be two forms to keep in step for nothing — the same move
      `setUpAUseCase` makes on the intake's questions, and for the same reason.
    */
    asks: reconcileTwoReports.runs.asks,

    /*
      And what one row of it is about, from the same declaration. It is one line
      either way; two of them is one line that can come to disagree, on the join
      key the whole table is built on.
    */
    about: reconcileTwoReports.runs.about,

    agents: [
      {
        ...theBridge,
        /*
          A CHAIN OF ONE HANDS NOTHING ON, BECAUSE THERE IS NOBODY TO HAND IT
          TO.

          The block composes a parcel of the terms that did not come out clean,
          which is what the lineage agent picks up in the situation. Here there
          is no lineage agent, and a handover drawn with nobody receiving it
          would be this run claiming a step it does not take — the same refusal
          `situations.test.ts` makes of a chain that hands on a parcel nobody
          reads. Everything else about the block is untouched, including its
          rows and every figure in them.
        */
        answers: (given) => {
          const { hands: _handedNowhere, ...answered } = theBridge.answers(given)
          return answered
        },
      },
    ],
  }),
}
