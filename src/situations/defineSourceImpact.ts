import type { AgentAnswer, FieldOption, ResultRow, Runnable } from '../model/actions'
import { chainRun, handedOn, type ChainInput } from '../model/chain'
import { attributeById } from '../model/attributes'
import { entityById } from '../model/entities'
import { lineageNodeId } from '../model/nodeIds'
import { periodLabel } from '../model/periods'
import { sources } from '../model/sources'
import { LAST_PERIOD, one } from '../actions/shared'
import { carrying, chosenMany, knownBy } from './shared'

/**
 * DEFINE THE IMPACT OF A CHANGING SOURCE — THE CHAIN RUN BACKWARDS.
 *
 * `sourcing impact → lineage → sourcing agreement`. The change starts at the
 * supply and works out who was depending on it, which is the opposite direction
 * from every other situation in the Change group and the reason it is its own
 * situation rather than a variant of one.
 *
 * **The class of change is regulation-driven and is not a severity dial.** A
 * draft technical standard makes *switching where a datum comes from* —
 * internal to external to pooled — material, while more or fresher data out of
 * the same source drops to a lighter category: where it comes from is material,
 * how much of it you use is a notification. Retiring a source is a different
 * regime altogether rather than a heavier version of the same one, and a timing
 * change asks for no impact assessment at all and shows up as a property of the
 * service level. Those consequences are Task 10's; the class is asked here
 * because the chain cannot be read without it.
 *
 * **The threshold is the most honest field of the eight and the environment
 * says so.** Nowhere in data regulation is there a quantitative threshold. What
 * is required is that the threshold exists, is written down, is applied
 * consistently, and that the classification is signed by two people — including
 * when the conclusion is that a criterion does *not* apply. It is registered
 * with the other seven facts only this bank knows, which is where it belongs.
 */

const AFFECTED = ['the attribute', 'why it is affected', 'whether it is regulatory'] as const
const WALKED = ['the attribute', 'how far the path was walked', 'where it breaks'] as const

