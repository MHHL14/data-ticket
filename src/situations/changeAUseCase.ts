import { tallyOf, type AgentAnswer, type FieldOption, type ResultRow, type Runnable } from '../model/actions'
import { chainRun, handedOn, type ChainInput } from '../model/chain'
import { attributeById } from '../model/attributes'
import { termById } from '../model/terms'
import { useCases } from '../model/useCases'
import { periodLabel } from '../model/periods'
import { attributeOptions, LAST_PERIOD, listOf, many, one } from '../actions/shared'
import { carrying, knownBy, population } from './shared'

/**
 * CHANGE AN EXISTING USE CASE — THE ONE THAT CARRIES THE VOLUME.
 *
 * `intake → FRIM & BLDM → sourcing impact → availability`. The first two steps
 * are the same as setting one up, because a change is still a demand that has
 * to be written down and translated — but as a **delta against what already
 * exists**, which is the whole difference. The third step is where the two
 * situations part company: a new use case asks what quality would have to hold,
 * a changed one asks what the change breaks upstream of it.
 *
 * **The trigger decides which agents run at all.** §6.2 says so in as many
 * words, and it is the second of this environment's three real waiting
 * conditions: a change that asks for nothing new moves no supplier's delivery,
 * so the sourcing impact agent stands down and says which of the requirements
 * it was handed already arrive. An environment that ran it anyway would be
 * charging for a reading that could only ever come back empty.
 *
 * **What is not here yet.** §6.2's own arguments — the prospective-or-
 * retrospective test, the look-back window read off the reporting frequency
 * rather than chosen, and the framework-version diff nobody publishes — are
 * Task 10's. What is here is the chain: the delta, the terms it moves, what it
 * reaches downstream, and whether the new part of it can be delivered.
 */

/* What the parcel carries. The last of them is what the impact agent filters on. */
const DELTA = ['the requirement', 'why it moves', 'what the change does to it'] as const

/** The two things a change can do to a requirement, in the words the parcel carries. */
/**
 * The four kinds of thing a change reaches, named rather than described.
 *
 * The downstream list is heterogeneous and *which kind* is the axis a reader
 * scans it on, so it is a column — and a column holds a name.
 */
const DOWNSTREAM_KIND: Record<string, string> = {
  attribute: 'Element',
  'data-product': 'Data product',
  'consumer-data-set': 'Consumer data set',
  report: 'Report',
}

const NEWLY_ASKED = 'newly asked for'
const RE_EXAMINED = 're-examined'

