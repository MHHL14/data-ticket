import type { AgentAnswer, ResultNote, ResultRow, RowStanding, Runnable } from '../model/actions'
import { chainRun } from '../model/chain'
import { unrecognisedImportLines } from '../derive/intake'
import { PILE_LABELS, PILE_MEANS } from '../model/demand'
import { lineOfUnrecognisedId, unrecognisedLineId } from '../model/inputModes'
import { attributeById } from '../model/attributes'
import { deriveDataRequirements } from '../actions/deriveDataRequirements'
import { knownByOne } from './shared'

/**
 * I HAVE BEEN ASKED FOR SOMETHING. CAN I GET IT WRITTEN DOWN PROPERLY?
 *
 * The intake agent on its own, and it is the plainest answer in this door to
 * the question the door exists for. A request arrives by mail or in a meeting,
 * in whatever form it first took, and what somebody needs before anything else
 * can happen is the same request stated properly: one row per datum, each one
 * set against the article or the policy it has to rest on, quoted rather than
 * paraphrased.
 *
 * **It does not answer questions about a request. It helps somebody write a
 * request worth answering.** What comes back is not *can we get this* — that is
 * the availability agent, one row further down this list — and it is not *what
 * does this mean in our terms*, which is the mapping agent's. It is the
 * requirement itself, with what it rests on.
 *
 * **The three ways of stating a demand are not equal, and the form says so
 * before anybody fills it in.** A regulation selected from the library gives
 * every requirement a citation; a list you bring gives none and reports what it
 * did not recognise; a description in your own words produces candidates that
 * can be cited to nothing at all. That is not a preference between three
 * inputs, it is a difference in what the answer can afterwards be defended
 * with, and the rows say which of the three each of them came out of.
 *
 * **It cannot read regulation you hand it as a document.** No language model is
 * involved anywhere in this environment: you select from a structured library,
 * and whatever falls outside it is marked as such and carries no citation. Nor
 * can it decide your interpretation — where the text leaves room, the question
 * and the options weighed are put in front of you and it stops there.
 *
 * **The questions are the Change action's own, unchanged.** That action asks
 * the same five things and raises the same demand, and so does *Set up a new
 * use case*; a third copy of the form would be three things to keep in step for
 * nothing. What differs here is what happens next, which is nothing: no mapping
 * agent, no quality generator, no availability answer. The request, written.
 */