export const defineSourceImpact: Runnable = {
  id: 'define-source-impact',
  situationId: 'define-source-impact',
  question: 'A source is changing. Who downstream feels it, and what would have to be renegotiated?',
  button: 'Define impact of a changing source',
  returns:
    'the blast radius counted through the graph — attributes, products, data sets and reports — the paths that break, and the supplier arrangements that would have to move',

  runs: chainRun({
    exportAs: 'source-change-impact',
    knows: knownBy('define-source-impact'),

    asks: [
      {
        id: 'which-source',
        asks: 'Which source is changing',
        why: 'The starting point of the walk backwards. Everything below is counted through the graph from here rather than read off a dependency list somebody keeps by hand.',
        fields: [
          {
            id: 'origin',
            label: 'The register',
            kind: 'choice',
            required: true,
            placeholder: 'Choose the register…',
            options: (): FieldOption[] =>
              sources.map((source) => ({
                value: lineageNodeId('source', source.id),
                label: source.name,
                detail: source.recordFor,
              })),
          },
          {
            id: 'class',
            label: 'What kind of change',
            kind: 'choice',
            required: true,
            placeholder: 'Choose the kind…',
            options: (): FieldOption[] => CLASSES.map((entry) => ({ value: entry.id, label: entry.label })),
            help: 'Where it comes from is material; how much of it you use is a notification. Retiring is a different regime rather than a heavier one, and a timing change is a property of the service level.',
          },
          {
            id: 'from',
            label: 'From when',
            kind: 'period',
            initial: LAST_PERIOD,
            help: 'The month the change takes effect, and the month the graph is read at.',
          },
        ],
      },
    ],

    agents: [
      {
        capabilityId: 'impact-of-sourcing-change',
        reads: 'the registrations, the physical model and the graph downstream of this register',
        doing: 'walking the graph forwards from the register',
        title: 'What depends on this register',
        lead: 'The blast radius, counted through the graph rather than read off a list somebody maintains. The regulatory reports are named as such: they are the ones with a submission date attached.',
        emptyBecause:
          'Nothing in the estate is registered against this register as at that month, so nothing depends on it. That is an answer rather than a failure to look.',

        answers: ({ answers, estate, period }): AgentAnswer => {
          const impact = estate.changeImpact(one(answers, 'origin'), period)

          const rows: ResultRow[] = [...impact.attributes, ...impact.products, ...impact.dataSets, ...impact.reports].map(
            (row): ResultRow => ({
              id: `${row.kind}:${row.id}`,
              says: `${row.name} — ${KIND[row.kind]}${row.regulatory ? ', and it is a regulatory obligation' : ''}.`,
              /*
                A HETEROGENEOUS LIST IS THE CASE A TABLE WAS INVENTED FOR.

                Four kinds of thing in one list, and the question a reader
                arrives with is *how far does this reach and how much of it is
                somebody's obligation*. Both are columns; neither is findable by
                reading down a column of sentences that each begin with a
                different name.
              */
              cells: [row.name, KIND_NAMES[row.kind] ?? row.kind, row.regulatory ? 'Regulatory' : 'Not regulatory'],
              standing: row.regulatory ? 'decide' : undefined,
              proposal: null,
              notes: [],
            }),
          )

          return {
            found:
              impact.attributes.length === 0 && impact.reports.length === 0
                ? 'nothing in the estate reads this, so a change to it reaches nothing'
                : `${impact.attributes.length} ${impact.attributes.length === 1 ? 'attribute' : 'attributes'}, ${
                    impact.reports.length === 0
                      ? 'and no report among them'
                      : `${impact.reports.length} ${impact.reports.length === 1 ? 'report' : 'reports'}, ${
                          impact.regulatoryCount === 0
                            ? 'none of them regulatory'
                            : `${impact.regulatoryCount} of them regulatory`
                        }`
                  }`,
            headline: impact.says,
            columns: ['What it reaches', 'What kind of thing', 'Obligation'],
            rows,
            hands: handedOn(
              'attributes this register feeds',
              [...AFFECTED],
              impact.attributes.map((row) =>
                carrying(row.id, {
                  [AFFECTED[0]]: row.name,
                  [AFFECTED[1]]: `Registered against ${impact.originLabel} as at ${periodLabel(period)}.`,
                  [AFFECTED[2]]: impact.regulatoryCount > 0 ? 'it feeds a regulatory report' : 'no regulatory report reads it',
                }),
              ),
            ),
          }
        },
      },

      {
        capabilityId: 'lineage-qa',
        takesFrom: ['impact-of-sourcing-change'],
        reads: 'the chain from each affected attribute forwards, and the places it cannot be read through',
        doing: 'walking each affected attribute downstream',
        title: 'The paths that run through this, and where they break',
        lead: 'A path with an undocumented step in it is a path nobody can explain to somebody outside the department — which is exactly what a source change forces you to do. The breaks are marked rather than smoothed over.',
        emptyBecause: 'Nothing was handed to this agent, so there is no path to walk.',

        /**
         * The third of the three conditions. A register nothing reads has no
         * chain to walk, and walking one anyway would be an expensive way to
         * draw an empty graph.
         */
        runsWhen: {
          only: 'Runs only where something downstream actually depends on this register',
          needed: (given) => affected(given).length > 0,
          otherwise: ({ answers, estate, period }) =>
            `nothing in the estate is registered against ${estate.changeImpact(one(answers, 'origin'), period).originLabel} as at ${periodLabel(period)}, so there is no path to walk.`,
        },

        answers: (given): AgentAnswer => {
          const { estate, period } = given
          const walked = affected(given).map((attributeId) => ({
            attributeId,
            walk: estate.walk(lineageNodeId('attribute', attributeId), 'downstream', period),
          }))

          const rows: ResultRow[] = walked.map((entry) => ({
            id: `walk:${entry.attributeId}`,
            says: `${attributeById(entry.attributeId).name} — ${entry.walk.steps.length} ${entry.walk.steps.length === 1 ? 'step' : 'steps'} downstream, serving ${entry.walk.consumers.length} ${entry.walk.consumers.length === 1 ? 'consumer' : 'consumers'}${
              entry.walk.takingAnExtract.length === 0
                ? ''
                : ` — and ${entry.walk.takingAnExtract.length} more taking an extract nobody models`
            }.`,
            /*
              FOUR COUNTS PER PATH, WHICH IS WHAT A WALK COMES BACK WITH.

              How far it goes, who is at the end of it, how many of those are on
              an extract nobody models, and how much of it cannot be read
              through. The last of those is the one the sentence never said —
              the standing was set from the breaks and the line beside it did
              not mention them — so a reader could see *uncited* against a row
              whose own words gave no count to check it against.
            */
            cells: [
              attributeById(entry.attributeId).name,
              `${entry.walk.steps.length} ${entry.walk.steps.length === 1 ? 'step' : 'steps'}`,
              `${entry.walk.consumers.length} ${entry.walk.consumers.length === 1 ? 'consumer' : 'consumers'}${
                entry.walk.takingAnExtract.length === 0 ? '' : `, ${entry.walk.takingAnExtract.length} on an extract`
              }`,
              entry.walk.breaks.length === 0
                ? 'reads all the way'
                : `${entry.walk.breaks.length} cannot be read through`,
            ],
            standing: entry.walk.breaks.length === 0 ? undefined : 'uncited',
            proposal: null,
            notes: entry.walk.breaks.map((broken) => ({
              tone: 'warn' as const,
              says: broken.label,
              detail: broken.says,
            })),
          }))

          const broken = walked.filter((entry) => entry.walk.breaks.length > 0).length

          return {
            found:
              walked.length === 0
                ? 'nothing reached this agent, so there is no path to walk'
                : `${walked.length} ${walked.length === 1 ? 'path' : 'paths'} walked, ${
                    broken === 0 ? 'and not one of them breaks' : `${broken} of them with a break in them`
                  }`,
            columns: ['Attribute', 'Steps downstream', 'Who is served', 'Where it breaks'],
            rows,
            hands: handedOn(
              'attributes whose path was walked',
              [...WALKED],
              walked.map((entry) =>
                carrying(entry.attributeId, {
                  [WALKED[0]]: attributeById(entry.attributeId).name,
                  [WALKED[1]]: `${entry.walk.steps.length} steps, ${entry.walk.complete ? 'to the end' : 'as far as the depth asked for'}`,
                  [WALKED[2]]:
                    entry.walk.breaks.length === 0
                      ? 'it does not break'
                      : entry.walk.breaks.map((broken) => broken.label).join(' · '),
                }),
              ),
            ),
          }
        },
      },

      {
        capabilityId: 'sourcing-agreement-consistency',
        takesFrom: ['lineage-qa'],
        reads: 'the delivery agreements, the authorised source lists and the feed definitions, per entity you registered',
        doing: 'reading each supplier’s three documents against what is changing',
        title: 'What each supplier arrangement would have to say',
        lead: 'One row per supplier. There is no published notice period for warning a consumer that a source is changing — one precedent says ten working days, and the functional test is better than any number: long enough that they can object before it takes effect.',
        emptyBecause: 'No supplier is in the perimeter you registered, so there is no arrangement to read.',

        answers: (given): AgentAnswer => {
          const { estate, known, period } = given
          const parcel = given.handed('lineage-qa')
          const scope = chosenMany(known, 'legal-entities')

          const rows: ResultRow[] = scope.map((entityId) => {
            const drift = estate.agreementDrift(entityId, period)
            const provided = parcel.items.filter(
              (item) => estate.amendmentFor(item.id, entityId, period, null).changes.length === 0,
            ).length

            return {
              id: `supplier:${entityId}`,
              says: `${entityById(entityId).name} — ${provided} of ${parcel.items.length} affected attributes are already provided for from ${periodLabel(period)}${
                drift.length === 0
                  ? ', and its three documents agree with each other'
                  : `, and its three documents already disagree in ${drift.length} ${drift.length === 1 ? 'place' : 'places'}`
              }.`,
              /*
                One row per supplier, and the two numbers on it are what the
                row is for: how much of the change that supplier already
                provides for, and how far its own three documents have already
                drifted from each other before this change touches them.
              */
              cells: [
                entityById(entityId).name,
                `${provided} of ${parcel.items.length}`,
                drift.length === 0
                  ? 'they agree'
                  : `${drift.length} ${drift.length === 1 ? 'place' : 'places'}`,
              ],
              standing: drift.length === 0 ? undefined : 'decide',
              proposal: null,
              notes:
                drift.length === 0
                  ? []
                  : [
                      {
                        tone: 'warn',
                        says: `${drift.length} ${drift.length === 1 ? 'place where the documents already disagree' : 'places where the documents already disagree'}.`,
                        detail:
                          'Not caused by this change and not fixed by it. Three documents describe one arrangement, are kept by three people, and nothing today compares them.',
                        table: {
                          caption: `Where the documents disagree for ${entityById(entityId).name}`,
                          head: ['What disagrees', 'Between which two records'],
                          rows: drift.map((row) => [row.what, row.between.join(' and ')]),
                        },
                      },
                    ],
            }
          })

          const drifting = scope.filter((entityId) => estate.agreementDrift(entityId, period).length > 0).length

          return {
            found: `${scope.length} supplier ${scope.length === 1 ? 'arrangement' : 'arrangements'} read, ${
              drifting === 0 ? 'and every one of them internally consistent' : `${drifting} already inconsistent`
            }`,
            columns: ['Supplier', 'Already provided for', 'Where its own documents disagree'],
            rows,
          }
        },
      },
    ],
  }),
}

