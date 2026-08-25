import type { AgentAnswer, FieldOption, ResultRow, Runnable } from '../model/actions'
import { chainRun, handedOn, type ChainInput } from '../model/chain'
import { attributeById, attributes } from '../model/attributes'
import { controlsForAttribute, regimeLabel, whyNoControlAsAt } from '../model/controls'
import { lineageNodeId } from '../model/nodeIds'
import { periodLabel } from '../model/periods'
import { LAST_PERIOD, many } from '../actions/shared'
import { carrying, knownBy } from './shared'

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
 * and carries its rationale. It is also the thing a supervisor attacks.
 *
 * **What the environment may not claim here.** BCBS 239 uses the word *lineage*
 * exactly zero times; the attribute-level requirement is the ECB's, from 2024.
 * And the ECB defines an *attribute* as metadata about a field rather than as a
 * column of values, so *attribute level* is not straightforwardly *column
 * level*. That ambiguity is in the source and is not smoothed over here.
 *
 * §6.8's own field list — the depth, the level, whether the gaps are included,
 * and the fully specified manual-step dossier no tool produces — is Task 12's.
 */

const PATHS = ['the attribute', 'how far the path reads', 'where it breaks'] as const

export const establishLineage: Runnable = {
  id: 'establish-lineage',
  situationId: 'establish-lineage',
  question: 'Where does every figure in this report come from, and can we show it?',
  button: 'Establish lineage for a report',
  returns:
    'the path behind every element you declared critical, with its breaks marked, the register at the far end of each, and what is watching each step',

  runs: chainRun({
    exportAs: 'lineage-dossier',
    knows: knownBy('establish-lineage'),

    asks: [
      {
        id: 'the-scope',
        asks: 'Which elements, and at which close',
        why: 'The scope is yours to set and nobody publishes a coverage ratio. What you declare critical here decides what this costs, how much it covers and how well it stands up — which is exactly what somebody outside will push on.',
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
            id: 'period',
            label: 'As the definitions stood at',
            kind: 'period',
            initial: LAST_PERIOD,
            help: 'The chain is read with the definitions in force at that close rather than today’s, because a path shown under a later wording is a path nobody walked.',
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
        lead: 'Every step, with the ones nobody wrote down marked as such. The gaps are in the dossier by default: a chain that quietly stops is worse than one that says where it stops.',
        emptyBecause: 'No element was declared critical, so there is no path to walk. That is the scope decision rather than a failure of the walk.',

        answers: ({ answers, estate, period }): AgentAnswer => {
          const walked = many(answers, 'cdes').map((attributeId) => ({
            attributeId,
            walk: estate.walk(lineageNodeId('attribute', attributeId), 'upstream', period),
          }))

          const rows: ResultRow[] = walked.map((entry) => ({
            id: `path:${entry.attributeId}`,
            about: entry.attributeId,
            says: `${attributeById(entry.attributeId).name} — ${entry.walk.steps.length} ${entry.walk.steps.length === 1 ? 'step' : 'steps'} back as the definitions stood at ${periodLabel(period)}${
              entry.walk.breaks.length === 0
                ? ', read all the way to the register it comes from.'
                : `, and ${entry.walk.breaks.length} of them cannot be read through.`
            }`,
            cells: [
              `${entry.walk.steps.length} ${entry.walk.steps.length === 1 ? 'step' : 'steps'} back`,
              entry.walk.complete ? 'to the register it comes from' : 'as far as it could be walked',
              entry.walk.breaks.length === 0
                ? 'reads all the way'
                : `${entry.walk.breaks.length} cannot be read through`,
            ],
            standing: entry.walk.breaks.length === 0 ? undefined : 'uncited',
            proposal: null,
            notes: entry.walk.breaks.map((broken) => ({
              tone: 'warn' as const,
              says: `Cannot be read through ${broken.label}.`,
              detail: broken.says,
            })),
          }))

          const broken = walked.filter((entry) => entry.walk.breaks.length > 0).length

          /* A path that reads all the way is the finding, and *0 of them with a break in them* buries it in a nought. */
          const scopeIsTheAnswer = 'Completeness here is the scope you set, not a percentage anybody publishes.'

          return {
            found:
              walked.length === 0
                ? 'no element was declared critical, so there is no path to walk'
                : `${walked.length} ${walked.length === 1 ? 'path' : 'paths'} walked, ${
                    broken === 0 ? 'and not one of them breaks' : `${broken} of them with a break in them`
                  }`,
            headline:
              walked.length === 0
                ? undefined
                : broken === 0
                  ? `${walked.length} elements declared critical, and every one of their paths reads end to end. ${scopeIsTheAnswer}`
                  : `${walked.length} elements declared critical, ${broken} of whose paths cannot be read end to end. ${scopeIsTheAnswer}`,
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

          const rows: ResultRow[] = over.map((attributeId) => {
            const claims = controlsForAttribute(attributeId)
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
    .sort((left, right) => left.name.localeCompare(right.name))
    .map((attribute) => ({
      value: attribute.id,
      label: attribute.name,
      group: attribute.cde ? 'Already registered as critical' : 'Not registered as critical today',
    }))
}
