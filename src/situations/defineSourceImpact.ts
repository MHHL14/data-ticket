import type { AgentAnswer, FieldOption, ResultRow, Runnable } from '../model/actions'
import { chainRun, handedOn, type ChainInput } from '../model/chain'
import { attributeById } from '../model/attributes'
import { entityById } from '../model/entities'
import { lineageNodeId } from '../model/nodeIds'
import { periodLabel } from '../model/periods'
import { sources } from '../model/sources'
import { LAST_PERIOD, one } from '../actions/shared'
import { SOURCE_CHANGE_CLASSES, classify, type SourceChangeClass } from '../model/sourceChangeClass'
import { carrying, chosenMany, knownBy, registeredThreshold } from './shared'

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
 * service level. The rule itself is in `model/sourceChangeClass.ts`, where it
 * can be printed and argued with; this chain applies it and shows its working.
 *
 * **The threshold is the most honest field of the eight and the environment
 * says so.** Nowhere in data regulation is there a quantitative threshold. What
 * is required is that the threshold exists, is written down, is applied
 * consistently, and that the classification is signed by two people — including
 * when the conclusion is that a criterion does *not* apply. It is registered
 * with the other seven facts only this bank knows, and it is read here: the
 * classification says which of the two levels it was made on, and names the
 * figure this bank set.
 *
 * **Two rules come with it and both are refusals rather than features.** One
 * change may not be cut into smaller pieces so that each piece falls under the
 * line, so a change declared as one part of a larger one is refused rather than
 * classified. And in doubt the higher category holds, which is why the doubt
 * question is asked at all: an environment with no way to say *I am not certain
 * which of these it is* records a guess as a judgement.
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
            options: (): FieldOption[] =>
              SOURCE_CHANGE_CLASSES.map((entry) => ({ value: entry.id, label: entry.label })),
            help: 'Where it comes from is material; how much of it you use is a notification. Retiring is a different regime rather than a heavier one, and a timing change is a property of the service level.',
          },
          {
            id: 'doubt',
            label: 'How sure are you which of those it is',
            kind: 'choice',
            initial: 'certain',
            options: (): FieldOption[] => [
              { value: 'certain', label: 'Certain' },
              { value: 'unsure', label: 'Not certain', detail: 'In doubt, the higher category holds.' },
            ],
            help: 'A question worth asking, because the answer changes the classification: doubt resolves upward rather than downward.',
          },
          {
            id: 'part',
            label: 'Is this the whole change',
            kind: 'choice',
            initial: 'whole',
            options: (): FieldOption[] => [
              { value: 'whole', label: 'The whole change' },
              { value: 'part', label: 'One part of a larger change being classified separately' },
            ],
            help: 'One change may not be cut into smaller pieces so that each piece falls under the threshold. A change declared as a part is refused rather than classified.',
          },
          {
            id: 'from',
            label: 'From when',
            kind: 'period',
            initial: LAST_PERIOD,
            help: 'The month the change takes effect, and the month the graph is read at.',
          },
          {
            id: 'depth',
            label: 'How far downstream to walk',
            kind: 'choice',
            initial: 'all',
            options: (): FieldOption[] => [
              { value: 'direct', label: 'Direct consumers only' },
              { value: 'all', label: 'Everything downstream' },
            ],
            help: 'The lineage agent walks as far as this. Direct consumers is the fast answer; everything downstream is the one a material change needs.',
          },
        ],
      },
    ],

    /*
      WHAT ONE ROW OF THIS ANSWER IS ABOUT.

      An element this register is the record for. The impact agent says what
      each one reaches, the lineage agent walks the path forward from it, and
      the agreement agent says how much of it the suppliers already provide for
      — three questions about one element.

      **Two of the three work at another grain**, and neither is allowed to
      change what the table is about. A blast radius is products and reports, a
      delivery arrangement is per supplier, and both are counted into the
      element's row and named in the note it opens to. A table cannot be about
      three things at once; what it can do is carry all three readings of one.
    */
    about: { column: 'Element', name: (id) => attributeById(id).name },

    agents: [
      {
        capabilityId: 'impact-of-sourcing-change',
        reads: 'the registrations, the physical model and the graph downstream of this register',
        doing: 'walking the graph forwards from the register',
        /*
          HOW FAR EACH ELEMENT REACHES, AND HOW MUCH OF THAT IS SOMEBODY ELSE'S
          OBLIGATION.

          The two questions a reader arrives with. What each thing downstream
          *is* — a product, a consumer data set, a report — is in the list the
          row opens to rather than in a column, because it is a property of the
          things reached and not of the element that reaches them.
        */
        columns: ['What it reaches', 'What is on a deadline'],
        title: 'What depends on this register',
        lead: 'The blast radius, counted through the graph rather than read off a list somebody maintains. The regulatory reports are named as such: they are the ones with a submission date attached.',
        emptyBecause:
          'Nothing in the estate is registered against this register as at that month, so nothing depends on it. That is an answer rather than a failure to look.',

        answers: ({ answers, estate, known, period }): AgentAnswer => {
          const impact = estate.changeImpact(one(answers, 'origin'), period)

          /*
            THE CLASSIFICATION, WHICH IS THIS SITUATION'S OTHER HALF.

            The blast radius answers *who feels it*; the classification answers
            *what regime this falls under*, and the second is the one that
            decides whether anybody has to do anything about the first. Both are
            this agent's, so both are in its block — the radius counted off the
            graph, the regime read off the class, the two answers about how the
            change was framed, and the threshold this bank registered.
          */
          const classification = classify({
            class: askedClass(answers),
            partOfALargerChange: one(answers, 'part') === 'part',
            inDoubt: one(answers, 'doubt') === 'unsure',
            threshold: registeredThreshold(known, 'thresholds'),
          })

          /*
            THE BLAST RADIUS OF ONE ELEMENT RATHER THAN OF THE WHOLE REGISTER.

            The same walk, taken from each element the register is the record
            for. The register's own answer deduplicates the products and reports
            that two of its elements share, so a reader looking down the column
            for the one element that reaches a regulatory return would otherwise
            be reading a figure that belonged to the register as a whole.
          */
          const reached = impact.attributes.map((row) => ({
            row,
            reach: estate.changeImpact(lineageNodeId('attribute', row.id), period),
          }))

          const rows: ResultRow[] = reached.map((entry): ResultRow => {
            const downstream = [...entry.reach.products, ...entry.reach.dataSets, ...entry.reach.reports]
            const onADeadline = entry.reach.reports.filter((report) => report.regulatory)

            return {
              id: `attribute:${entry.row.id}`,
              about: entry.row.id,
              says: `${entry.row.name} — ${KIND['attribute']}, and ${
                downstream.length === 0
                  ? 'nothing downstream reads it'
                  : `${downstream.length} ${downstream.length === 1 ? 'thing' : 'things'} downstream ${downstream.length === 1 ? 'reads' : 'read'} it`
              }.`,
              cells: [
                downstream.length === 0
                  ? 'nothing reads it'
                  : `${downstream.length} ${downstream.length === 1 ? 'thing' : 'things'}`,
                onADeadline.length === 0
                  ? 'nothing on a deadline'
                  : `${onADeadline.length} ${onADeadline.length === 1 ? 'report' : 'reports'}`,
              ],
              standing: onADeadline.length === 0 ? undefined : 'decide',
              proposal: null,
              notes:
                downstream.length === 0
                  ? []
                  : [
                      {
                        tone: onADeadline.length === 0 ? ('plain' as const) : ('warn' as const),
                        says:
                          onADeadline.length === 0
                            ? `${downstream.length} ${downstream.length === 1 ? 'thing reads' : 'things read'} ${entry.row.name.toLowerCase()}, and not one of them is regulatory.`
                            : `${onADeadline.length} of the ${downstream.length} things reading ${entry.row.name.toLowerCase()} ${onADeadline.length === 1 ? 'is' : 'are'} regulatory.`,
                        detail:
                          onADeadline.length === 0
                            ? undefined
                            : 'A regulatory report has a submission date attached, so what moves here moves against a date somebody else set.',
                        table: {
                          caption: `What reads ${entry.row.name}`,
                          head: ['What it reaches', 'What kind of thing', 'Obligation'],
                          rows: downstream.map((row) => [
                            row.name,
                            KIND_NAMES[row.kind] ?? row.kind,
                            row.regulatory ? 'Regulatory' : 'Not regulatory',
                          ]),
                        },
                      },
                    ],
            }
          })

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
            /*
              WHAT DEPENDS ON IT, AND THEN WHAT REGIME THAT PUTS IT UNDER.

              Both halves are this agent's and both belong above its table. The
              radius answers the question the block's own title asks; the
              classification answers whether anybody has to do anything about
              it, and it is five sentences because §6.4 is five sentences —
              which regime, why that one, what follows from it, which of the two
              levels the threshold put it on, and the signature that is owed
              even where nothing else is.
            */
            headline:
              classification.refused !== null
                ? `${impact.says} ${classification.label}. ${classification.because} ${classification.refused} ${classification.ladder} ${classification.fourEyes}`
                : `${impact.says} ${classification.label}. ${classification.because} ${
                    classification.assessmentOwed ? '' : 'No impact assessment is owed. '
                  }${classification.follows} ${classification.ladder} ${classification.fourEyes}`,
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
        /*
          THREE COUNTS PER PATH, WHICH IS WHAT A WALK COMES BACK WITH.

          How far it goes, who is at the end of it — with the ones on an extract
          nobody models counted separately, because they are the ones nothing
          would tell — and how much of it cannot be read through. The last of
          those is the one the sentence never said: the standing was set from
          the breaks and the line beside it did not mention them, so a reader
          could see *no citation* against a row whose own words gave no count to
          check it against.
        */
        /* Short enough to survive a fifteen-per-cent column: at this width the layout breaks a long word mid-word. */
        columns: ['Steps down', 'Who is served', 'Where it breaks'],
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
          const { answers, estate, period } = given
          /*
            HOW FAR THE WALK GOES, WHICH IS A QUESTION AND NOT A CONSTANT.

            §6.4 offers two depths and they are two different products. Direct
            consumers is the answer somebody wants in the first five minutes;
            everything downstream is the one a material change actually needs,
            and it is slower and longer.

            A walk stopped at the first step has to say so, on the row and in
            the line above it, or the shorter answer passes itself off as the
            whole one — which it very nearly did: at *direct consumers* a datum
            came back with eighteen steps against forty-nine and four breaks
            against six, with nothing anywhere saying the walk had been stopped.
          */
          const onlyDirect = one(answers, 'depth') === 'direct'
          const depth = onlyDirect ? 1 : Number.POSITIVE_INFINITY
          const walked = affected(given).map((attributeId) => ({
            attributeId,
            walk: estate.walk(lineageNodeId('attribute', attributeId), 'downstream', period, depth),
          }))

          const rows: ResultRow[] = walked.map((entry) => ({
            id: `walk:${entry.attributeId}`,
            about: entry.attributeId,
            says: `${attributeById(entry.attributeId).name} — ${entry.walk.steps.length} ${entry.walk.steps.length === 1 ? 'step' : 'steps'} downstream, serving ${entry.walk.consumers.length} ${entry.walk.consumers.length === 1 ? 'consumer' : 'consumers'}${
              entry.walk.takingAnExtract.length === 0
                ? ''
                : ` — and ${entry.walk.takingAnExtract.length} more taking an extract nobody models`
            }.${
              entry.walk.complete
                ? ''
                : ' The walk stopped at the direct consumers you asked for, so every count here is what it reached rather than what is there.'
            }`,
            cells: [
              `${entry.walk.steps.length} ${entry.walk.steps.length === 1 ? 'step' : 'steps'}${entry.walk.complete ? '' : ', stopped'}`,
              `${entry.walk.consumers.length} ${entry.walk.consumers.length === 1 ? 'consumer' : 'consumers'}${
                entry.walk.takingAnExtract.length === 0 ? '' : `, ${entry.walk.takingAnExtract.length} on an extract`
              }`,
              entry.walk.breaks.length === 0
                ? 'reads all the way'
                : `${entry.walk.breaks.length} cannot be read through`,
            ],
            standing: entry.walk.breaks.length === 0 ? undefined : 'uncited',
            proposal: null,
            /*
              A BREAK'S OWN NAME IS NOT A FINDING, AND THE ROW PRINTS IT AS ONE.

              The label a break carries is the name of the thing the chain
              cannot be read through — a step, a product, an extract — and shut,
              the row draws every note's line as a flag beside the element's
              name. Four bare names stacked under a row read as a list of
              something rather than as four places a path stops, which is
              exactly what they are.
            */
            notes: entry.walk.breaks.map((broken) => ({
              tone: 'warn' as const,
              says: `Cannot be read through ${broken.label}.`,
              detail: broken.says,
            })),
          }))

          const broken = walked.filter((entry) => entry.walk.breaks.length > 0).length
          const stopped = walked.filter((entry) => !entry.walk.complete).length

          return {
            found:
              walked.length === 0
                ? 'nothing reached this agent, so there is no path to walk'
                : `${walked.length} ${walked.length === 1 ? 'path' : 'paths'} walked${onlyDirect ? ' as far as the direct consumers' : ' to the end'}, ${
                    broken === 0 ? 'and not one of them breaks' : `${broken} of them with a break in them`
                  }`,
            /*
              AND A SHORTENED WALK SAYS SO ABOVE THE TABLE AS WELL AS ON THE ROW.

              Every count under it — steps, consumers, breaks — is a count of
              what the walk reached, and a reader who does not know it stopped
              reads all three as counts of what is there. Drawn only where
              something actually stopped, because a line saying that nought
              paths were shortened is a line about no rows.
            */
            headline:
              stopped === 0
                ? undefined
                : `${stopped} of these ${walked.length} ${stopped === 1 ? 'path was' : 'paths were'} stopped at the direct consumers you asked for, so the steps, the consumers and the breaks below are what the walk reached rather than what is there.`,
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
        /*
          HOW MANY OF THE SUPPLIERS ALREADY PROVIDE FOR THIS ELEMENT.

          The arrangement is per supplier and the table is per element, so the
          count is the cell and the suppliers are named in the note the row
          opens to — with, beside each, how far its own three documents have
          already drifted from each other before this change touches them.
        */
        columns: ['Already supply it'],
        title: 'What each supplier arrangement would have to say',
        lead: 'An arrangement is per supplier, so each element here is read against every one of them. There is no published notice period for warning a consumer that a source is changing — one precedent says ten working days, and the functional test is better than any number: long enough that they can object before it takes effect.',
        emptyBecause: 'No supplier is in the perimeter you registered, so there is no arrangement to read.',

        answers: (given): AgentAnswer => {
          const { estate, known, period } = given
          const parcel = given.handed('lineage-qa')
          const scope = chosenMany(known, 'legal-entities')

          const suppliers = scope.map((entityId) => ({ entityId, drift: estate.agreementDrift(entityId, period) }))

          const rows: ResultRow[] = parcel.items.map((item) => {
            const read = suppliers.map((supplier) => ({
              ...supplier,
              provides: estate.amendmentFor(item.id, supplier.entityId, period, null).changes.length === 0,
            }))
            const provided = read.filter((supplier) => supplier.provides).length

            return {
              id: `arrangement:${item.id}`,
              about: item.id,
              says: `${attributeById(item.id).name} — ${provided} of ${read.length} supplier ${
                read.length === 1 ? 'arrangement' : 'arrangements'
              } already provide for it from ${periodLabel(period)}.`,
              cells: [`${provided} of ${read.length}`],
              standing: provided === read.length ? undefined : 'sourcing',
              proposal: null,
              notes:
                read.length === 0
                  ? []
                  : [
                      {
                        tone: 'plain' as const,
                        says: `${read.length} supplier ${read.length === 1 ? 'arrangement carries' : 'arrangements carry'} ${attributeById(item.id).name.toLowerCase()}.`,
                        table: {
                          caption: `What each supplier says about ${attributeById(item.id).name}`,
                          head: ['Supplier', 'Already provides for it', 'Where its own documents disagree'],
                          rows: read.map((supplier) => [
                            entityById(supplier.entityId).name,
                            supplier.provides ? 'yes' : 'no',
                            supplier.drift.length === 0
                              ? 'they agree'
                              : `${supplier.drift.length} ${supplier.drift.length === 1 ? 'place' : 'places'}`,
                          ]),
                        },
                      },
                    ],
            }
          })

          const drifting = suppliers.filter((supplier) => supplier.drift.length > 0)

          return {
            found: `${scope.length} supplier ${scope.length === 1 ? 'arrangement' : 'arrangements'} read, ${
              drifting.length === 0 ? 'and every one of them internally consistent' : `${drifting.length} already inconsistent`
            }`,
            /*
              AND THE DRIFT IS A FACT ABOUT THE SUPPLIERS RATHER THAN ABOUT ANY
              ELEMENT.

              Three documents describe one arrangement, are kept by three
              people, and nothing today compares them — which is true of a
              supplier whether or not this change touches it. So it is counted
              once over the arrangements read, above the table, rather than
              repeated as the same warning on every row.
            */
            headline:
              scope.length === 0
                ? undefined
                : drifting.length === 0
                  ? `${scope.length} supplier ${scope.length === 1 ? 'arrangement was' : 'arrangements were'} read at ${periodLabel(period)}, and each one's three documents agree with each other.`
                  : `${drifting.length} of the ${scope.length} supplier arrangements already disagree with themselves — ${drifting
                      .map((supplier) => `${entityById(supplier.entityId).name} in ${supplier.drift.length} ${supplier.drift.length === 1 ? 'place' : 'places'}`)
                      .join(' · ')}. Not caused by this change and not fixed by it.`,
            rows,
          }
        },
      },
    ],
  }),
}

/**
 * THE CLASS SOMEBODY CHOSE, CHECKED AGAINST THE FIVE THAT EXIST.
 *
 * A form answer is a string and the classification is a closed set of five; a
 * cast between the two compiles and hands an unknown value straight into a
 * lookup that has no entry for it. It reaches here from an address somebody
 * edited or a link forwarded from a version of this environment with a
 * different list — neither of which is exotic — and the honest answer to both
 * is the heaviest class, because an unrecognised change is exactly the case
 * *in doubt the higher category holds* was written for.
 */
function askedClass(answers: Readonly<Record<string, string | string[]>>): SourceChangeClass {
  const asked = one(answers, 'class')
  return SOURCE_CHANGE_CLASSES.some((entry) => entry.id === asked)
    ? (asked as SourceChangeClass)
    : 'another-source'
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