/** The attributes the change reaches, out of the parcel. */
function affected(given: ChainInput): string[] {
  return given.handed('impact-of-sourcing-change').items.map((item) => item.id)
}

const KIND: Record<string, string> = {
  attribute: 'an element this register is the record for',
  'data-product': 'a data product built on it',
  'consumer-data-set': 'a consumer data set drawing on it',
  report: 'a report served through it',
}

/**
 * The same four, named rather than described.
 *
 * A blast radius is a list of four different kinds of thing, and *which kind*
 * is the axis a reader scans it on — so it is a column, and a column holds a
 * name. The sentence above stays because it is the sentence: it says what the
 * relation to this register is, which is what the row is claiming.
 */
const KIND_NAMES: Record<string, string> = {
  attribute: 'Element',
  'data-product': 'Data product',
  'consumer-data-set': 'Consumer data set',
  report: 'Report',
}

/**
 * The five classes of source change, from §6.4.
 *
 * Written out here rather than derived, because they come from a draft
 * technical standard rather than from anything in this estate — and where a
 * list comes from outside, saying so is the point.
 */
const CLASSES: readonly { id: string; label: string }[] = [
  { id: 'another-source', label: 'A different source — internal, external or pooled' },
  { id: 'more-or-fresher', label: 'More, or more recent, out of the same source' },
  { id: 'schema', label: 'A change to the schema' },
  { id: 'timing', label: 'A change to the timing' },
  { id: 'retire', label: 'Retiring the source' },
]
