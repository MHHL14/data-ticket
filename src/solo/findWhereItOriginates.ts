import type { AgentAnswer, ResultNote, ResultRow, Runnable } from '../model/actions'
import { chainRun } from '../model/chain'
import { attributeById, findAttribute } from '../model/attributes'
import { periodLabel, recordDateLabel } from '../model/periods'
import { attributeOptions, LAST_PERIOD, listOf, many } from '../actions/shared'

/**
 * WHERE DOES THIS GENUINELY COME FROM?
 *
 * Not where it also happens to sit. Half an estate reads a datum out of a store
 * that is the record of nothing, and reading it there does not make it the
 * origin — treating a copy as a source is how a chain comes to end in the wrong
 * place, which is a finding nobody makes until somebody outside asks.
 *
 * **The agent may not lean on the supervisor, and this run says so by not
 * saying it.** *Authoritative* occurs once in BCBS 239 — as something to strive
 * towards, per risk type — and not in its glossary, and not at all in the ECB's
 * guide. What is genuinely required is named owners, one definition used
 * consistently, and lineage at attribute level. So nothing here argues that a
 * golden source is owed to anybody; it argues that two registers both claiming
 * to be the record for one datum is two chains leading back to two different
 * origins for one figure, which is a fact about this estate.
 *
 * **And it may not score one candidate against another.** There is no published
 * model for choosing between them: the frameworks prescribe what must be
 * recorded and who decides, never an algorithm that ranks. A contest is put on
 * the table whole — both claims, the month each was registered — and the
 * sourcing owner chooses. What the agent proposes is a registration where
 * nothing is registered at all, which is rung three of the ladder with the
 * person still deciding.
 *
 * **A list rather than one datum**, which is what makes it different from the
 * Change action that runs this agent beside the agreement agent. That one is
 * about a single datum and ends in an amendment to a particular contract; this
 * is the reading somebody takes before any of that, over everything they are
 * about to build on.
 */
