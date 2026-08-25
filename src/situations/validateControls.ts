import type { AgentAnswer, FieldOption, ResultRow, Runnable } from '../model/actions'
import { chainRun, handedOn, type ChainInput } from '../model/chain'
import { attributeById } from '../model/attributes'
import { controlById, controlsForAttribute, regimeLabel } from '../model/controls'
import { entityById } from '../model/entities'
import { lineageNodeId } from '../model/nodeIds'
import { periodLabel, type Period } from '../model/periods'
import { controlOptions, LAST_PERIOD, listOf, one } from '../actions/shared'
import { carrying, knownBy } from './shared'

/**
 * VALIDATE CONTROLS AND COLLECT EVIDENCE — THE ONE THAT ENDS UP IN FRONT OF
 * SOMEBODY OUTSIDE THE DEPARTMENT.
 *
 * `control framework → DQ monitoring → lineage`. What stands over this, what it
 * found, and the chain underneath it — which is the order somebody outside asks
 * the questions in.
 *
 * **It is one layered pack rather than four.** A supervisor draws on internal
 * and external audit reports, so their pack contains the other three. And a
 * supervisor does not accept an assembled pack at all: the inspection team has
 * a right to read-only access to the systems and derives the figure again
 * itself. For that audience *assemble a pack* is the wrong model and
 * *demonstrable in place* is the right one. §6.7's own field list — for whom,
 * design against operating effectiveness, the sampling parameters, and the
 * issue register's six fields — is Task 12's; what is here is the chain.
 *
 * **Two things this situation has to be honest about, and both are in the
 * copy.** An item you cannot test counts as a **deviation** rather than as a
 * gap. And the severity of a shortcoming does not depend on whether anything
 * went wrong because of it.
 */

const CLAIMED = ['the control', 'the element it stands over', 'what the close showed'] as const

