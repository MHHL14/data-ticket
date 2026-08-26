import type { AgentAnswer, ResultNote, ResultRow, Runnable } from '../model/actions'
import { chainRun } from '../model/chain'
import { attributes } from '../model/attributes'
import { periodLabel, recordDateLabel } from '../model/periods'
import { measuredOnAnAccountingFramework, terms, termById } from '../model/terms'
import { useCaseById } from '../model/useCases'
import { LAST_PERIOD, listOf, many, termOptions } from '../actions/shared'
import { bankProfileField } from '../model/bankProfile'
import { labelOf } from '../model/fields'
import { chosen } from '../situations/shared'
import { knownByOne } from './shared'

/**
 * WHAT DOES THE BANK SAY THESE MEAN, AND IS ANYBODY READING ONE OF THEM
 * DIFFERENTLY?
 *
 * The question somebody asks before writing a fourth definition of default
 * status, and the one that takes six weeks to get an answer to today — not
 * because it is hard, but because there is nobody whose job it is and nowhere
 * that holds all of it at once.
 *
 * **Both halves of this agent are in it, and the second is the one nothing else
 * asks.** It settles what a term means in the bank's own vocabulary — the
 * wording in force at a close, whether anybody has agreed it, and the elements
 * of the model that carry it — and it names the terms two consumers have been
 * reading differently, with the month they parted company. The Explore action
 * beside it asks the first half about a *wording* somebody typed; the Prove
 * action asks it about *one term through time*. Neither asks the estate which
 * of the terms you are about to build on are already being read two ways.
 *
 * **It cannot rule between two readings, and it does not offer to.** Where it
 * finds a term two reports read differently it names both readings and the
 * month they parted; which one holds — or that both are legitimate and must
 * therefore be named apart — is the two consumers' decision and the definition
 * owner's. The only thing it proposes is approval of a wording that has been
 * sitting on somebody's desk, which is a proposal about a queue rather than
 * about a meaning.
 *
 * **And it reads the framework this bank registered.** Where a term is measured
 * on an accounting basis, what it means depends on which one — and the answer
 * is one of the eight facts no supervisory package contains, so it is drawn
 * above the question already answered and read from there rather than assumed.
 */