export const findWhereItOriginates: Runnable = {
  id: 'golden-source',
  question: 'Where does this genuinely come from?',
  button: 'Find where it originates',
  returns:
    'the register of record for each datum with what it claims and from when, the contest where two registers both claim one — and the stores that merely hold a copy',

  runs: chainRun({
    exportAs: 'where-it-originates',

    asks: [
      {
        id: 'which-data',
        asks: 'Which data, and at which close',
        why: 'One row per datum. A registration is dated, so what was the record for something in 2024 is not necessarily what is now — and an answer read at the wrong close names a register that had already been withdrawn.',
        fields: [
          {
            id: 'attributes',
            label: 'The data',
            kind: 'multi',
            required: true,
            options: attributeOptions,
          },
          {
            id: 'at',
            label: 'As at',
            kind: 'period',
            initial: LAST_PERIOD,
            help: 'Registrations are in force from a date and can be withdrawn. Read at a month before a withdrawal, the answer names the register that held then, correctly.',
          },
        ],
      },
    ],

    about: { column: 'Datum', name: (id) => attributeById(id).name },

    /*
      AND NO SENTENCE ABOUT THE ROWS THAT NEED NOBODY, BECAUSE THERE ARE NONE.

      One stood here — *have one register claiming them and nothing
      contradicting it* — and it was a caption over nothing. The only thing this
      agent proposes is a registration for a datum whose claim is contested, and
      a contested row carries the contest as a conflict, which takes it out of
      the sweep before the count is ever taken. Run over the whole estate, not
      one of two hundred rows qualifies. A criterion true of nothing is worse
      than no criterion: it reads as a claim about work somebody could take in
      one click, over a table where there is none. `solo.test.ts` runs every
      declared criterion over a question generous enough to reach it, so the day
      this agent proposes something uncontested the absence fails rather than
      the sentence lying.
    */

    agents: [
      {
        capabilityId: 'golden-source',
        reads: 'the source registrations in force at that close, the lineage graph and the standard feed definitions',
        doing: 'working out where each of these genuinely originates',
        /*
          WHERE IT COMES FROM, AND WHERE IT MERELY SITS.

          Two columns because they are two different claims about one datum and
          conflating them is the mistake this agent exists to prevent. What each
          register *claims* is on the row's own line rather than in a third
          column: it is a sentence, and a cell holding a sentence is a card
          wearing a table's markup.
        */
        columns: ['The register of record', 'Also held in'],
        title: 'Where each of these originates',
        lead: 'The register of record with what it claims and from when — or, where two registers both claim it, the contest rather than a choice between them. Anything the record has not been told about arrives as not authoritative and stays there until somebody assesses it.',
        emptyBecause: 'No datum was named, so there is no registration to read.',

        answers: ({ answers, estate, period }): AgentAnswer => {
          /*
            Read once per datum, and the counts below read off the same list.
            Asking the registrations three times for one answer is three chances
            for the sentence over the table to stop agreeing with the rows in it.
          */
          const read = many(answers, 'attributes')
            .filter((id) => findAttribute(id) !== null)
            .map((attributeId) => ({ attributeId, golden: estate.goldenSourceAsAt(attributeId, period) }))

          const rows: ResultRow[] = read.map(({ attributeId, golden }) => {
            const attribute = attributeById(attributeId)
            const notes: ResultNote[] = []

            if (golden.status === 'contested') {
              notes.push({
                tone: 'conflict',
                /*
                  Counted rather than written. It said *two registers*, which is
                  what a contest is in this record today and is not what a
                  contest is: `goldenSourceAsAt` calls anything with more than
                  one authoritative claim contested, and the cell beside this
                  note has always counted them.
                */
                says: `${golden.candidates.length} registers all claim to be the record for ${attribute.name.toLowerCase()}.`,
                detail:
                  'Which one this report reads is a decision for a person, not something the environment can settle. What it can do is put the contradiction on the table inside a minute instead of inside a fortnight of asking around — and say that until somebody settles it, two chains lead back to two different origins for one figure.',
                list: golden.candidates.map((candidate) => ({
                  what: candidate.source.name,
                  says: `${candidate.claim} Registered as the record for it since ${recordDateLabel(candidate.from)}.`,
                })),
              })
            } else if (golden.candidates[0] !== undefined) {
              /*
                The register on the row's own line and its claim one click away.
                A note's line is drawn beside the row while the row is shut, and
                what a register *claims* is a sentence — printed there it turned
                a table of forty data into a page, which is the shape this table
                exists to get away from.
              */
              notes.push({
                tone: 'plain',
                says: `Registered as the record for it since ${recordDateLabel(golden.candidates[0].from)}.`,
                detail: golden.candidates[0].claim,
              })
            }

            /*
              WHERE IT IS ALSO HELD, WHICH IS NOT THE SAME QUESTION AND MUST NOT
              BE ANSWERED AS IF IT WERE.

              A store that holds a copy is the record of nothing. It is on the
              row because a reader who cannot see it will find it themselves and
              take it for an answer; it is a note rather than a claim because
              putting it in the first column would be this agent doing the exact
              thing it says it will not do.
            */
            if (golden.alsoHeldIn.length > 0) {
              notes.push({
                tone: 'warn',
                says: `${golden.alsoHeldIn.length} ${golden.alsoHeldIn.length === 1 ? 'store holds' : 'stores hold'} it and ${golden.alsoHeldIn.length === 1 ? 'is' : 'are'} the record of nothing.`,
                detail:
                  'Half an estate reads a datum from a store like this. Reading it there does not make it the origin, and treating a copy as a source is how a chain comes to end in the wrong place.',
                list: golden.alsoHeldIn.map((held) => ({ what: held.source.name, says: held.claim })),
              })
            }

            return {
              id: `origin:${attributeId}`,
              about: attributeId,
              says:
                golden.status === 'contested'
                  ? `${attribute.name} — ${listOf(golden.candidates.map((candidate) => candidate.source.name))} all claim to be the record for it as at ${periodLabel(period)}.`
                  : golden.source === null
                    ? `${attribute.name} — no register is registered as the record for it as at ${periodLabel(period)}, so every chain behind it ends somewhere nobody assessed.`
                    : `${attribute.name} — ${golden.source.name} is the record for it as at ${periodLabel(period)}.`,
              cells: [
                golden.status === 'contested'
                  ? `${golden.candidates.length} claim it`
                  : (golden.source?.name ?? 'none registered'),
                golden.alsoHeldIn.length === 0
                  ? 'nowhere else'
                  : `${golden.alsoHeldIn.length} ${golden.alsoHeldIn.length === 1 ? 'store' : 'stores'}`,
              ],
              standing: golden.status === 'contested' ? 'conflict' : golden.status === 'none' ? 'sourcing' : undefined,
              proposal: estate.goldenSourceProposal(attributeId, period),
              notes,
            }
          })

          const contested = read.filter((entry) => entry.golden.status === 'contested').length
          const unregistered = read.filter((entry) => entry.golden.status === 'none').length
          const settled = read.length - contested - unregistered

          /*
            EVERY CLAUSE OF THIS COUNTS SOMETHING, OR IT IS NOT WRITTEN.

            All three of these reach nought — a set where nothing is contested,
            a set where nothing is registered, a set where none of them is
            settled — and each one printed at nought spends a reader's attention
            on a count of nothing. *0 of 2 have exactly one register* is also
            the harder half of the same fault: a figure said in the negative,
            where the positive statement (*both of these are contested*) is the
            answer somebody actually wanted.
          */
          const clauses = listOf([
            settled === 0 ? null : `${settled === read.length ? `all ${read.length}` : `${settled} of ${read.length}`} ${settled === 1 ? 'has' : 'have'} exactly one register claiming ${settled === 1 ? 'it' : 'them'}`,
            contested === 0 ? null : `${contested} ${contested === 1 ? 'is' : 'are'} claimed by more than one`,
            unregistered === 0 ? null : `${unregistered} ${unregistered === 1 ? 'is' : 'are'} registered to nobody at all`,
          ])

          return {
            found:
              read.length === 0
                ? 'no datum was named, so there is no registration to read'
                : clauses,
            headline: read.length === 0 ? undefined : `As at ${periodLabel(period)}, ${clauses}.`,
            /* Drawn whether or not a row reached it: on this block, none is an answer worth seeing. */
            tabs: ['conflict', 'sourcing'],
            rows,
          }
        },
      },
    ],
  }),
}