export const writeTheRequest: Runnable = {
  id: 'intake-agent',
  question: 'Somebody has asked for something. Can I get it written down properly?',
  button: 'Write the request',
  returns:
    'one row per datum the demand asks for, each with the clause it came out of and whether the lexicon already names it — and the lines of any list you brought that name nothing here',

  runs: chainRun({
    exportAs: 'the-request',
    knows: knownByOne('intake-agent'),

    /*
      THE SAME FIVE QUESTIONS THE CHANGE ACTION ASKS, AND THE SAME DEMAND
      RAISED.

      The report, the demand in the person's own words, the basis down to the
      clause, the report whose definitions can be inherited, the scope, and the
      list they already have. `setUpAUseCase` borrows exactly these for exactly
      this reason: one form, and no second copy to fall out of step with it.
    */
    asks: deriveDataRequirements.asks,
    commit: deriveDataRequirements.commit,

    /*
      Every row of this table is about a datum, except the ones that are about a
      line of somebody's list that names no datum at all. That is exactly what
      those rows report, so they name themselves.
    */
    about: { column: 'Datum', name: (id) => lineOfUnrecognisedId(id) ?? attributeById(id).name },

    /*
      WHAT MAKES A ROW NEED NOBODY, WITH ONE AGENT IN THE CHAIN.

      Both clauses are this agent's own and neither is anybody else's to
      contradict here: a row that can be cited down to a clause, naming a term
      the lexicon already holds, is a requirement somebody can take as it
      stands. A row resting on your own words carries the *no citation* standing
      and a row whose term has still to be agreed carries a warning, and both
      come out of the sweep before the count is taken.
    */
    bulk: 'can be cited down to a clause and name a term the lexicon already holds',

    agents: [
      {
        capabilityId: 'intake-agent',
        reads: 'what you wrote, the articles you selected, and the policy library down to the clause',
        doing: 'reading what you supplied against the names the estate holds',
        /*
          WHAT IT RESTS ON, AND WHICH PILE IT LANDED IN.

          The chain that runs this agent beside three others carries the first
          of these and drops the second, on the argument that the pile is a fact
          about the intake's own working rather than one of the five dimensions
          the judgement is made on. Here the intake's own working is the whole
          of the answer — nothing follows it — and *is there already a term for
          this* is the question a requester most wants answered before they take
          the request anywhere.
        */
        columns: ['What it rests on', 'Which pile'],
        title: 'The data requirements themselves',
        lead: 'One row per datum this demand asks for, with the clause it came out of. Take it, take it on different terms, or turn it down — and where the text left room, the question weighed is on the row rather than settled for you.',
        emptyBecause:
          'The articles you selected settle no term this estate holds, and your description names nothing it can match. That is an answer rather than a failure: what you are asking for may genuinely not exist here.',

        answers: ({ estate, period, subject }): AgentAnswer => {
          const derived = subject === null ? [] : estate.derivedRequirements(subject, period)
          const demand = subject === null ? null : estate.demandById(subject)
          const citableOf = (row: { citations: readonly { citable: boolean }[] }): boolean =>
            row.citations.some((citation) => citation.citable)
          const citable = derived.filter(citableOf).length

          const rows: ResultRow[] = derived.map((row) => {
            const notes: ResultNote[] = []

            /*
              A REQUIREMENT WHOSE TERM NOBODY HAS AGREED YET.

              It reads perfectly well and it is not something to take in bulk: a
              row in either of the other two piles is asking for something the
              lexicon does not name, so what is being accepted is a request for
              a definition as much as for a datum. Said on the row, and it takes
              the row out of what one click settles.
            */
            if (row.pile !== 'term-exists') {
              notes.push({
                tone: 'warn',
                says: `${PILE_LABELS[row.pile]} — ${PILE_MEANS[row.pile]}`,
                detail:
                  'Taking it commits somebody to agreeing what the word means before anything can be built on it, which is a different piece of work on a different desk from delivering a datum that is already named.',
              })
            }

            /*
              AND THE QUESTION THE TEXT LEFT OPEN, WHERE IT LEFT ONE.

              The agent may not decide an interpretation. Two banks reading one
              instruction arrive at different answers, and what a supervisor
              expects of yours is that it is recorded, dated and signed — not
              that it was derived. So the question and what was weighed go in
              front of the person, and the agent stops there.
            */
            if (row.openQuestion !== null) {
              notes.push({
                tone: 'plain',
                says: 'The text leaves room here, and this is the question it leaves.',
                detail: row.openQuestion,
              })
            }

            return {
              id: row.id,
              about: row.attributeId,
              /*
                A row with no clause behind it stands at *no citation*, which is
                §4's mode C keeping its own promise: a description produces
                candidates without a citation **and says so**.
              */
              standing: citableOf(row) ? undefined : ('uncited' as RowStanding),
              says: `${row.attributeName} — ${row.because}`,
              cells: [
                citableOf(row)
                  ? row.citations.map((citation) => citation.label).join(' · ')
                  : `No clause · ${row.citations.map((citation) => citation.label).join(' · ') || 'your own words'}`,
                PILE_LABELS[row.pile],
              ],
              proposal: estate.requirementProposalById(row.id, period),
              notes,
            }
          })

          /**
           * THE LINES OF THEIR LIST THAT NAME NOTHING HERE — MODE B'S OTHER
           * HALF.
           *
           * §4 says this mode **reports what it does not recognise rather than
           * dropping it**, and a count in a sentence is not a report. Each line
           * is a row about itself rather than about a datum, which is the
           * finding, so it joins the table under an identity of its own.
           */
          const unrecognised: ResultRow[] =
            demand === null
              ? []
              : unrecognisedImportLines(demand).map((line, at) => ({
                  id: unrecognisedLineId(at, line),
                  about: unrecognisedLineId(at, line),
                  standing: 'uncited' as RowStanding,
                  says: `“${line}” is on the list you brought and names nothing this estate holds — no term in the lexicon and no attribute in the model. It is not that the datum is missing; it is that nobody can tell whether it is.`,
                  cells: [`No clause · A row in ${demand.imported?.fileName ?? 'the list you brought'}`, '—'],
                  proposal: null,
                  notes: [],
                }))

          const uncited = derived.length - citable

          return {
            found:
              derived.length === 0
                ? 'nothing this estate holds answers to what you supplied'
                : `${derived.length} data ${derived.length === 1 ? 'requirement' : 'requirements'}, ${
                    uncited === 0 ? 'every one of them citable' : `${citable} of them citable`
                  } down to an article`,
            headline:
              derived.length === 0 && unrecognised.length === 0
                ? undefined
                : derived.length === 0
                  ? `Nothing this estate holds answers to what you supplied, and ${unrecognised.length} ${
                      unrecognised.length === 1 ? 'line' : 'lines'
                    } of the list you brought ${unrecognised.length === 1 ? 'names' : 'name'} nothing here either.`
                  : `${derived.length} ${derived.length === 1 ? 'requirement' : 'requirements'} out of what you supplied. ${
                      uncited === 0
                        ? 'Every one of them can be cited to a clause.'
                        : citable === 0
                          ? `Not one of them can be cited to a clause: ${uncited === 1 ? 'it rests' : 'they rest'} on your own words and ${uncited === 1 ? 'says' : 'say'} so.`
                          : `${citable} can be cited to a clause; the other ${uncited} ${uncited === 1 ? 'rests' : 'rest'} on your own words and ${uncited === 1 ? 'says' : 'say'} so.`
                    }${
                      unrecognised.length === 0
                        ? ''
                        : ` And ${unrecognised.length} ${unrecognised.length === 1 ? 'line' : 'lines'} of the list you brought ${
                            unrecognised.length === 1 ? 'names' : 'name'
                          } nothing here.`
                    }`,
            /* Drawn whether or not a row reached it: on this block, none is an answer worth seeing. */
            tabs: ['uncited'],
            rows: [...rows, ...unrecognised],
          }
        },
      },
    ],

    seeAlso: [
      {
        label: 'Take it through the whole chain',
        detail:
          'Where the request is written and the next questions are the ones it raises: what each requirement means in the bank’s own terms, what would have to hold for the figure to be trusted, and whether the data can be got at all.',
        go: { destination: 'situations', selected: 'set-up-a-use-case' },
      },
    ],
  }),
}
