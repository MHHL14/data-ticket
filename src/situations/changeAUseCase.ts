import { tallyOf, type AgentAnswer, type FieldOption, type ResultRow, type Runnable } from '../model/actions'
import { chainRun, handedOn, type ChainInput } from '../model/chain'
import { attributeById } from '../model/attributes'
import { useCaseById, useCases } from '../model/useCases'
import { periodLabel } from '../model/periods'
import { ARISINGS, retrospection, type Arising } from '../model/retrospection'
import { termById } from '../model/terms'
import { attributeOptions, LAST_PERIOD, listOf, many, one, termOptions } from '../actions/shared'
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
 * ─────────────────────────────────────────────────────────────────────────
 * WHICH WAY IT APPLIES, AND HOW FAR BACK
 * ─────────────────────────────────────────────────────────────────────────
 *
 * The two questions that arrive with every change and are today answered by
 * whoever is holding the pen. Neither is a judgement and both are asked as
 * though they were: the direction follows a sharp test — a changed input is a
 * change in estimate and applies forward, unless it corrects an error — and the
 * window follows a table read off the frequency the report is filed on. Both
 * rules are in `model/retrospection.ts`, where they can be printed and argued
 * with; what this chain does is apply them and show its working.
 *
 * **Nothing on this form asks how far back to go.** That absence is the
 * argument. The one place a person could have typed a number of periods is the
 * one place the environment has a table for.
 *
 * **The framework-version diff is the honest gap.** The difference between two
 * versions of a reporting framework is published nowhere — no release package
 * carries one and no public tool compares them — and it is *computable*, from
 * the annotated templates and the identical-cell maps. This estate holds
 * neither, so the two versions are recorded and the environment says plainly
 * that it cannot compute the diff, rather than producing one that reads well.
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
              THE TEN THE RECORD HOLDS, AND WHY A REPORT YOU RAISED IS NOT AMONG
              THEM.

              The derivation behind this chain works on a report the visitor
              raised as readily as on one of the ten — `deltaFor` says so and is
              tested on it. What cannot see it is the picker: an option list is
              a function of nothing, so it reads the record and has no way to
              reach a session.

              Widening it means changing what an option list is given, in the
              shell, for all twenty-three things the shell draws — which is a
              change to the shape of a field rather than to this declaration,
              and doing it from inside one situation would mean this file
              keeping a catalogue of its own. So the limit stands and is named
              here rather than worked around.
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
            help: 'Recorded with the change, and it decides whether the framework versions below are asked about at all. How far back this applies is settled by the question after it, and which agents have anything to do is settled by what the change actually asks for.',
          },
          {
            id: 'from',
            label: 'From which reference date',
            kind: 'period',
            initial: LAST_PERIOD,
            help: 'The month the change takes effect from, and the month the record is read at — what was in force then is what a change starting then has to work against.',
          },
          {
            id: 'versionFrom',
            label: 'From which framework version',
            kind: 'text',
            placeholder: 'The version this report is filed on today',
            help: 'Only where a new version of the framework set this off. The difference between two versions is published nowhere, so the two are recorded and the agent says what computing the diff would take.',
          },
          {
            id: 'versionTo',
            label: 'To which framework version',
            kind: 'text',
            placeholder: 'The version it has to be filed on',
          },
        ],
      },
      {
        /**
         * THE QUESTION THE TEST TURNS ON, ASKED WHERE A PERSON KNOWS THE
         * ANSWER.
         *
         * §6.2 calls this field *prospective or retrospective*, and asking it in
         * those words would put the conclusion in front of somebody who has to
         * guess at it — the direction is a rule, and what the rule needs is
         * where the change came from. So the options are the four branches of
         * the test in plain words, including *I am not sure*, which is a real
         * answer that the rule has a branch for.
         */
        id: 'how-far-back',
        asks: 'Prospective or retrospective',
        why: 'A changed input is a change in estimate and applies forward; a correction of an error reaches back. Which of the two this is decides how many closed months have to be restated, so it is a call somebody has to be able to point at afterwards.',
        fields: [
          {
            id: 'arises',
            label: 'Where this change comes from',
            kind: 'choice',
            required: true,
            initial: 'changed-input',
            options: (): FieldOption[] =>
              ARISINGS.map((entry) => ({ value: entry.id, label: entry.label, detail: entry.detail })),
            help: 'The direction and the look-back window follow from this. Neither is a number anybody types here: the window is a table read off how often this report is filed.',
          },
          {
            id: 'interpretations',
            label: 'Which readings this touches',
            kind: 'multi',
            options: termOptions,
            help: 'The terms you believe this change moves. The mapping agent reads it against what the delta actually reaches and names the difference in both directions.',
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

    /*
      WHAT ONE ROW OF THIS ANSWER IS ABOUT.

      A requirement of the report being changed — one that arrives with the
      change, one that has to be looked at again because of it, or one that
      stops being asked for here. Four agents answer four questions about that
      one list, so it is one row with four groups of columns.

      **And what stops being asked for stops here.** A dropped requirement is on
      the table and is handed to nobody, so the three groups after the intake's
      are empty for exactly those rows — which is the same rule that empties the
      row you turn down, showing rather than stating.
    */
    /*
      *Datum* rather than *requirement*, and the reason is the width. The
      column that names the thing takes fifteen per cent of a joined table, and
      at that width the layout breaks a single long word mid-word: the heading
      came back reading ⟨REQUIREMEN / T⟩, which a reader takes for a typo before
      they take it for a column. It is the same thing the first chain names, and
      naming it the same thing in both is worth more than the shade of
      difference between a datum and a requirement for one.
    */
    about: { column: 'Datum', name: (id) => attributeById(id).name },

    agents: [
      {
        capabilityId: 'intake-agent',
        reads: 'what this report already asks for, and what you are adding to it or taking out of it',
        doing: 'comparing the change against what already stands',
        /*
          WHICH OF THE THREE HALVES OF THE DELTA A ROW IS IN, WHICH THE ROW
          NEVER SAID.

          Three lists are concatenated here — what arrives with the change, what
          has to be looked at again because of it, and what stops being asked
          for — and all three were drawn as *name — sentence*, so a reader had
          to infer from the sentence which kind of thing they were looking at. A
          delta is a change somebody has to be able to size, and the first thing
          to size is how much of it is each.

          *Why* is not a second column. It is a sentence about one requirement —
          "it reads days past due, which this change also touches, so whatever
          is settled about that term settles under this row too" — and a cell
          holding a sentence is a card wearing a table's markup. It is on the
          row's own line, which is what a row opens to.
        */
        columns: ['What the change does to it'],
        title: 'The delta',
        lead: 'What is untouched, what has to be looked at again, and what would stop being asked for here. A change stated as a delta is a change somebody can size; stated as a new demand it is the whole report again.',
        emptyBecause: 'Nothing was added and nothing was dropped, so there is no delta — this report stands exactly as it was.',

        answers: ({ answers, estate, period }): AgentAnswer => {
          const delta = estate.deltaFor(one(answers, 'useCase'), many(answers, 'added'), many(answers, 'dropped'), period)
          if (delta === null) return { found: 'no report by that name', rows: [] }

          /*
            HOW FAR BACK, READ OFF THE FREQUENCY THIS REPORT IS FILED ON.

            The one input that is not on this form. A report filed monthly
            restates at least six months and back to the previous year-end; one
            filed quarterly restates four quarters; and an error reaching only
            history older than a year has no bottom at all. Reading the cadence
            out of the report being changed is what makes the same answers give
            two different windows for two different reports, which is the whole
            of the argument.
          */
          const filedOn = useCaseById(one(answers, 'useCase'))?.cadence ?? 'Monthly'
          const applies = retrospection({
            arising: askedArising(answers),
            cadence: filedOn,
            from: startingAt(answers, period),
            period,
          })

          const added = many(answers, 'added').filter((id) => delta.added.includes(id))

          /*
            AND EACH REQUIREMENT IS IN EXACTLY ONE HALF OF THE DELTA.

            Ask for something the report already holds and it is both newly
            asked for and, because it shares a term with itself, something to
            look at again — two readings of one requirement, which as two rows
            would be one thing appearing twice in a table that has one row per
            thing, and as two items in the parcel would make every agent after
            this one answer about it twice. Newly asked for wins, because that
            is what the person just did; what stops being asked for wins over
            re-examining, because it is not being asked for at all.
          */
          const removed = delta.removed.filter((row) => !added.includes(row.attributeId))
          const reexamine = delta.reexamine.filter(
            (row) =>
              !added.includes(row.attributeId) && !removed.some((gone) => gone.attributeId === row.attributeId),
          )

          const rows: ResultRow[] = [
            ...added.map(
              (attributeId): ResultRow => ({
                id: `added:${attributeId}`,
                about: attributeId,
                says: `${attributeById(attributeId).name} is newly asked for by ${delta.useCaseName} from ${periodLabel(period)}.`,
                cells: ['Newly asked for'],
                proposal: null,
                notes: [],
              }),
            ),
            ...reexamine.map(
              (row): ResultRow => ({
                id: `reexamine:${row.attributeId}`,
                about: row.attributeId,
                says: `${row.attributeName} — ${row.why}`,
                cells: ['To be looked at again'],
                proposal: null,
                notes: [],
              }),
            ),
            ...removed.map(
              (row): ResultRow => ({
                id: `removed:${row.attributeId}`,
                about: row.attributeId,
                says: `${row.attributeName} — ${row.says}`,
                cells: ['No longer asked for here'],
                proposal: null,
                notes: [],
              }),
            ),
          ]

          /*
            The rule's own answer, read rather than inferred. The direction and
            the window are one decision and `retrospection` returns both; a
            screen that worked the direction out again from whether a window
            came back would be a second expression of the same quantity, in the
            one place where the two must agree.
          */
          const restating =
            applies.direction === 'prospective' || applies.lookBack === null
              ? null
              : applies.lookBack.reportingPeriods === null
                ? 'restating every closed period this reaches'
                : `restating ${applies.lookBack.reportingPeriods} ${
                    applies.lookBack.reportingPeriods === 1 ? 'period' : 'periods'
                  } back to ${periodLabel(applies.lookBack.earliest!)}`

          return {
            found:
              `${
                listOf([
                  delta.unaffected.length === 0 ? null : `${delta.unaffected.length} untouched`,
                  /*
                    Counted off the rows the table draws and not off the
                    derivation's own list. A requirement that is both newly
                    asked for and, through its term, something to look at again
                    is one row here — newly asked for wins — so the derivation's
                    count is one higher than the table's, and the line said *10
                    to re-examine* over eight rows.
                  */
                  reexamine.length === 0 ? null : `${reexamine.length} to re-examine`,
                  added.length === 0 ? null : `${added.length} newly asked for`,
                ]) || 'nothing moves'
              }, applying ${restating === null ? `forward from ${periodLabel(applies.from)}` : `back — ${restating}`}`,
            /*
              THE DIRECTION AND THE WINDOW, IN THE WORDS OF THE TEST THAT
              DECIDED THEM.

              Both are counted rather than chosen, and the sentence says which
              branch of the test it took — because *forward from June* with no
              reason beside it is exactly the answer somebody will be asked to
              defend, and *we picked forward* is not a defence.
            */
            headline: `${delta.says} ${
              applies.direction === 'prospective'
                ? `This applies forward from ${periodLabel(applies.from)}.`
                : `This applies back: ${applies.lookBack!.says}`
            } ${applies.because}${versionNote(answers)}`,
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
                ...reexamine.map((row) =>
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
        /*
          The term, and the thing the parcel already carries: whether this one
          arrives with the change or was here before it. That last is what makes
          the answer readable as a delta rather than as a list of terms.

          Whether the wording is agreed was a third column and went when the
          four blocks became one table — it is on the row's own line, and a row
          nine findings wide is one where the columns nobody scans are what
          stops the ones they do from being read.
        */
        columns: ['The term it reads', 'In this change'],
        title: 'What the change means, term by term',
        lead: 'A change that moves a term moves every report reading that term, whether or not anybody told them. This is where that is said before it is discovered.',
        emptyBecause: 'The delta reached this agent empty, so there is no term to settle.',

        answers: (given): AgentAnswer => {
          const { answers, estate, period } = given
          const parcel = given.handed('intake-agent')

          /*
            WHAT YOU SAID IT TOUCHES, AGAINST WHAT IT ACTUALLY REACHES.

            §6.2 asks which interpretations a change touches, and the useful
            thing to do with that answer is not to record it — it is to read it
            against the delta and name the difference **in both directions**. A
            reading you named that the delta does not reach is a belief worth
            correcting; a reading the delta reaches that you did not name is the
            one that costs money, because nobody is expecting it.
          */
          const named = new Set(many(answers, 'interpretations'))
          const reaches = new Set(
            parcel.items.flatMap((item) => {
              const attribute = attributeById(item.id)
              return attribute.orphan ? [] : [attribute.termId]
            }),
          )

          /* One partition of what was named, so the two halves cannot add up to something other than it. */
          const notReached = [...named].filter((termId) => !reaches.has(termId))
          const expected = named.size - notReached.length
          const unexpected = [...reaches].filter((termId) => !named.has(termId))

          const rows: ResultRow[] = parcel.items.map((item) => {
            const attribute = attributeById(item.id)
            const term = attribute.orphan ? null : termById(attribute.termId)

            return {
              id: `term:${item.id}`,
              about: item.id,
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
              cells: [
                term === null ? 'no term names it' : term.name,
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
            /*
              THE CROSS-CHECK, WHICH IS ONLY WORTH SAYING IN BOTH DIRECTIONS.

              A reading you named that this change does not reach is a belief
              worth correcting. A reading it reaches that you did not name is
              the one that costs money, because nobody downstream is expecting
              it. The terms themselves are in the column beside every row, so
              the line counts and does not list — except for the ones you named
              and it misses, which are not in the table at all and so have
              nowhere else to be said.
            */
            headline:
              parcel.items.length === 0
                ? undefined
                : named.size === 0
                  ? `You named no readings as touched, and this change moves ${reaches.size} ${reaches.size === 1 ? 'reading' : 'readings'} — every one of them unexpected.`
                  : `You named ${named.size} ${named.size === 1 ? 'reading' : 'readings'} as touched and this change moves ${expected} of ${named.size === 1 ? 'it' : 'them'}. ${
                      notReached.length === 0
                        ? ''
                        : `It does not move ${listOf(notReached.slice(0, 3).map((termId) => termById(termId).name))}${notReached.length > 3 ? ` and ${notReached.length - 3} more` : ''}. `
                    }${
                      unexpected.length === 0
                        ? 'Nothing it moves went unnamed.'
                        : `It also moves ${unexpected.length} you did not name.`
                    }`.trim(),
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
        /*
          HOW FAR EACH ONE REACHES, AND HOW MUCH OF THAT IS ON SOMEBODY ELSE'S
          DEADLINE.

          The blast radius of one requirement is a list of products, data sets
          and reports — many of them, and the same product behind more than one
          requirement — so it is a count in the row and a named list in the note
          the row opens to. What kind of thing each one is belongs in that list;
          as a column it would be a fourth reading of a set the row has already
          counted.
        */
        columns: ['What it reaches', 'What is on a deadline'],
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
          const useCase = one(answers, 'useCase')
          const asked = new Set(newlyAsked(given))

          /*
            THE BLAST RADIUS OF ONE REQUIREMENT RATHER THAN OF THE WHOLE CHANGE.

            Asked per requirement because the table is per requirement: the
            estate answers this for a set, and a set's answer deduplicates the
            products two of them share — so a reader looking down the column for
            the one requirement that reaches a regulatory return would be
            reading a number that belonged to the change as a whole.
          */
          const reached = given.handed('frim-bldm-proposal').items.map((item) => ({
            attributeId: item.id,
            arrives: !asked.has(item.id),
            downstream: asked.has(item.id) ? (estate.deltaFor(useCase, [item.id], [], period)?.downstream ?? []) : [],
          }))

          const rows: ResultRow[] = reached.map((entry) => {
            const onADeadline = entry.downstream.filter((row) => row.regulatory)

            return {
              id: `downstream:${entry.attributeId}`,
              about: entry.attributeId,
              says: entry.arrives
                ? `${attributeById(entry.attributeId).name} already arrives, so nothing downstream moves because of it.`
                : entry.downstream.length === 0
                  ? `Nothing downstream reads ${attributeById(entry.attributeId).name.toLowerCase()}, so nothing moves because of it.`
                  : `${attributeById(entry.attributeId).name} reaches ${entry.downstream.length} ${entry.downstream.length === 1 ? 'thing' : 'things'} downstream${
                      onADeadline.length === 0
                        ? ', none of them against a date somebody else set'
                        : `, ${onADeadline.length} of them against a date somebody else set`
                    }.`,
              cells: [
                entry.arrives ? 'it already arrives'
                : entry.downstream.length === 0 ? 'nothing reads it'
                : `${entry.downstream.length} ${entry.downstream.length === 1 ? 'thing' : 'things'}`,
                onADeadline.length === 0
                  ? 'nothing on a deadline'
                  : `${onADeadline.length} ${onADeadline.length === 1 ? 'report' : 'reports'}`,
              ],
              standing: onADeadline.length === 0 ? undefined : 'decide',
              proposal: null,
              notes:
                entry.downstream.length === 0
                  ? []
                  : [
                      {
                        tone: onADeadline.length === 0 ? ('plain' as const) : ('warn' as const),
                        says:
                          onADeadline.length === 0
                            ? `${entry.downstream.length} ${entry.downstream.length === 1 ? 'thing' : 'things'} downstream, and not one of them is regulatory.`
                            : `${onADeadline.length} of the ${entry.downstream.length} things downstream ${onADeadline.length === 1 ? 'is' : 'are'} regulatory.`,
                        detail:
                          onADeadline.length === 0
                            ? undefined
                            : 'A regulatory report has a submission date attached, so what moves here moves against a deadline somebody else set.',
                        table: {
                          caption: `What ${attributeById(entry.attributeId).name} reaches`,
                          head: ['What it reaches', 'What kind of thing', 'Obligation'],
                          rows: entry.downstream.map((row) => [
                            row.name,
                            DOWNSTREAM_KIND[row.kind] ?? row.kind,
                            row.regulatory ? 'Regulatory' : 'Not regulatory',
                          ]),
                        },
                      },
                    ],
            }
          })

          /* Counted over the change as a whole, which is what a summary line is about — and deduplicated, because two requirements landing in one product move it once. */
          const everything = new Map(
            reached.flatMap((entry) => entry.downstream.map((row) => [`${row.kind}:${row.id}`, row] as const)),
          )
          const regulatory = [...everything.values()].filter((row) => row.regulatory).length

          /* *0 of them regulatory* is the good news said as a nought; said in the positive it is the same fact and reads. */
          const regulatoryClause =
            regulatory === 0 ? 'none of them regulatory' : `${regulatory} of them regulatory`

          return {
            found:
              everything.size === 0
                ? 'nothing downstream reads what this change adds'
                : `${everything.size} ${everything.size === 1 ? 'thing' : 'things'} downstream, ${regulatoryClause}`,
            headline:
              everything.size === 0
                ? undefined
                : `${everything.size} ${everything.size === 1 ? 'thing' : 'things'} downstream of what this change adds, ${regulatoryClause}.`,
            rows,
          }
        },
      },

      {
        capabilityId: 'availability-readiness',
        takesFrom: ['frim-bldm-proposal'],
        reads: 'the store and the physical model at the reference date, over the entities you registered',
        doing: 'asking whether the new part of this can be delivered from that month',
        /*
          The same heading the other chains' availability agents use, read at
          the month the change starts rather than at today's close. The entity
          that settled the degree is the argument for it and is on the row's own
          line; what it would take is the standing the shell draws at the end of
          every row.
        */
        columns: ['How far we have it'],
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
              about: item.id,
              says: `${attributeById(item.id).name} — ${estate.availabilityLabel(basis.degree).toLowerCase()} as at ${periodLabel(period)}.`,
              cells: [estate.availabilityLabel(basis.degree)],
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
            rows,
          }
        },
      },
    ],
  }),
}

/**
 * WHICH BRANCH OF THE TEST SOMEBODY PICKED, CHECKED AGAINST THE FOUR.
 *
 * A form answer is a string and the test branches on a closed set of four; a
 * cast between the two compiles and hands an unknown value to the rule, which
 * then falls through to whichever branch happens to be last. An answer this
 * environment does not recognise is exactly what *I am not sure* means, so that
 * is what it becomes — and that branch is itself the one the rule has an answer
 * for.
 */
function askedArising(answers: Readonly<Record<string, string | string[]>>): Arising {
  const asked = one(answers, 'arises')
  return ARISINGS.some((entry) => entry.id === asked) ? (asked as Arising) : 'unsure'
}

/**
 * The month the change takes effect from, or the close being read.
 *
 * Both the direction and the window are read at it, so it is worked out once
 * rather than in three places that would eventually disagree about whether an
 * unanswered field means today or nothing.
 */
function startingAt(answers: Readonly<Record<string, string | string[]>>, period: string): string {
  const asked = one(answers, 'from')
  return asked === '' ? period : asked
}

/**
 * THE DIFF NOBODY PUBLISHES, SAID RATHER THAN PRODUCED.
 *
 * Where a new version of the framework set the change off, the two versions are
 * recorded and the environment says what it would take to compute the
 * difference between them: the annotated templates and the identical-cell maps,
 * neither of which this estate holds. That is §9's rule about silences applied
 * to the one gap in this situation — and it is a better answer than a plausible
 * list of changed cells, which is what a screen produces when it is asked to
 * look clever about something it cannot see.
 */
function versionNote(answers: Readonly<Record<string, string | string[]>>): string {
  /* Only where a new version of the framework is what set the change off — see `TRIGGERS`. */
  if (one(answers, 'trigger') !== 'framework-version') return ''

  const from = one(answers, 'versionFrom')
  const to = one(answers, 'versionTo')
  if (from === '' || to === '') return ''

  return ` The difference between ${from} and ${to} is published nowhere — no release package carries one — and it is computable, from the annotated templates and the identical-cell maps. This estate holds neither, so the two versions are on the record and the diff is not claimed.`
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
 * §6.2 says the trigger decides which agents run at all, and in this chain that
 * turned out to be true of something stronger than the trigger. A change that
 * asks for nothing new moves no supplier's delivery whatever set it off, and
 * that is a fact about the delta rather than a selection somebody made — so the
 * conditional agent reads the delta, and a change of scope that adds nothing
 * stands it down exactly as an interpretation would. Gating on the dropdown as
 * well would have been a second, weaker copy of the same rule, and the day
 * somebody picked the wrong option it would have been the one that answered.
 *
 * What it does decide is whether the framework versions are asked about at all,
 * which is the one thing only the trigger knows: two version numbers under any
 * of the other three are two boxes about nothing.
 */
const TRIGGERS: readonly { id: string; label: string }[] = [
  { id: 'framework-version', label: 'A new version of the framework' },
  { id: 'interpretation', label: 'A Q&A or an interpretation' },
  { id: 'internal', label: 'An internal change' },
  { id: 'scope', label: 'A change of scope' },
]
