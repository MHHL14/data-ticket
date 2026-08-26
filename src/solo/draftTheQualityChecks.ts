import type { AgentAnswer, ResultNote, ResultRow, Runnable } from '../model/actions'
import { chainRun } from '../model/chain'
import { attributeById, findAttribute } from '../model/attributes'
import { rulesForAttributeAsAt } from '../model/dqRules'
import { periodLabel } from '../model/periods'
import { termById } from '../model/terms'
import { attributeOptions, LAST_PERIOD, listOf, many } from '../actions/shared'
import { chosen } from '../situations/shared'
import { knownByOne } from './shared'

/**
 * WHAT WOULD HAVE TO HOLD FOR THESE FIGURES TO BE TRUSTED?
 *
 * The forwards half of a quality regime: from what the record says a datum *is*
 * to the checks that would have to pass for the definition to hold. Drafted,
 * never written — everything here is a proposal until a control owner promotes
 * it and sets the number, and until they do the rule is running over nothing.
 *
 * **Nothing is drafted out of prose.** A check is proposed because of something
 * the record says about the datum — that it is derived, that a term defines it,
 * that this bank rated it — and never because a sentence in a definition was
 * read by something claiming to understand it. There is no language model
 * anywhere in this environment.
 *
 * **Criticality is read and never computed.** There is no score and no formula:
 * every organisation that tried to derive one gave it up. Two registered facts
 * decide it — the estate's own critical-element registration for the elements
 * it has rated, and the rating this bank registered for the ones it has not —
 * and the boundary between them is the narrow one, so that only a registered
 * rating of *Critical* pulls the unrated rows in. Somebody who disagrees
 * changes one dropdown in the block above and watches the count move, which is
 * the argument being about the rating rather than about the code.
 *
 * **And it will not claim a check where one already runs.** *Already covered by
 * a check that runs today* is a better answer than a proposal: a new rule
 * beside an existing one is two controls over one thing and somebody's month
 * spent maintaining both. So a datum with nothing left to draft gets a row
 * saying exactly that rather than being left out of the answer.
 */
