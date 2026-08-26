import type { AgentAnswer, FieldOption, ResultNote, ResultRow, Runnable } from '../model/actions'
import { chainRun, handedOn, type ChainInput } from '../model/chain'
import { attributeById, attributes } from '../model/attributes'
import { controlsAsAt, controlsForAttribute, regimeLabel, whyNoControlAsAt } from '../model/controls'
import { dataProductById } from '../model/dataProducts'
import { lineageNodeId } from '../model/nodeIds'
import { periodLabel, type Period } from '../model/periods'
import { requirementsForUseCase } from '../model/requirements'
import { sourceById } from '../model/sources'
import { findTerm } from '../model/terms'
import { transformationById, type StepEndpoint } from '../model/transformations'
import { useCases } from '../model/useCases'
import {
  MANUAL_STEP_DOSSIER_FIELDS,
  dossierFor,
  type ManualStep,
} from '../model/manualStepDossier'
import type { CriticalityRating } from '../model/issueRegister'
import type { Estate } from '../derive/withSession'
import { LAST_PERIOD, many, one, reportOptions } from '../actions/shared'
import { carrying, chainNote, knownBy, registeredRating } from './shared'

/**
 * ESTABLISH LINEAGE FOR A REPORT — AND THE COST BUTTON IS THE FIRST QUESTION.
 *
 * `lineage → golden source → control framework`. Lineage leads, the golden
 * source agent settles where each end of the chain is supposed to start, and
 * the control framework closes it by saying what is watching each step — which
 * is the half of a lineage dossier that makes it evidence rather than a
 * drawing.
 *
 * **"Complete" is a scope boundary and not a percentage.** No supervisor
 * publishes a coverage ratio. The institution sets the scope itself, and the
 * selection of critical data elements is the button that decides cost, coverage
 * and defensibility all three — which is why it is the first step, is required,
 * and **carries its rationale in the same breath**. The rationale is not
 * paperwork: it is the thing a supervisor attacks first, and a selection
 * standing on its own is a selection with nothing behind it.
 *
 * **What the environment may not claim here.** BCBS 239 uses the word *lineage*
 * exactly zero times; the attribute-level requirement is the ECB's, from 2024.
 * And the ECB defines an *attribute* as metadata about a field rather than as a
 * column of values, so *attribute level* is not straightforwardly *column
 * level*. That ambiguity is in the source, it is not smoothed over here, and it
 * is why this dossier draws no distinction between a technical reading and an
 * attribute reading — inventing one would be settling a question the source
 * leaves open.
 *
 * **The period governs which definitions applied then.** A path shown under a
 * later wording is a path nobody walked, so each element carries the definition
 * that was in force at the close being asked about rather than the one in force
 * now.
 *
 * **And the manual-step dossier is the part no tool produces.** §6.8 specifies
 * it fully — appropriateness, criticality, a remediation plan, four eyes, audit
 * trail, overrides, sign-off, and an exit condition, because manual work is
 * treated as temporary. It is built per manual touchpoint on the path, ranked,
 * in `model/manualStepDossier.ts`.
 */

const PATHS = ['the attribute', 'how far the path reads', 'where it breaks'] as const

/**
 * WHAT *ATTRIBUTE LEVEL* MEANS, WHICH THE SOURCE DOES NOT SETTLE.
 *
 * Said above the table rather than offered as a dropdown, and that is a
 * deliberate narrowing of §6.8's field list. Its *Niveau* field offers business
 * · technical · attribute, and this graph holds one chain: the named data
 * element through the products and steps that build it. A term has no upstream
 * of its own here — walking one back reaches a single edge — so a *business*
 * option would draw a one-step chain and call it a business reading, and a
 * *technical* option would draw the same chain the attribute one draws.
 *
 * Three options doing one thing is a control that makes a screen look
 * thorough. What the field was there to surface is the ambiguity itself, and
 * that is a statement rather than a choice: the attribute-level requirement is
 * the ECB's, the ECB defines an attribute as metadata about a field rather than
 * as a column of values, and nothing in the source says whether the path of a
 * named element satisfies a column-level reading. It is not smoothed over and
 * it is not decided here either.
 *
 * §6.8's *Depth* field went the same way and for the same reason. *To the
 * register* is a walk this graph can do. *To the regulation* is not: the
 * lexicon holds a sentence naming a standard rather than a clause anybody can
 * follow, and the register of demand records who asked for an element rather
 * than under which article. Reaching a clause needs the structured policy and
 * regulation index, which is the sixth precondition and is not built — so the
 * option is not offered rather than offered and quietly equivalent to the
 * other.
 */