export const validateControls: Runnable = {
  id: 'validate-controls',
  situationId: 'validate-controls',
  question: 'Somebody outside is asking what stands behind this figure. What can we actually show?',
  button: 'Validate controls and collect evidence',
  returns:
    'what the control claims, what the checks under it did at that close, and the chain beneath it — with the months that carry no evidence marked as deviations rather than as gaps',

  runs: chainRun({
    exportAs: 'evidence-pack',
    knows: knownBy('validate-controls'),

    asks: [
      {
        id: 'which-control',
        asks: 'Which control, and for which close',
        why: 'A pack is assembled for one control at one close. Everything below is read at that month rather than as things stand today, because what was in force then is what somebody is asking about.',
        fields: [
          {
            id: 'control',
            label: 'The control',
            kind: 'choice',
            required: true,
            placeholder: 'Choose the control…',
            options: controlOptions,
          },
          { id: 'period', label: 'For the close of', kind: 'period', initial: LAST_PERIOD },
          {
            id: 'audience',
            label: 'Who is asking',
            kind: 'choice',
            required: true,
            placeholder: 'Choose who is asking…',
            options: (): FieldOption[] => AUDIENCES.map((entry) => ({ value: entry.id, label: entry.label })),
            help: 'A supervisor’s pack contains the other two — and a supervisor will re-derive the figure from the systems rather than read what you assembled.',
          },
        ],
      },
    ],

    agents: [
      {
        capabilityId: 'smart-control-framework',
        reads: 'the control framework, the evidence store, and what was assembled at that close',
        doing: 'assembling what stands behind this control',
        title: 'What stands behind it, and what it costs to show',
        lead: 'Everything a pack contains is already in the estate — what ran, what it read, what it found, who signs. What does not exist is anybody putting it together, which is why most closes have nothing behind them.',
        emptyBecause: 'No control in this estate carries that id, so there is nothing to assemble.',

        answers: ({ answers, estate, period }): AgentAnswer => {
          const controlId = one(answers, 'control')
          const pack = estate.packAssembly(controlId, period)
          if (pack === null) return { found: 'no control by that name', rows: [] }

          const control = controlById(controlId)

          const rows: ResultRow[] = [
            {
              id: `pack:${controlId}`,
              says: `${pack.controlName} over ${pack.attributeName} — ${pack.runs.length} ${pack.runs.length === 1 ? 'check' : 'checks'} at ${periodLabel(period)}: ${pack.passed} passed, ${pack.deviated} deviated, ${pack.notRun} could not run. ${pack.says}`,
              proposal: null,
              notes:
                pack.assembled !== null
                  ? []
                  : [
                      {
                        tone: 'warn',
                        says: 'Nobody assembled a pack for this close.',
                        detail: `Everything in it exists in the record; what is missing is the assembly, which is signed off by ${pack.signedOffBy}. An item you cannot show counts as a deviation rather than as a gap, which is why this is a row and not a footnote.`,
                      },
                    ],
            },
            /*
              The months in the record with nothing assembled at all. It is the
              claim the whole situation rests on — that assembling is the work
              nobody does — and it is counted rather than asserted.
            */
            {
              id: 'unassembled',
              says: `${estate.monthsWithNoEvidence().length} of the closes in this record have no assembled evidence behind any control at all.`,
              standing: 'uncited',
              proposal: null,
              notes: [],
            },
          ]

          return {
            /* Only the outcomes anything actually landed in: *0 deviated, 0 could not run* is the clean pack read as two absences. */
            found: ranAt(pack, period),
            headline: `${regimeLabel(control.regime)} over ${pack.attributeName}, read at ${periodLabel(period)}. For a supervisor this pack is not the deliverable: the inspection team has a right to the systems and derives the figure again itself.`,
            rows,
            hands: handedOn(
              'controls being evidenced',
              [...CLAIMED],
              [
                carrying(control.attributeId, {
                  [CLAIMED[0]]: pack.controlName,
                  [CLAIMED[1]]: pack.attributeName,
                  [CLAIMED[2]]: `${pack.passed} passed · ${pack.deviated} deviated · ${pack.notRun} not run`,
                }),
              ],
            ),
          }
        },
      },

      {
        capabilityId: 'dq-monitoring',
        takesFrom: ['smart-control-framework'],
        reads: 'the checks standing over that element at that close, and what each of them did at each entity',
        doing: 'reading what the checks under this control found',
        title: 'What the checks under it found',
        lead: 'Design and operating effectiveness are different questions: a single walk-through can settle a design, and it can never settle whether the thing ran all year. These are the runs.',
        emptyBecause: 'No check stood over this element at that close, which is itself the finding rather than an absence of one.',

        answers: (given): AgentAnswer => {
          const { estate, period } = given
          const over = evidenced(given)
          const assurance = estate.assuranceOf(over, period)

          const rows: ResultRow[] = over.flatMap((attributeId) =>
            estate.deviationsForAttribute(attributeId, period).map(
              (deviation): ResultRow => ({
                id: `deviation:${deviation.ruleId}:${deviation.entityId}`,
                says: `${attributeById(deviation.attributeId).name} at ${entityById(deviation.entityId).name} — ${deviation.recordsDeviating} of ${deviation.recordsChecked} records deviated, since ${periodLabel(deviation.deviatingSince)}.`,
              /*
                The same four headings the month's own quality check uses, on
                purpose: a deviation is a deviation whichever door somebody came
                through, and a reader who has read one of these tables should
                not have to learn a second shape to read the other.
              */
              cells: [
                attributeById(deviation.attributeId).name,
                entityById(deviation.entityId).name,
                `${deviation.recordsDeviating} of ${deviation.recordsChecked}`,
                periodLabel(deviation.deviatingSince),
              ],
                proposal: null,
                notes: [],
              }),
            ),
          )

          return {
            found:
              assurance.rules === 0
                ? 'no check stood over this at that close, which is itself the finding'
                : `${assurance.rules} ${assurance.rules === 1 ? 'check' : 'checks'} in force, ${
                    assurance.deviations === 0
                      ? 'and nothing deviated at that close'
                      : `${assurance.deviations} ${assurance.deviations === 1 ? 'deviation' : 'deviations'} at that close`
                  }`,
            headline:
              assurance.rules === 0
                ? `Nothing stood over this at ${periodLabel(period)}, so the pack has no runs to show — which is the finding rather than an absence of one.`
                : `${assurance.rules} ${assurance.rules === 1 ? 'check stood' : 'checks stood'} over this at ${periodLabel(period)}, and ${
                    assurance.controls === 0 ? 'no control claims' : `${assurance.controls} ${assurance.controls === 1 ? 'control claims' : 'controls claim'}`
                  } it${
                    assurance.controls === 0
                      ? ''
                      : ` — ${
                          assurance.evidenced === 0
                            ? 'not one of them with a pack actually assembled'
                            : `${assurance.evidenced} of those with a pack actually assembled`
                        }`
                  }.`,
            columns: ['What was checked', 'Where', 'Records', 'Since'],
            rows:
              rows.length > 0
                ? rows
                : [
                    {
                      id: 'nothing-deviated',
                      says: `Nothing under this control deviated at ${periodLabel(period)}. Passing the checks is not evidence that the figure is right: part of any published rule set is deactivated and part is not machine-enforceable.`,
                      /*
                        A CLEAN MONTH TAKES THE SAME COLUMNS AND KEEPS ITS
                        CAVEAT WHERE IT CAN BE SEEN.

                        The row is the good answer, and the sentence beside it
                        is the reason the good answer is not proof — which is
                        the whole argument of this situation and may not go
                        behind a click. So the four cells say the clean month
                        and the caveat moves to the row's own note, which the
                        table prints under the first cell without anybody
                        opening anything.
                      */
                      cells: ['Nothing deviated', 'nowhere', 'none deviated', periodLabel(period)],
                      proposal: null,
                      notes: [
                        {
                          tone: 'plain',
                          says: 'Passing the checks is not evidence that the figure is right.',
                          detail:
                            'Part of any published rule set is deactivated and part is not machine-enforceable, so a month with nothing deviating is a month in which what was checked did not deviate.',
                        },
                      ],
                    },
                  ],
          }
        },
      },

      {
        capabilityId: 'lineage-qa',
        takesFrom: ['smart-control-framework'],
        reads: 'the chain beneath the element this control stands over',
        doing: 'walking back beneath the control',
        title: 'The chain beneath it',
        lead: 'A pack without the chain under it says what was checked and not what was checked *about*. The manual steps are the part nobody can produce today, and they are marked rather than omitted.',
        emptyBecause: 'Nothing was handed to this agent, so there is no chain to walk.',

        runsWhen: {
          only: 'Runs only where the pack has something it cannot show on its own',
          needed: (given) => evidenced(given).length > 0,
          otherwise: () => 'no control was named, so there is nothing to walk beneath.',
        },

        answers: (given): AgentAnswer => {
          const { estate, period } = given

          const rows: ResultRow[] = evidenced(given).map((attributeId) => {
            const walk = estate.walk(lineageNodeId('attribute', attributeId), 'upstream', period)
            const claims = controlsForAttribute(attributeId)

            return {
              id: `beneath:${attributeId}`,
              says: `${attributeById(attributeId).name} — ${walk.steps.length} ${walk.steps.length === 1 ? 'step' : 'steps'} back, ${claims.length} ${claims.length === 1 ? 'control claims' : 'controls claim'} it${
                walk.breaks.length === 0 ? ', and the path reads all the way.' : `, and ${walk.breaks.length} of the steps cannot be read through.`
              }`,
              cells: [
                attributeById(attributeId).name,
                `${walk.steps.length} ${walk.steps.length === 1 ? 'step' : 'steps'} back`,
                `${claims.length} ${claims.length === 1 ? 'control' : 'controls'}`,
                walk.breaks.length === 0 ? 'reads all the way' : `${walk.breaks.length} cannot be read through`,
              ],
              standing: walk.breaks.length === 0 ? undefined : 'uncited',
              proposal: null,
              notes: walk.breaks.map((broken) => ({ tone: 'warn' as const, says: broken.label, detail: broken.says })),
            }
          })

          const broken = rows.filter((row) => row.standing === 'uncited').length

          return {
            found: `${rows.length} ${rows.length === 1 ? 'chain' : 'chains'} walked, ${
              broken === 0 ? 'and every step of them is written down' : `${broken} with a step nobody wrote down`
            }`,
            columns: ['Element', 'How far back', 'Controls claiming it', 'Where it breaks'],
            rows,
          }
        },
      },
    ],
  }),
}