export const changeAUseCase: Runnable = {
  id: 'change-a-use-case',
  situationId: 'change-a-use-case',
  question: 'Something has changed about a report we already produce. What actually moves?',
  button: 'Change an existing use case',
  returns:
    'the delta — what is untouched, what has to be re-examined, what it reaches downstream, and whether the new part of it can be delivered',

  runs: chainRun({
    exportAs: 'changed-use-case',
    knows: knownBy('change-a-use-case'),

    asks: [
      {
        id: 'which-use-case',
        asks: 'Which report is changing',
        why: 'Everything below is compared against what this report already asks for, so the answer is a delta rather than a new demand.',
        fields: [
          {
            id: 'useCase',
            label: 'The report',
            kind: 'choice',
            required: true,
            placeholder: 'Choose the report…',
            /*
              The ten the record holds. A report the visitor raised in this
              session is not offered here yet — the option lists in this file
              are the record's own and cannot see a session — and Task 10, which
              gives this situation its §6.2 field list, is where that is put
              right rather than worked around with a second catalogue.
            */
            options: (): FieldOption[] => useCases.map((useCase) => ({ value: useCase.id, label: useCase.name })),
          },
          {
            id: 'trigger',
            label: 'What set this off',
            kind: 'choice',
            required: true,
            placeholder: 'Choose what set this off…',
            options: (): FieldOption[] => TRIGGERS.map((trigger) => ({ value: trigger.id, label: trigger.label })),
            help: 'How far back a change applies turns on which of these it was, and that is a call somebody has to be able to point at afterwards.',
          },
          {
            id: 'from',
            label: 'From which reference date',
            kind: 'period',
            initial: LAST_PERIOD,
            help: 'The month the change takes effect from, and the month the record is read at — what was in force then is what a change starting then has to work against.',
          },
        ],
      },
      {
        id: 'what-changes',
        asks: 'What is changing',
        why: 'As a delta and never as a new question. What is being added is what can still have to be sourced; what is being dropped is what stops being asked for here and may still be asked for elsewhere.',
        fields: [
          { id: 'added', label: 'Newly asked for', kind: 'multi', options: attributeOptions },
          { id: 'dropped', label: 'No longer asked for', kind: 'multi', options: attributeOptions },
        ],
      },
    ],

    agents: [
      {
        capabilityId: 'intake-agent',
        reads: 'what this report already asks for, and what you are adding to it or taking out of it',
        doing: 'comparing the change against what already stands',
        title: 'The delta',
        lead: 'What is untouched, what has to be looked at again, and what would stop being asked for here. A change stated as a delta is a change somebody can size; stated as a new demand it is the whole report again.',
        emptyBecause: 'Nothing was added and nothing was dropped, so there is no delta — this report stands exactly as it was.',

        answers: ({ answers, estate, period }): AgentAnswer => {
          const delta = estate.deltaFor(one(answers, 'useCase'), many(answers, 'added'), many(answers, 'dropped'), period)
          if (delta === null) return { found: 'no report by that name', rows: [] }

          const rows: ResultRow[] = [
            ...delta.reexamine.map(
              (row): ResultRow => ({
                id: `reexamine:${row.attributeId}`,
                says: `${row.attributeName} — ${row.why}`,
                /*
                  WHICH HALF OF THE DELTA A ROW IS IN, WHICH THE ROW NEVER SAID.

                  Two lists are concatenated here — what has to be looked at
                  again, and what would stop being asked for — and both were
                  drawn as *name — sentence*, so a reader had to infer from the
                  sentence which of the two kinds of thing they were looking at.
                  A delta is a change somebody has to be able to size, and the
                  first thing to size is how much of it is each. So it is a
                  column, said in the words the block's own lead uses.

                  *Why* is not a second column. It is a sentence about one
                  requirement — "it reads days past due, which this change also
                  touches, so whatever is settled about that term settles under
                  this row too" — and a cell holding a sentence is a card
                  wearing a table's markup. It is on the row's own line, which
                  is where an argument goes.
                */
                cells: [row.attributeName, 'To be looked at again'],
                proposal: null,
                notes: [],
              }),
            ),
            ...delta.removed.map(
              (row): ResultRow => ({
                id: `removed:${row.attributeId}`,
                says: `${row.attributeName} — ${row.says}`,
                cells: [row.attributeName, 'No longer asked for here'],
                proposal: null,
                notes: [],
              }),
            ),
          ]

          const added = many(answers, 'added').filter((id) => delta.added.includes(id))

          return {
            found:
              listOf([
                delta.unaffected.length === 0 ? null : `${delta.unaffected.length} untouched`,
                delta.reexamine.length === 0 ? null : `${delta.reexamine.length} to re-examine`,
                added.length === 0 ? null : `${added.length} newly asked for`,
              ]) || 'nothing moves',
            headline: delta.says,
            columns: ['Requirement', 'What the change does to it'],
            rows,
            hands: handedOn(
              'requirements the change touches',
              [...DELTA],
              [
                ...added.map((attributeId) =>
                  carrying(attributeId, {
                    [DELTA[0]]: attributeById(attributeId).name,
                    [DELTA[1]]: `Added to ${delta.useCaseName} from ${periodLabel(period)}.`,
                    [DELTA[2]]: NEWLY_ASKED,
                  }),
                ),
                ...delta.reexamine.map((row) =>
                  carrying(row.attributeId, {
                    [DELTA[0]]: row.attributeName,
                    [DELTA[1]]: row.why,
                    [DELTA[2]]: RE_EXAMINED,
                  }),
                ),
              ],
            ),
          }
        },
      },

      {
        capabilityId: 'frim-bldm-proposal',
        takesFrom: ['intake-agent'],
        reads: 'the lexicon and the readings in force at the reference date',
        doing: 'settling what the delta means in the bank’s own terms',
        title: 'What the change means, term by term',
        lead: 'A change that moves a term moves every report reading that term, whether or not anybody told them. This is where that is said before it is discovered.',
        emptyBecause: 'The delta reached this agent empty, so there is no term to settle.',

        answers: (given): AgentAnswer => {
          const { estate, period } = given
          const parcel = given.handed('intake-agent')

          const rows: ResultRow[] = parcel.items.map((item) => {
            const attribute = attributeById(item.id)
            const term = attribute.orphan ? null : termById(attribute.termId)

            return {
              id: `term:${item.id}`,
              /* Where the attribute and the lexicon term are one name there is no mapping to state, so the row states what there is. */
              says:
                term === null
                  ? `${attribute.name} is in the store under no lexicon term, so this change settles nothing about what it means.`
                  : `${
                      term.name === attribute.name
                        ? `${attribute.name} carries the lexicon term of its own name`
                        : `${attribute.name} reads ${term.name}`
                    }, ${
                      estate.approvedAsAt(term, period) ? 'agreed and in force' : 'proposed and not yet agreed'
                    } as at ${periodLabel(period)}. ${item.says[DELTA[2]] === NEWLY_ASKED ? 'It arrives with this change.' : 'It was already here and moves with it.'}`,
              /*
                The three questions this agent settles about each requirement,
                and the fourth is the one the parcel already carries: whether
                this one arrives with the change or was here before it. That
                last is what makes the block readable as a delta rather than as
                a list of terms.
              */
              cells: [
                attribute.name,
                term === null ? 'no term names it' : term.name,
                term === null
                  ? 'never settled by anybody'
                  : estate.approvedAsAt(term, period)
                    ? 'Agreed and in force'
                    : 'Proposed, not agreed',
                item.says[DELTA[2]] === NEWLY_ASKED ? 'Arrives with this change' : 'Was already here',
              ],
              proposal: null,
              notes: [],
            }
          })

          const moved = parcel.items.filter((item) => item.says[DELTA[2]] === NEWLY_ASKED)

          return {
            found:
              parcel.items.length === 0
                ? 'the delta reached this agent empty, so there is no term to settle'
                : `${parcel.items.length} ${parcel.items.length === 1 ? 'requirement' : 'requirements'} settled against the lexicon, ${
                    moved.length === 0 ? 'and none of them new' : `${moved.length} of them new`
                  }`,
            columns: ['Attribute', 'The term it reads', 'The wording', 'In this change'],
            rows,
            /*
              Handed on unchanged, because what the next agent needs is which of
              these are new. The names are the chain's own rather than an echo
              of the incoming parcel: a parcel that arrived empty would
              otherwise hand on a list of nothing under no names at all, and the
              screen would have nothing to say about what passed.
            */
            hands: handedOn('requirements the change touches', [...DELTA], parcel.items),
          }
        },
      },

      {
        capabilityId: 'impact-of-sourcing-change',
        takesFrom: ['frim-bldm-proposal'],
        reads: 'the data products, the consumer data sets and the reports built on what this report asks for',
        doing: 'following the change downstream',
        title: 'What this reaches downstream',
        lead: 'Products, data sets and reports that move because this one did. The regulatory ones are named as such, because they are the ones with a date attached.',
        emptyBecause: 'Nothing downstream reads what this change adds, so nothing moves because of it.',

        /**
         * THE SECOND OF THE THREE CONDITIONS, AND §6.2 STATES IT.
         *
         * A change that asks for nothing new is a change to a reading, and a
         * reading moves no supplier's delivery. The agent stands down and says
         * how many requirements it was handed that already arrive — which is a
         * finding, where "nothing to do" would have been a shrug.
         */
        runsWhen: {
          only: 'Runs only where the change asks for something that is not already arriving',
          needed: (given) => newlyAsked(given).length > 0,
          otherwise: (given) => {
            const held = given.handed('frim-bldm-proposal').items.length
            return held === 0
              ? 'this change touches nothing at all, so no supplier’s delivery moves.'
              : `Nothing new is being asked for — all ${held} ${held === 1 ? 'requirement' : 'requirements'} this touches already arrive, so no supplier's delivery moves.`
          },
        },

        answers: (given): AgentAnswer => {
          const { answers, estate, period } = given
          const added = newlyAsked(given)
          const delta = estate.deltaFor(one(answers, 'useCase'), added, [], period)

          const rows: ResultRow[] = (delta?.downstream ?? []).map((row) => ({
            id: `downstream:${row.kind}:${row.id}`,
            says: `${row.name} — ${row.why}`,
            /*
              A blast radius is four kinds of thing, and *which kind* is what a
              reader sorts it by. Why each one moves is a sentence and stays
              one, on the row's own line.
            */
            cells: [row.name, DOWNSTREAM_KIND[row.kind] ?? row.kind, row.regulatory ? 'Regulatory' : 'Not regulatory'],
            proposal: null,
            notes: row.regulatory
              ? [
                  {
                    tone: 'warn',
                    says: 'This one is regulatory.',
                    detail: 'It has a submission date attached, so what moves here moves against a deadline somebody else set.',
                  },
                ]
              : [],
          }))

          const regulatory = (delta?.downstream ?? []).filter((row) => row.regulatory).length

          /* *0 of them regulatory* is the good news said as a nought; said in the positive it is the same fact and reads. */
          const regulatoryClause =
            regulatory === 0 ? 'none of them regulatory' : `${regulatory} of them regulatory`

          return {
            found: `${rows.length} ${rows.length === 1 ? 'thing' : 'things'} downstream, ${regulatoryClause}`,
            headline:
              rows.length === 0
                ? undefined
                : `${rows.length} ${rows.length === 1 ? 'thing' : 'things'} downstream of what this change adds, ${regulatoryClause}.`,
            columns: ['What it reaches', 'What kind of thing', 'Obligation'],
            rows,
          }
        },
      },

      {
        capabilityId: 'availability-readiness',
        takesFrom: ['frim-bldm-proposal'],
        reads: 'the store and the physical model at the reference date, over the entities you registered',
        doing: 'asking whether the new part of this can be delivered from that month',
        title: 'Whether the change can be delivered from that date',
        lead: 'The seven degrees, read at the month the change starts rather than at today’s close. What was in force then is what a change starting then has to work with.',
        emptyBecause: 'Nothing reached this agent, so there is nothing to ask the store about.',

        answers: (given): AgentAnswer => {
          const { estate, known, period } = given
          const parcel = given.handed('frim-bldm-proposal')
          /* The line above says *over the entities you registered*, so it is asked over exactly those. */
          const scope = population(known)

          const rows: ResultRow[] = parcel.items.map((item) => {
            const basis = estate.availabilityBasis(item.id, period, scope)

            return {
              id: `availability:${item.id}`,
              says: `${attributeById(item.id).name} — ${estate.availabilityLabel(basis.degree).toLowerCase()} as at ${periodLabel(period)}.`,
              /*
                The same three headings the other chains' availability blocks
                use, read at the month the change starts rather than at today's
                close. What it would take is not a column: the shell draws the
                standing at the end of every row.
              */
              cells: [
                attributeById(item.id).name,
                estate.availabilityLabel(basis.degree),
                basis.weakest === null
                  ? 'nothing delivering'
                  : `${basis.weakest.entityName} at ${Math.round(basis.weakest.fraction * 100)}%`,
              ],
              standing:
                estate.whatItWouldTake(basis.degree) === 'agreement' ? 'sourcing'
                : estate.whatItWouldTake(basis.degree) === 'decision' ? 'decide'
                : undefined,
              proposal: null,
              notes: [],
            }
          })

          /* Counted off the rows rather than walked a second time, so the two cannot part company. */
          const tally = tallyOf(rows)

          return {
            found:
              rows.length === 0
                ? `nothing reached this agent, so there is nothing to read at ${periodLabel(period)}`
                : `${rows.length} read at ${periodLabel(period)}, ${
                    tally.sourcing === 0
                      ? 'none of them needing a delivery agreement'
                      : `${tally.sourcing} of them needing a delivery agreement`
                  }`,
            columns: ['Attribute', 'How far we have it', 'The weakest entity in scope'],
            rows,
          }
        },
      },
    ],
  }),
}

/** The requirements this change newly asks for, out of the parcel. */
function newlyAsked(given: ChainInput): string[] {
  return given
    .handed('frim-bldm-proposal')
    .items.filter((item) => item.says[DELTA[2]] === NEWLY_ASKED)
    .map((item) => item.id)
}

/**
 * The four things that set a change off, from §6.2.
 *
 * They are here rather than driving the chain today: what the design says they
 * decide — which agents run, and whether the change applies prospectively or
 * back — is Task 10's, and a dropdown that visibly changed nothing would be
 * worse than one that is honestly still only recorded. What decides the
 * conditional agent below is what the change actually asks for, which is a
 * fact rather than a selection.
 */
const TRIGGERS: readonly { id: string; label: string }[] = [
  { id: 'framework-version', label: 'A new version of the framework' },
  { id: 'interpretation', label: 'A Q&A or an interpretation' },
  { id: 'internal', label: 'An internal change' },
  { id: 'scope', label: 'A change of scope' },
]