export const settleWhatItMeans: Runnable = {
  id: 'frim-bldm-proposal',
  question: 'What does the bank say these mean, and is anybody reading one of them differently?',
  button: 'Settle what these mean',
  returns:
    'the wording in force for each term at that close, the elements of the model that carry it, and — where two consumers read one differently — both readings with the month they parted company',

  runs: chainRun({
    exportAs: 'what-these-mean',
    knows: knownByOne('frim-bldm-proposal'),

    asks: [
      {
        id: 'which-terms',
        asks: 'Which terms, and at which close',
        why: 'One row per term. A wording is versioned and an approval is dated, so what the bank was bound by is a fact the record can produce at a month rather than a recollection.',
        fields: [
          {
            id: 'terms',
            label: 'The terms',
            kind: 'multi',
            required: true,
            options: termOptions,
            help: 'The ones nobody has ever approved are in the list and grouped as exactly that, because a term the bank is not bound by is the answer people most often miss.',
          },
          {
            id: 'at',
            label: 'As at',
            kind: 'period',
            initial: LAST_PERIOD,
            help: 'A term approved in September was pending in March. Read at the earlier close, the answer says the bank was bound by nothing — which is a finding rather than an absence.',
          },
        ],
      },
    ],

    about: { column: 'Term', name: (id) => termById(id).name },

    /*
      WHAT MAKES A ROW NEED NOBODY.

      A wording in force, and every consumer that asks for the term reading it
      the same way. The two things that take a row out of the sweep are the two
      this agent is for: a reading somebody departs from, which is a conflict
      and carries one, and a wording nobody has agreed, which is what the
      proposal on the row is about.
    */
    bulk: 'have a wording in force at that close that every consumer asking for them reads the same way',

    agents: [
      {
        capabilityId: 'frim-bldm-proposal',
        reads: 'the lexicon and its versions, the elements of the model that carry each term, and the readings each consumer applies',
        doing: 'reading what the bank is bound by, and who departs from it',
        /*
          THREE COLUMNS, AND THE MIDDLE ONE IS THE BLDM HALF.

          What the bank is bound by, what in the model carries it, and who is
          reading it. The wording itself is not a cell — it is a definition, and
          a cell holding a definition is a card wearing a table's markup — so it
          is on the row's own line, where a row opens.
        */
        columns: ['The wording', 'Elements carrying it', 'Consumers reading it'],
        title: 'What the bank is bound by, and who departs from it',
        lead: 'The reading in force at that close, with the elements of the model that carry it. Where two consumers read one term differently, both readings stand with the month they parted company — which one holds is theirs and the definition owner’s to settle.',
        emptyBecause: 'No term was named, so there is no wording to read.',

        answers: ({ answers, estate, known, period }): AgentAnswer => {
          const wanted = many(answers, 'terms').filter((id) => terms.some((term) => term.id === id))
          const framework = chosen(known, 'accounting-framework')

          const read = wanted.map((termId) => {
            const term = termById(termId)
            return {
              term,
              wording: estate.definitionAt(term, period),
              bound: estate.approvedAsAt(term, period),
              conflict: estate.conflictForTerm(termId, period),
              carriedBy: attributes.filter((attribute) => !attribute.orphan && attribute.termId === termId),
            }
          })

          const rows: ResultRow[] = read.map((entry) => {
            const notes: ResultNote[] = []
            /*
              WHO ASKS FOR THIS TERM, COUNTED OVER THE ELEMENTS THAT CARRY IT.

              It was read off the conflict, which is only there when somebody
              departs — so a term nobody disputes came back saying *nobody asks
              for it*, over a term nine consumers ask for. The conflict knows
              its readers because it had to find them; a term with no conflict
              has readers just the same, and they are counted the way every
              other screen in this environment counts them.
            */
            const readers = new Set(
              entry.carriedBy.flatMap((attribute) => estate.useCasesForAttribute(attribute.id, period)),
            )

            /*
              WHAT IT RESTS ON, ON THE ROW — AND THE WORDING ITSELF ONE CLICK
              AWAY.

              A note's own line is drawn beside the row's name while the row is
              shut, so it has to be worth a line to somebody scanning. The
              definition was that line to begin with and it is four lines long,
              which turned a table of forty terms into a page: what a scanner
              wants is what this reading rests on, and what a reader who has
              stopped at a row wants is the wording. Both are here, in the order
              those two people need them.
            */
            notes.push({
              tone: 'plain',
              says: `Resting on ${entry.term.basis}.`,
              detail: `${
                entry.wording === null
                  ? `Nothing was in force for ${entry.term.name.toLowerCase()} as at ${periodLabel(period)}.`
                  : `As at ${periodLabel(period)}, ${entry.term.name.toLowerCase()} meant: ${entry.wording}`
              } Requested ${recordDateLabel(entry.term.requestedAt)}, approved ${
                entry.term.approvedAt === null ? 'never' : recordDateLabel(entry.term.approvedAt)
              }, and carried in ${entry.term.versions.length} ${entry.term.versions.length === 1 ? 'version' : 'versions'} across this record.`,
            })

            /*
              THE CONFLICT, WHOLE, AND WITHOUT A RECOMMENDATION UNDER IT.

              Both readings and the month each one started, because which of
              them holds is the two consumers' decision and the definition
              owner's — and because *both are legitimate and must be named
              apart* is one of the answers, which a screen offering a winner
              would have talked somebody out of.
            */
            if (entry.conflict !== null) {
              notes.push({
                tone: 'conflict',
                /*
                  Counted through the same set the cell beside it counts. The
                  conflict carries its own list of readers, and reading the note
                  off that one and the cell off this one is two expressions of
                  *who asks for this term* two inches apart — which is the one
                  disagreement this environment cannot afford on its own screen.
                */
                says: `${entry.conflict.deviations.length} of the ${readers.size} consumers asking for ${entry.term.name.toLowerCase()} read it their own way, and have since ${periodLabel(entry.conflict.since)}.`,
                detail:
                  'Which reading holds is the two consumers’ decision and the definition owner’s. It may also be that both are legitimate and have to be named apart — a term read two ways under one name is what stops two reports reconciling, and renaming one of them is a valid ending.',
                list: entry.conflict.deviations.map((deviation) => ({
                  what: useCaseById(deviation.useCaseId).name,
                  says: deviation.deviation,
                  flag: `since ${periodLabel(deviation.since)}`,
                })),
              })
            }

            /*
              AND THE FRAMEWORK, WHERE THE MEANING GENUINELY TURNS ON IT.

              Half the lexicon is measured on an accounting basis, and what those
              terms mean depends on which one this bank reports under. It is
              registered rather than assumed, and the row says which answer it
              was read against — so somebody who changes it in the block above
              can see the reading move.
            */
            if (measuredOnAnAccountingFramework(entry.term) && framework !== '') {
              notes.push({
                tone: 'plain',
                says: `Measured on the accounting framework you registered.`,
                detail: `Read against ${labelOf(bankProfileField('accounting-framework'), framework)}. The same wording measured on another basis selects a different population, which is why this is one of the facts no supervisory package can contain.`,
              })
            }

            if (entry.carriedBy.length === 0) {
              notes.push({
                tone: 'warn',
                says: 'No element of the model carries this term.',
                detail:
                  'The bank has agreed what the word means and nothing in the store is named by it, so there is nothing for a check to run over and nothing for a chain to lead back to.',
              })
            }

            return {
              id: `term:${entry.term.id}`,
              about: entry.term.id,
              says:
                entry.wording === null
                  ? `${entry.term.name} — the bank was bound by no wording for it as at ${periodLabel(period)}.`
                  : `${entry.term.name} — ${entry.bound ? 'in force' : 'still on somebody’s desk'} as at ${periodLabel(period)}, resting on ${entry.term.basis}.`,
              cells: [
                entry.wording === null ? 'nothing in force' : entry.bound ? 'In force' : 'Not agreed',
                entry.carriedBy.length === 0
                  ? 'nothing carries it'
                  : entry.carriedBy.map((attribute) => attribute.name).join(' · '),
                readers.size === 0 ? 'nobody asks for it' : `${readers.size}`,
              ],
              /*
                AND A TERM THE BANK WAS BOUND BY NOTHING FOR IS NOT A CLEAN ROW.

                Anything reported under that name at that close was reported
                under a meaning nobody was bound by, which is a finding rather
                than an absence of one — and *no citation* is what this table
                calls a row resting on nobody's words. Left to derive, a term
                with no wording and nothing on offer to approve came back
                reading *Ready*.
              */
              standing:
                entry.conflict !== null ? 'conflict'
                : entry.wording === null ? 'uncited'
                : undefined,
              /*
                THE ONE ROAD A TERM APPROVAL COMES DOWN, AND NO SECOND TEST OF
                WHETHER IT IS ON OFFER.

                This read `bound ? null : proposalById(…)`, which is the same
                question asked twice: `proposalById` already answers null for a
                term approved as at the period, through the same `approvedAsAt`
                and the same overlay this row reads two lines above. Two
                expressions of one condition is how the day comes when one of
                them moves — an approval taken in this session, say — and the
                other goes on saying otherwise.
              */
              proposal: estate.proposalById(`term-approval:${entry.term.id}`, period),
              notes,
            }
          })

          /*
            THREE COUNTS THAT OVERLAP, SO NONE OF THEM IS THE OTHERS SUBTRACTED
            AWAY.

            A term can be read two ways *and* still be sitting on somebody's
            desk — the readings depart from a wording nobody has agreed, which
            is the worst of the three states and not a fourth one. Counted as
            `read.length - disputed - unbound` the clean figure double-subtracts
            it, and on a set where every term is both it goes negative. Each of
            the three is therefore counted for itself, and the clean one is the
            positive statement rather than the leftovers.
          */
          const disputed = read.filter((entry) => entry.conflict !== null).length
          const unbound = read.filter((entry) => !entry.bound).length
          const clean = read.filter((entry) => entry.conflict === null && entry.bound).length

          return {
            found:
              read.length === 0
                ? 'no term was named, so there is no wording to read'
                : listOf([
                    clean === 0 ? null : `${clean === read.length ? `all ${read.length}` : `${clean} of ${read.length}`} undisputed`,
                    disputed === 0 ? null : `${disputed} read more than one way`,
                    unbound === 0 ? null : `${unbound} the bank is not bound by`,
                  ]),
            headline:
              read.length === 0
                ? undefined
                : `As at ${periodLabel(period)}, ${listOf([
                    clean === 0 ? null : `${clean === read.length ? `all ${read.length}` : `${clean} of ${read.length}`} ${clean === 1 ? 'has' : 'have'} a wording in force that every consumer asking for ${clean === 1 ? 'it' : 'them'} reads the same way`,
                    disputed === 0 ? null : `${disputed} ${disputed === 1 ? 'is' : 'are'} read more than one way`,
                    unbound === 0 ? null : `${unbound} ${unbound === 1 ? 'has' : 'have'} no wording the bank is bound by`,
                  ])}.`,
            /* Drawn whether or not a row reached it: on this block, none is an answer worth seeing. */
            tabs: ['conflict', 'uncited'],
            rows,
          }
        },
      },
    ],
  }),
}