export const draftTheQualityChecks: Runnable = {
  id: 'control-quality-requirements',
  question: 'What would have to hold for these figures to be trusted?',
  button: 'Draft the quality checks',
  returns:
    'one draft check per thing the record says about each datum, with what put it on the list — and where a check of that kind already runs, that instead of a proposal',

  runs: chainRun({
    exportAs: 'drafted-quality-checks',
    knows: knownByOne('control-quality-requirements'),

    asks: [
      {
        id: 'which-data',
        asks: 'Which data, and at which close',
        why: 'The checks follow from what each particular datum is: whether a term defines it, whether it is computed, and what is already running over it. The close decides which rules count as already running.',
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
            help: 'Rules were written over time. Read at an earlier close, a check written since is a check that close was never held to — so the drafts at that month are the ones that were genuinely missing then.',
          },
        ],
      },
    ],

    /*
      A ROW IS A CHECK RATHER THAN A DATUM, WHICH IS WHAT MAKES IT DECIDABLE.

      A control owner accepts a check, not a datum: five drafts over one datum
      are five things to promote and five thresholds to set, and a row per datum
      would have carried one of the five proposals and lost the other four. So
      the thing this run is about is the check, and the datum is the first half
      of its name.

      The datum with nothing left to draft is a row too, keyed on itself. It has
      no proposal and it is the answer this agent most wants to be able to give.
    */
    about: { column: 'Check', name: nameOf },

    /*
      WHAT MAKES A ROW NEED NOBODY.

      The two things this agent can be wrong about. A draft resting on a wording
      nobody has agreed is a check written against a definition the bank is not
      bound by, and it carries a warning that takes it out of the sweep before
      the count is taken; everything left rests on a wording in force and on the
      fact that no check of that kind runs today, which is `dqDrafts`' own
      filter rather than a claim made here.
    */
    bulk: 'follow from a wording the lexicon had agreed by that close, and no check of that kind runs today',

    agents: [
      {
        capabilityId: 'control-quality-requirements',
        reads: 'the lexicon definition in force at that close, the critical-element registration, and the quality rules already written',
        doing: 'working out what would have to be true for each definition to hold',
        /*
          THE TWO THINGS A READER IS SCANNING A QUALITY ANSWER FOR.

          Is this one critical, and is anything already watching it. Those are
          the two dimensions the answer has, and they are what decides whether a
          draft is worth promoting. *Why this one* is a sentence and travels
          with the proposal into the exported file, where a reviewer reads it;
          as a cell it would be a paragraph in a table.
        */
        columns: ['Critical', 'Already standing over it'],
        title: 'The checks that follow from the definition',
        lead: 'Each draft names what in the record put it on the list, so that a control owner is reviewing a proposal rather than accepting a suggestion. None of them carries a threshold: the number is the control owner’s and nothing here invents one.',
        emptyBecause: 'No datum was named, so there is no definition for a check to follow from.',

        answers: ({ answers, estate, known, period }): AgentAnswer => {
          const wanted = many(answers, 'attributes').filter((id) => findAttribute(id) !== null)

          /*
            THE ONE PLACE A RATING COMES FROM, AND THE NARROW BOUNDARY ON IT.

            The estate's register answers for the elements it has rated. What
            this bank registered answers for the ones it has not — and only a
            registered rating of *Critical* pulls those in, which is the same
            boundary the set-up chain draws and is drawn here by reading the
            same field rather than by agreeing with it.
          */
          const unratedAreCritical = chosen(known, 'criticality') === 'critical'

          /* What each datum came to, so the sentence below counts the same set the table draws. */
          const nothingLeft: string[] = []

          const rows = wanted.flatMap((attributeId): ResultRow[] => {
            const attribute = attributeById(attributeId)
            const drafts = estate.dqDrafts(attributeId, period)
            const existing = rulesForAttributeAsAt(attributeId, period)
            const proposals = estate.dqCheckProposals(attributeId, period)
            const critical = attribute.cde || unratedAreCritical
            const agreed = attribute.orphan ? false : estate.approvedAsAt(termById(attribute.termId), period)

            const cells = [
              critical ? (attribute.cde ? 'Registered critical' : 'Critical by your rating') : 'Not critical',
              existing.length === 0
                ? 'nothing'
                : existing.map((rule) => rule.category).join(' · '),
            ]

            if (drafts.length === 0) {
              nothingLeft.push(attributeId)
              return [
                {
                  id: `nothing:${attributeId}`,
                  about: `nothing:${attributeId}`,
                  says: `${attribute.name} — every check that follows from what the record says about it has already been written.`,
                  cells,
                  proposal: null,
                  notes: [
                    {
                      tone: 'plain',
                      says: 'That is the good answer to this question, and it is rarer than the other one.',
                      detail:
                        'A new rule beside an existing one is two controls over one thing and somebody’s month spent maintaining both, so nothing is drafted where a check of that kind already runs.',
                    },
                  ],
                },
              ]
            }

            return drafts.map((draft): ResultRow => {
              const notes: ResultNote[] = []

              /*
                A DRAFT AGAINST A WORDING NOBODY AGREED IS THE ONE THING THIS
                AGENT CAN GET WRONG WITHOUT LOOKING WRONG.

                It reads correctly, it is checkable, and the bank is not bound by
                the definition it is derived from — so accepting it in bulk with
                the rest would be promoting a control over a meaning that is
                still on somebody's desk. Said on the row, it also takes the row
                out of what a single click settles.
              */
              if (!agreed) {
                notes.push({
                  tone: 'warn',
                  says: attribute.orphan
                    ? 'No lexicon term names this datum at all.'
                    : `Nobody had agreed a wording for ${termById(attribute.termId).name.toLowerCase()} as at ${periodLabel(period)}.`,
                  detail:
                    'The check is still worth writing and it is not yet worth promoting: what it would enforce is a reading nobody is bound by, and the wording can still move underneath it.',
                })
              }

              return {
                id: `dq-check:${attributeId}:${draft.category}`,
                about: `dq-check:${attributeId}:${draft.category}`,
                says: `${attribute.name} — ${draft.checks}`,
                cells,
                proposal:
                  proposals.find(
                    (candidate) => candidate.effect.kind === 'settle-check' && candidate.effect.category === draft.category,
                  ) ?? null,
                notes,
              }
            })
          })

          const drafted = rows.length - nothingLeft.length
          const covered = nothingLeft.length

          return {
            found:
              wanted.length === 0
                ? 'no datum was named, so there is no definition for a check to follow from'
                : listOf([
                    drafted === 0 ? null : `${drafted} ${drafted === 1 ? 'check' : 'checks'} drafted`,
                    covered === 0 ? null : `${covered} ${covered === 1 ? 'datum needs' : 'data need'} nothing new`,
                  ]),
            /*
              AND IT COUNTS THE ROWS THE TABLE DRAWS, NOT ONLY THE DRAFTS.

              The table below carries a row per drafted check *and* a row per
              datum that needs none, so a sentence saying four over a tab
              reading five is the kind of disagreement this environment is least
              able to afford. Both figures are said, and each of them is said
              only where it is about something.
            */
            headline:
              wanted.length === 0
                ? undefined
                : `${listOf([
                    drafted === 0
                      ? `Nothing is left to draft over ${wanted.length === 1 ? 'this datum' : `these ${wanted.length} data`} as at ${periodLabel(period)}`
                      : `${drafted} ${drafted === 1 ? 'check follows' : 'checks follow'} from what the record says about ${wanted.length === 1 ? 'this datum' : `these ${wanted.length} data`} as at ${periodLabel(period)}`,
                    covered === 0 || drafted === 0
                      ? null
                      : `${covered} of the ${wanted.length} ${covered === 1 ? 'needs' : 'need'} nothing new`,
                  ])}.${
                    drafted === 0
                      ? ''
                      : ' Not one of the drafts carries a threshold: the number is the control owner’s.'
                  }`,
            rows,
          }
        },
      },
    ],
  }),
}

/**
 * A ROW'S NAME, OUT OF THE ID THE TABLE JOINS ON.
 *
 * Two shapes and one function, because both are keyed on a datum and the second
 * half is what differs: `dq-check:<datum>:<kind>` is a drafted check and
 * `nothing:<datum>` is a datum that needs none. Written here rather than in the
 * declaration's body so that the id the row carries and the name the table
 * prints are composed and read in one place.
 */
function nameOf(id: string): string {
  const [, attributeId = '', category = ''] = id.split(':')
  const attribute = findAttribute(attributeId)
  const named = attribute === null ? attributeId : attribute.name
  return category === '' ? named : `${named} — ${category}`
}