const ATTRIBUTE_LEVEL_IS_NOT_SETTLED =
  'Attribute level is the ECB’s requirement, and the ECB means metadata about a field rather than a column of values — so this is the path of the named data element, and whether that satisfies a column-level reading is not settled by the source.'


export const establishLineage: Runnable = {
  id: 'establish-lineage',
  situationId: 'establish-lineage',
  question: 'Where does every figure in this report come from, and can we show it?',
  button: 'Establish lineage for a report',
  returns:
    'the path behind every element you declared critical, with its breaks marked, the definition each realised at that close, the dossier for every manual touchpoint on it, and what is watching each step',

  runs: chainRun({
    exportAs: 'lineage-dossier',
    knows: knownBy('establish-lineage'),

    asks: [
      /*
        THE COST BUTTON IS THE FIRST QUESTION, AND IT DOES NOT STAND ALONE.

        §6.8 puts the selection first and required, with the motivation beside
        it, because that is the pair a supervisor attacks: not *is this the
        right list* but *on what basis is this the list*. A selection without
        its grounds is a number somebody will have to defend from memory.
      */
      {
        id: 'the-selection',
        asks: 'What you are declaring critical, and why',
        why: 'The scope is yours to set and nobody publishes a coverage ratio. What you declare critical here decides what this costs, how much it covers and how well it stands up — and the grounds beside it are what somebody outside will push on first.',
        fields: [
          {
            id: 'cdes',
            label: 'The elements you are declaring critical',
            kind: 'multi',
            required: true,
            options: criticalOptions,
            help: 'The cost button of the whole programme. Declaring everything critical is the same as declaring nothing: the dossier stops being producible and the scope stops being defensible.',
          },
          {
            id: 'rationale',
            label: 'Why these and not others',
            kind: 'longtext',
            required: true,
            placeholder: 'The grounds for the boundary you have just drawn…',
            help: 'It is shown back on the dossier. A selection with no stated grounds is the first thing an inspection team pulls at.',
          },
        ],
      },
      {
        id: 'the-reading',
        asks: 'Which report, and how the chain is read',
        why: 'A dossier is for a report, and the close it is read at decides which definitions were in force.',
        fields: [
          {
            id: 'report',
            label: 'The report',
            kind: 'choice',
            required: true,
            placeholder: 'Choose the report…',
            options: reportOptions,
          },
          {
            id: 'period',
            label: 'As the definitions stood at',
            kind: 'period',
            initial: LAST_PERIOD,
            help: 'The chain is read with the definitions in force at that close rather than today’s, because a path shown under a later wording is a path nobody walked.',
          },
          {
            id: 'gaps',
            label: 'Include the gaps',
            kind: 'choice',
            initial: 'include',
            options: (): FieldOption[] => [
              { value: 'include', label: 'Yes — mark every step nobody wrote down' },
              { value: 'leave-out', label: 'No — list only the steps that read' },
            ],
            help: 'On by default. A dossier that leaves its gaps out still says how many it left out, because a chain that quietly stops is worse than one that says where it stops.',
          },
        ],
      },
    ],

    /*
      WHAT ONE ROW OF THIS ANSWER IS ABOUT.

      An element declared critical. The three agents answer three questions
      about the same list — how far its path reads, what is at the far end of
      it, and what stands over it — which is one row with three groups of
      columns rather than three tables of the same elements.
    */
    about: { column: 'Element', name: (id) => attributeById(id).name },

    agents: [
      {
        capabilityId: 'lineage-qa',
        reads: 'the graph behind each element you declared critical, back towards the register it comes from',
        doing: 'walking each element back',
        /*
          THE THREE THINGS A DOSSIER IS CHECKED ON.

          How far the path goes, whether it reached the register at the end of
          it or only ran out, and where it cannot be read through. As a sentence
          per element those three read as one long claim; as columns a reader
          can find the one path that stops short by looking down a strip, which
          is what somebody assembling a dossier for a supervisor is doing.
        */
        columns: ['How far back', 'Where it ends', 'Where it breaks'],
        title: 'The path behind each element',
        lead: `Every step, with the ones nobody wrote down marked as such, the definition each element realised at that close, and the dossier for every manual touchpoint on the way. ${ATTRIBUTE_LEVEL_IS_NOT_SETTLED}`,
        emptyBecause: 'No element was declared critical, so there is no path to walk. That is the scope decision rather than a failure of the walk.',

        answers: ({ answers, estate, known, period }): AgentAnswer => {
          const showGaps = one(answers, 'gaps') !== 'leave-out'
          const rating = registeredRating(known)

          const walked = many(answers, 'cdes').map((attributeId) => ({
            attributeId,
            walk: estate.walk(lineageNodeId('attribute', attributeId), 'upstream', period),
          }))

          const rows: ResultRow[] = walked.map((entry) => {
            const definition = definitionInForce(estate, entry.attributeId, period)

            return {
              id: `path:${entry.attributeId}`,
              about: entry.attributeId,
              says: `${attributeById(entry.attributeId).name} — ${entry.walk.steps.length} ${entry.walk.steps.length === 1 ? 'step' : 'steps'} back as things stood at ${periodLabel(period)}${
                entry.walk.breaks.length === 0
                  ? ', read all the way to the register it comes from.'
                  : `, and ${entry.walk.breaks.length} of them cannot be read through.`
              } ${definition}`,
              cells: [
                `${entry.walk.steps.length} ${entry.walk.steps.length === 1 ? 'step' : 'steps'} back`,
                entry.walk.complete ? 'to the register it comes from' : 'as far as it could be walked',
                entry.walk.breaks.length === 0
                  ? 'reads all the way'
                  : `${entry.walk.breaks.length} cannot be read through`,
              ],
              standing: entry.walk.breaks.length === 0 ? undefined : 'uncited',
              proposal: null,
              notes: [
                ...gapsNotListed(entry.walk.breaks, showGaps),
                /*
                  §8 asks for the chain **plus an ordered-list form**, and §6.8
                  asks for the attribute path from capture to reporting cell. A
                  count of steps was neither. See `chainNote`.
                */
                ...chainNote({
                  walk: entry.walk,
                  of: 'The chain, step by step',
                  beneath: attributeById(entry.attributeId).name,
                  listGaps: showGaps,
                }),
                ...dossierNote(entry.attributeId, entry.walk, rating),
              ],
            }
          })

          const broken = walked.filter((entry) => entry.walk.breaks.length > 0).length
          const outside = leftOutside(one(answers, 'report'), many(answers, 'cdes'), period)

          return {
            found:
              walked.length === 0
                ? 'no element was declared critical, so there is no path to walk'
                : `${walked.length} ${walked.length === 1 ? 'path' : 'paths'} walked, ${
                    broken === 0 ? 'and not one of them breaks' : `${broken} of them with a break in them`
                  }`,
            /*
              THE SCOPE BOUNDARY, WHICH IS THE ANSWER TO *IS IT COMPLETE* AND IS
              NOT A PERCENTAGE.

              What is counted is what the selection leaves outside, because that
              is the decision — and it is a count rather than a ratio on
              purpose: no supervisor publishes a coverage figure, and printing
              one here would invent the very metric §6.8 says does not exist.
              The grounds are shown back beside it, since the two are read
              together or neither is worth reading.
            */
            headline:
              walked.length === 0
                ? undefined
                : `${walked.length} elements declared critical${
                    outside === 0
                      ? ', which is every element this report rests on'
                      : `, leaving ${outside} that this report rests on outside the selection`
                  }. Completeness here is the scope you set, not a percentage anybody publishes.${grounds(answers)}`,
            rows,
            hands: handedOn(
              'elements walked back',
              [...PATHS],
              walked.map((entry) =>
                carrying(entry.attributeId, {
                  [PATHS[0]]: attributeById(entry.attributeId).name,
                  [PATHS[1]]: `${entry.walk.steps.length} steps${entry.walk.complete ? ', to the end' : ', as far as it was walked'}`,
                  [PATHS[2]]:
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
        capabilityId: 'golden-source',
        takesFrom: ['lineage-qa'],
        reads: 'the source registrations standing at that close',
        doing: 'anchoring the far end of each path',
        /*
          Both states of an unanchored path answered in one cell: nothing is
          registered for it, or more than one thing is. A reader looking at a
          dossier wants to know which of the two they are dealing with without
          reading a paragraph per row.
        */
        columns: ['What is at the far end'],
        title: 'What each path is supposed to end in',
        lead: 'A chain is only evidence if both ends are anchored: a reported cell at one end and a register of record at the other. Where nothing is registered, that is what the dossier says — no requirement anywhere obliges a golden source, and one is not invented here.',
        emptyBecause: 'Every path already ends in a register of record, so there is nothing to anchor.',

        /**
         * The condition, evaluated against what the walk actually found. A path
         * that already ends in a registered source is anchored, and asking the
         * cross-domain agent about it would be paying to be told what the graph
         * has already said.
         */
        runsWhen: {
          only: 'Runs only for the paths that do not already end in a register of record',
          needed: (given) => unanchored(given).length > 0,
          otherwise: (given) => {
            const walked = given.handed('lineage-qa').items.length
            return walked === 0
              ? 'no path was walked, so there is no end to anchor.'
              : `all ${walked} ${walked === 1 ? 'path' : 'paths'} already end in a register of record, so both ends are anchored.`
          },
        },

        answers: (given): AgentAnswer => {
          const { estate, period } = given

          const rows: ResultRow[] = unanchored(given).map((attributeId) => {
            const golden = estate.goldenSourceAsAt(attributeId, period)

            return {
              id: `anchor:${attributeId}`,
              about: attributeId,
              says:
                golden.status === 'none'
                  ? `${attributeById(attributeId).name} — no register is the record for it at ${periodLabel(period)}, so this path ends nowhere in particular and the dossier says so.`
                  : `${attributeById(attributeId).name} — ${golden.candidates.length} registers claim it. Two chains lead back to two origins for one figure until somebody settles which.`,
              cells: [
                golden.status === 'none'
                  ? 'nothing is registered for it'
                  : `${golden.candidates.length} registers claim it`,
              ],
              standing: 'conflict',
              proposal: estate.goldenSourceProposal(attributeId, period),
              notes: [],
            }
          })

          return {
            found: `${rows.length} of the paths ${rows.length === 1 ? 'does' : 'do'} not end in a settled register`,
            rows,
            /*
              AND IT HANDS NOTHING ON, BECAUSE NOTHING AFTER IT READS THIS.

              The control framework closes this chain by reading what watches
              each *step*, which is the lineage agent's parcel and not this
              one's. A parcel nobody picks up is a caption with a count on it,
              and `situations.test.ts` refuses one — which is how this came out
              rather than staying in and looking like a handover.
            */
          }
        },
      },

      {
        capabilityId: 'smart-control-framework',
        takesFrom: ['lineage-qa'],
        reads: 'the control framework and the checks standing over each element at that close',
        doing: 'reading what watches each step',
        /*
          Which regimes stand over it, and nothing else — because the *why not*
          is a sentence rather than a value, and a column that is a phrase on
          the rows that have one and a paragraph on the rows that do not is the
          shape this table exists to get away from. It stays on the row's own
          line, which is what a row opens to.
        */
        columns: ['What stands over it'],
        title: 'What is watching each step',
        lead: 'A drawing of a chain is not evidence. What makes it evidence is knowing where the controls sit on it — and where a critical element has nothing standing over it, saying so in the dossier rather than leaving the reader to notice.',
        emptyBecause: 'Nothing was handed to this agent, so there is no step to find a control for.',

        answers: (given): AgentAnswer => {
          const { estate, period } = given
          const over = given.handed('lineage-qa').items.map((item) => item.id)
          const assurance = estate.assuranceOf(over, period)

          /*
            Standing at that close, not standing today. Read off the whole
            register this row could name two frameworks in a dossier drawn as at
            2022 and, in the same sentence, say why nothing stood over it — one
            row contradicting itself, which is the failure `controls.ts` records
            having already fixed once on the screen next door.
          */
          const standing = new Set(controlsAsAt(period).map((control) => control.id))

          const rows: ResultRow[] = over.map((attributeId) => {
            const claims = controlsForAttribute(attributeId).filter((control) => standing.has(control.id))
            const why = whyNoControlAsAt(attributeId, period)

            return {
              id: `watch:${attributeId}`,
              about: attributeId,
              says:
                claims.length === 0
                  ? `${attributeById(attributeId).name} — nothing stands over it. ${why === null ? '' : estate.saysWhyNoControl(why)}`.trim()
                  : `${attributeById(attributeId).name} — ${claims.map((control) => regimeLabel(control.regime)).join(' · ')}.`,
              cells: [
                claims.length === 0
                  ? 'nothing stands over it'
                  : claims.map((control) => regimeLabel(control.regime)).join(' · '),
              ],
              standing: claims.length === 0 ? 'decide' : undefined,
              proposal: null,
              notes: [],
            }
          })

          return {
            found:
              over.length === 0
                ? 'nothing reached this agent, so there is no step to find a control for'
                : assurance.controls === 0
                  ? `nothing stands over these ${over.length} elements at all`
                  : `${assurance.controls} controls over ${over.length} elements, ${
                      assurance.uncovered === 0
                        ? 'and every critical one has something standing over it'
                        : `${assurance.uncovered} critical ones with nothing standing over them`
                    }`,
            headline:
              over.length === 0
                ? undefined
                : assurance.controls === 0
                ? `Nothing stands over these elements at ${periodLabel(period)} at all, so there is no pack to assemble.`
                : assurance.evidenced === 0
                  ? `Not one of the ${assurance.controls} controls over these elements has a pack actually assembled for ${periodLabel(period)}.`
                  : `${assurance.evidenced} of the ${assurance.controls} controls over these elements ${
                      assurance.evidenced === 1 ? 'has' : 'have'
                    } a pack actually assembled for ${periodLabel(period)}.`,
            rows,
          }
        },
      },
    ],
  }),
}

/* ================================================ the definition then, not now */

/**
 * WHICH DEFINITION THIS ELEMENT REALISED AT THAT CLOSE.
 *
 * §6.8 asks for it by name — *which definition each attribute realises* — and
 * the period is what makes it a real question rather than a lookup: a term
 * reworded in 2024 counted a different population before it was reworded, and a
 * dossier printing today's wording over a 2023 close is a dossier describing a
 * path nobody walked.
 */
function definitionInForce(estate: Estate, attributeId: string, period: Period): string {
  const term = findTerm(attributeById(attributeId).termId)
  if (term === null) return 'It realises no term in the lexicon at all, so there is no definition for the dossier to name.'

  /*
    Through the session layer rather than off the term, because a visitor who
    has just approved a rewording has changed what this close realises — and a
    dossier reading the register behind their back would print the wording they
    replaced.
  */
  const wording = estate.definitionAt(term, period)
  return wording === null
    ? `It realises ${term.name}, which had no wording in force at that close.`
    : `It realises ${term.name}, as worded then: “${wording}”`
}

/* ============================================================== the gaps */

/**
 * THE COUNT THAT STAYS WHEN SOMEBODY ASKS FOR THE GAPS NOT TO BE LISTED.
 *
 * §6.8 has the gaps in by default. Turning them off is a real choice with a
 * real consequence and it is allowed to have one, but it may not make the
 * dossier quieter about how much it is not showing: a chain that stops without
 * saying where it stopped is worse than one that says. So the listing goes and
 * the count stays, on the row, where a reader cannot get past it.
 *
 * Only that half. Where the gaps *are* listed they are listed inside the path
 * rather than under it — a warning line per break sat beneath a row whose own
 * sentence had already counted them, the same finding twice, and neither copy
 * said *where* on the path it happened. `chainNote` marks each one at the step
 * it belongs to, which is the one place it is worth anything.
 */
function gapsNotListed(breaks: readonly { label: string; says: string }[], showGaps: boolean): ResultNote[] {
  if (showGaps || breaks.length === 0) return []

  return [
    {
      tone: 'warn',
      says: `${breaks.length} ${breaks.length === 1 ? 'step' : 'steps'} on this path cannot be read through, and this dossier was asked not to list them.`,
      detail:
        'The count stays whatever the setting says. A dossier that left its gaps out silently would be the one thing this environment cannot do, and a supervisor reading it would find them anyway.',
    },
  ]
}

/* =================================================== the manual touchpoints */

/**
 * THE DOSSIER FOR EVERY MANUAL TOUCHPOINT ON THIS PATH.
 *
 * Read off the walk rather than off a list of manual steps in the estate,
 * because *which manual steps sit under this element* is exactly the question
 * the graph answers and a second list would answer it differently. Steps a
 * person does off the platform, in the order the ranking puts them.
 */
function dossierNote(attributeId: string, walk: { steps: readonly { node: { kind: string; modelId: string }; depth: number }[] }, rating: CriticalityRating): ResultNote[] {
  const manual: ManualStep[] = walk.steps
    .filter((step) => step.node.kind === 'transformation')
    .map((step) => ({ step, transformation: transformationById(step.node.modelId) }))
    .filter((found) => found.transformation.where === 'outside-platform')
    .map(({ step, transformation }) => ({
      id: transformation.id,
      name: transformation.name,
      documented: transformation.documented,
      inputs: transformation.inputs.map(endpointName),
      output: endpointName(transformation.output),
      depth: step.depth,
      rating: attributeById(attributeId).cde ? rating : 'not rated',
      critical: attributeById(attributeId).cde,
    }))

  if (manual.length === 0) return []

  const ranked = dossierFor(manual)

  return [
    {
      tone: 'warn',
      says: `${ranked.length} manual ${ranked.length === 1 ? 'touchpoint' : 'touchpoints'} on this path, ${saidOf(
        ranked.filter((entry) => !entry.step.documented).length,
        ranked.length,
      )}.`,
      detail:
        'Manual work is treated as temporary, which is why every row below carries an exit condition rather than a monitoring frequency. Nothing produces this dossier today, in any bank: it is assembled by asking the people who do the work.',
      table: {
        caption: `The manual steps under ${attributeById(attributeId).name}, ranked by relevance and then by how tangled they are`,
        /*
          §6.8 counts the manual-step dossier among the things lineage must hold
          to be demonstrable, and it is the one of them no tool anywhere
          produces. It leaves with the chain rather than staying inside a row.
        */
        of: 'The manual step dossier',
        head: [...MANUAL_STEP_DOSSIER_FIELDS],
        rows: ranked.map((entry) => [...entry.cells]),
      },
    },
  ]
}

/**
 * How many of them nobody wrote down, in a clause that reads at one as well as
 * at four. *1 of them written down nowhere* against one touchpoint is the shape
 * this environment has already been caught by twice.
 */
function saidOf(undocumented: number, all: number): string {
  if (undocumented === 0) return all === 1 ? 'and it is written up' : 'and every one of them is written up'
  if (all === 1) return 'and nobody wrote it down'
  if (undocumented === all) return 'and not one of them is written down'
  return `${undocumented} of them written down nowhere`
}

function endpointName(endpoint: StepEndpoint): string {
  return endpoint.kind === 'source' ? sourceById(endpoint.id).name : dataProductById(endpoint.id).name
}

/* ============================================================ the options */

/**
 * The elements the record already treats as critical, offered first.
 *
 * Offered rather than decided: the whole point of this field is that the
 * selection is the bank's, and a list that only offered what is already
 * registered as critical would be the environment making the scope decision it
 * has just said nobody can compute.
 */
function criticalOptions(): FieldOption[] {
  return [...attributes]
    .filter((attribute) => !attribute.orphan)
    /*
      The ones the record already treats as critical first, then everything
      else. Sorted on the name alone the two groups interleave by first letter,
      which puts a hundred and forty chips nobody registered above the twelve
      that are the obvious starting point — and a selection screen whose default
      answer is off the bottom of the list is a selection screen arguing for
      declaring nothing.
    */
    .sort(
      (left, right) =>
        Number(right.cde) - Number(left.cde) || left.name.localeCompare(right.name),
    )
    .map((attribute) => ({
      value: attribute.id,
      label: attribute.name,
      group: attribute.cde ? 'Already registered as critical' : 'Not registered as critical today',
    }))
}

/* =========================================================== the boundary */

/** How many of the elements this report rests on the selection leaves outside it. */
function leftOutside(useCaseId: string, declared: readonly string[], period: Period): number {
  if (!useCases.some((useCase) => useCase.id === useCaseId)) return 0
  const chosenSet = new Set(declared)
  const rests = new Set(requirementsForUseCase(useCaseId, period).map((requirement) => requirement.attributeId))
  return [...rests].filter((attributeId) => !chosenSet.has(attributeId)).length
}

/** The grounds, shown back — or nothing at all where somebody supplied none. */
function grounds(answers: Readonly<Record<string, string | string[]>>): string {
  const said = one(answers, 'rationale').trim()
  return said === '' ? '' : ` Your grounds: “${said}”`
}

/**
 * The paths whose far end is not a settled register.
 *
 * Read off the parcel and the registrations together, because that is the
 * condition itself: what makes a path need this agent is that the graph could
 * not say where it starts.
 */
function unanchored(given: ChainInput): string[] {
  return given
    .handed('lineage-qa')
    .items.map((item) => item.id)
    .filter((attributeId) => given.estate.goldenSourceAsAt(attributeId, given.period).status !== 'registered')
}