/**
 * What the month's runs under this control did, as a line naming only the
 * outcomes anything landed in.
 *
 * A pack where everything passed is the good pack, and it used to read *13
 * passed, 0 deviated, 0 could not run* — the finding buried between two counts
 * of nothing.
 */
function ranAt(pack: { passed: number; deviated: number; notRun: number }, period: Period): string {
  const said = listOf([
    pack.passed === 0 ? null : `${pack.passed} passed`,
    pack.deviated === 0 ? null : `${pack.deviated} deviated`,
    pack.notRun === 0 ? null : `${pack.notRun} could not run`,
  ])

  return said === '' ? `nothing ran at ${periodLabel(period)}` : `${said} at ${periodLabel(period)}`
}

/** The elements the control being evidenced stands over, out of the parcel. */
function evidenced(given: ChainInput): string[] {
  return given.handed('smart-control-framework').items.map((item) => item.id)
}

/**
 * The three audiences, from §6.7. What each of them changes about the contents
 * is Task 12's; that a supervisor's pack contains the other three, and that a
 * supervisor will not accept an assembled pack at all, is said on the screen
 * today because it is the thing this situation most easily gets wrong.
 */
const AUDIENCES: readonly { id: string; label: string }[] = [
  { id: 'supervisor', label: 'The supervisor' },
  { id: 'internal-audit', label: 'Internal audit' },
  { id: 'model-validation', label: 'Model validation' },
]
