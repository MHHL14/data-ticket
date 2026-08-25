import type { AgentAnswer, FieldOption, ResultRow, Runnable } from '../model/actions'
import type { Estate } from '../derive/withSession'
import { chainRun, handedOn, type ChainInput } from '../model/chain'
import { attributeById, attributes } from '../model/attributes'
import { lineageNodeId } from '../model/nodeIds'
import { periodLabel, type Period } from '../model/periods'
import { termById } from '../model/terms'
import { useCases } from '../model/useCases'
import { LAST_PERIOD, one } from '../actions/shared'
import { carrying, knownBy } from './shared'

/**
 * RECONCILE TWO DATA SETS OR REPORTS — AND RECONCILING IS NOT MAKING EQUAL.
 *
 * `reconciliation → lineage → FRIM & BLDM`. The bridge is built first, then
 * walked back to where the two figures part company, and the mapping agent
 * answers last because the commonest reason two reports disagree is that they
 * are reading one term two ways.
 *
 * **The question is not "do they tie".** The definition in the standard is
 * *comparing items or outcomes and **explaining the differences***, so an
 * intake asking *do they agree* asks the wrong question. The right one is *can
 * you name and quantify every cause*, and the answer is a named bridge with a
 * residual. A justified methodological difference is a **valid ending**, not a
 * failure — and the footnote beside it matters too: banks are not required to
 * hold one data model, only to reconcile the ones they have.
 *
 * **And there is no external specification for this.** Between the two returns
 * everybody wants to tie there is not one validation rule — they were deleted
 * deliberately, because one uses audited figures and the other the most recent
 * ones. This reconciliation is entirely the bank's own control, which is
 * exactly why no tool does it. The screen says so once; §6.6's fourteen axes,
 * the tolerance basis and the first-class *other named driver* are Task 11's.
 */

const PARTED = ['the term', 'where the two part company', 'since when'] as const
const WALKED = ['the term', 'the attribute behind it', 'where the two chains split'] as const

export const reconcileTwoReports: Runnable = {
  id: 'reconcile-two-reports',
  situationId: 'reconcile-two-reports',
  question: 'These two ought to agree. Can I explain, line by line, why they do not?',
  button: 'Reconcile two data sets or reports',
  returns:
    'every term the two share, the ones they read differently, where in the chain they part company, and what would have to be settled to close each difference',

  runs: chainRun({
    exportAs: 'reconciliation',
    knows: knownBy('reconcile-two-reports'),

    asks: [
      {
        id: 'which-two',
        asks: 'Which two',
        why: 'Two consumers of the same estate. What is compared is every term both of them ask for, because a difference nobody looked for is the one that turns up in a submission.',
        fields: [
          {
            id: 'left',
            label: 'Report A',
            kind: 'choice',
            required: true,
            placeholder: 'Choose a report…',
            options: reportOptions,
          },
          {
            id: 'right',
            label: 'Report B',
            kind: 'choice',
            required: true,
            placeholder: 'Choose the other…',
            options: reportOptions,
          },
          {
            id: 'period',
            label: 'Reference period',
            kind: 'period',
            initial: LAST_PERIOD,
            help: 'The close both figures are struck on, and the month the definitions are read at — a reconciliation of two months is not a reconciliation.',
          },
        ],
      },
    ],

    agents: [
      {
        capabilityId: 'reconciliation-explanation',
        reads: 'what both reports ask for, the readings each of them applies, and the chains behind both',
        doing: 'comparing the two, term by term',
        title: 'The bridge, term by term',
        lead: 'Every term both reports ask for, and for each one whether they read it the same way. A difference explained by a method is a valid ending — what is never valid is a difference nobody can name.',
        emptyBecause:
          'These two ask for nothing in common as at that close — or they are the same report — so there is nothing to reconcile between them.',

        answers: ({ answers, estate, period }): AgentAnswer => {
          const left = one(answers, 'left')
          const right = one(answers, 'right')

          /*
            The same report twice ties by construction, and every row would say
            so — sixty-one of them, all agreeing, which reads as a reconciliation
            that came out clean. It is the one comparison this situation cannot
            make, so it says that instead of drawing it.
          */
          if (left === right) {
            return {
              found: 'the same report on both sides',
              headline: 'Both sides name the same report, so every term ties by construction. Two different ones tie for a reason worth reading.',
              rows: [],
            }
          }

          const shared = sharedTerms(estate, left, right, period)

          const compared = shared.map((termId) => ({
            termId,
            /*
              The estate's own reconciliation, taken for exactly this pair. Every
              pair it returns has a divergence in it by construction — two
              readings of one definition tie by construction and are left out —
              so a term that comes back with no pair is a term these two agree
              on, and that is an answer rather than an absence.
            */
            parted:
              estate
                .reconciliationsFor(termId, period)
                .find(
                  (row) =>
                    (row.left.useCaseId === left && row.right.useCaseId === right) ||
                    (row.left.useCaseId === right && row.right.useCaseId === left),
                ) ?? null,
          }))

          const rows: ResultRow[] = compared.map((entry) => ({
            id: `term:${entry.termId}`,
            says:
              entry.parted === null
                ? `${termById(entry.termId).name} — both read it the same way as at ${periodLabel(period)}. It carries no difference into the bridge.`
                : `${termById(entry.termId).name} — they part company in ${entry.parted.divergences[0]!.where}: ${entry.parted.divergences[0]!.says}`,
            /*
              A BRIDGE IS A TABLE, AND IT WAS BEING WRITTEN OUT AS PROSE.

              Every term the two reports share, whether they read it the same
              way, where they part and since when — four columns, and the
              question the whole situation asks is answered by reading down the
              second of them. The divergence's own sentence is not a cell: it is
              an argument about one term and it is where arguments go, on the
              row that opens.
            */
            cells: [
              termById(entry.termId).name,
              entry.parted === null ? 'Both read it the same way' : 'Read two ways',
              entry.parted === null ? 'nowhere' : entry.parted.divergences[0]!.where,
              entry.parted === null || entry.parted.since === null
                ? 'nothing dates it'
                : periodLabel(entry.parted.since),
            ],
            standing: entry.parted === null ? 'ready' : 'decide',
            proposal: null,
            notes: (entry.parted?.divergences ?? []).slice(1).map((divergence) => ({
              tone: 'plain' as const,
              says: `${divergence.atLabel} — ${divergence.says}`,
            })),
          }))

          const parted = compared.filter((entry) => entry.parted !== null)

          /* Two reports agreeing on everything they share is the good ending, and it is not *0 of them read two ways*. */
          const nowhere = `and no validation rule anywhere links these two reports, so this comparison is the bank's own control and nobody else's`

          return {
            found: `${shared.length} shared ${shared.length === 1 ? 'term' : 'terms'}, ${
              parted.length === 0 ? 'and none of them read two ways' : `${parted.length} of them read two ways`
            }`,
            headline:
              shared.length === 0
                ? undefined
                : parted.length === 0
                  ? `${shared.length} terms are asked for by both, and the two read every one of them the same way — ${nowhere}.`
                  : `${shared.length} terms are asked for by both. ${parted.length} of them ${parted.length === 1 ? 'is' : 'are'} read differently — ${nowhere}.`,
            columns: ['Term', 'Do they agree', 'Where they part', 'Since'],
            rows,
            hands: handedOn(
              'terms the two read differently',
              [...PARTED],
              parted.map((entry) =>
                carrying(entry.termId, {
                  [PARTED[0]]: termById(entry.termId).name,
                  [PARTED[1]]: entry.parted!.divergences[0]!.where,
                  [PARTED[2]]: entry.parted!.since === null ? 'nothing dates it' : periodLabel(entry.parted!.since),
                }),
              ),
            ),
          }
        },
      },

      {
        capabilityId: 'lineage-qa',
        takesFrom: ['reconciliation-explanation'],
        reads: 'the chain behind each disputed term, from both ends',
        doing: 'walking back to where the two chains split',
        title: 'Where the two chains split',
        lead: 'A difference in a figure is a difference somewhere in a chain. This is the walk back to the node where the two stop sharing one — which is what turns a number nobody can explain into a cause somebody can price.',
        emptyBecause: 'Nothing was handed to this agent, so there is no chain to walk.',

        runsWhen: {
          only: 'Runs only for the terms the two actually read differently',
          needed: (given) => disputed(given).length > 0,
          otherwise: ({ answers, estate, period }) => {
            const shared = sharedTerms(estate, one(answers, 'left'), one(answers, 'right'), period).length
            return shared === 0
              ? `these two ask for nothing in common at ${periodLabel(period)}, so there is no bridge to walk.`
              : `the two read all ${shared} shared ${shared === 1 ? 'term' : 'terms'} the same way at ${periodLabel(period)}, so there is no bridge to walk.`
          },
        },

        answers: (given): AgentAnswer => {
          const { estate, period } = given

          const rows: ResultRow[] = disputed(given).flatMap((termId) =>
            attributesOfTerm(termId).map((attributeId): ResultRow => {
              const walk = estate.walk(lineageNodeId('attribute', attributeId), 'upstream', period)

              return {
                id: `chain:${attributeId}`,
                says: `${attributeById(attributeId).name} — ${walk.steps.length} ${walk.steps.length === 1 ? 'step' : 'steps'} back${
                  walk.breaks.length === 0 ? ', read all the way' : `, with ${walk.breaks.length} of them unreadable`
                }.`,
                /*
                  AND THE TERM IS A COLUMN, BECAUSE THE ROW HAD LOST IT.

                  These rows are flat-mapped out of the disputed terms, so a
                  block walking two chains behind each of three terms printed
                  six sentences with nothing on any of them saying which term
                  the chain belonged to. A reader could not group them, which is
                  the one thing they are there to be grouped by.
                */
                cells: [
                  termById(termId).name,
                  attributeById(attributeId).name,
                  `${walk.steps.length} ${walk.steps.length === 1 ? 'step' : 'steps'} back`,
                  walk.breaks.length === 0 ? 'reads all the way' : `${walk.breaks.length} unreadable`,
                ],
                standing: walk.breaks.length === 0 ? undefined : 'uncited',
                proposal: null,
                notes: walk.breaks.map((broken) => ({ tone: 'warn' as const, says: broken.label, detail: broken.says })),
              }
            }),
          )

          return {
            found: `${rows.length} ${rows.length === 1 ? 'chain' : 'chains'} walked behind ${disputed(given).length} disputed ${
              disputed(given).length === 1 ? 'term' : 'terms'
            }`,
            columns: ['Term in dispute', 'Attribute', 'How far back', 'Where it breaks'],
            rows,
            hands: handedOn(
              'terms whose chains were walked',
              [...WALKED],
              disputed(given).map((termId) =>
                carrying(termId, {
                  [WALKED[0]]: termById(termId).name,
                  [WALKED[1]]: attributesOfTerm(termId)
                    .map((attributeId) => attributeById(attributeId).name)
                    .join(' · '),
                  [WALKED[2]]: 'walked from both ends at the same close',
                }),
              ),
            ),
          }
        },
      },

      {
        capabilityId: 'frim-bldm-proposal',
        takesFrom: ['lineage-qa'],
        reads: 'the lexicon, and the reading each report applies to the terms in dispute',
        doing: 'reading the two definitions against each other',
        title: 'What would have to be settled',
        lead: 'The commonest reason two reports disagree is that one term is being read two ways, and a bridge that stops at the number leaves that unsaid. Which reading holds is a decision for a person; what this can say is that they differ and since when.',
        emptyBecause: 'The two agree on every term they share, so there is no reading to settle.',

        answers: (given): AgentAnswer => {
          const { estate, period } = given

          const rows: ResultRow[] = disputed(given).map((termId) => {
            const term = termById(termId)

            return {
              id: `settle:${termId}`,
              says: `${term.name} — ${
                estate.approvedAsAt(term, period)
                  ? `the lexicon wording is in force at ${periodLabel(period)} and at least one of these two departs from it.`
                  : `nobody has agreed a wording for it at all, so neither report is departing from anything.`
              }`,
              /*
                Two cells and no more, because there are two facts: the term,
                and whether the lexicon has a wording in force for it at all.
                The block could be left as a sentence at that width; it is a
                table because it is the third block of a chain whose other two
                are, and a reader who has learned to read across should not have
                to change how they read halfway down one answer.
              */
              cells: [
                term.name,
                estate.approvedAsAt(term, period) ? 'In force, and departed from' : 'Nobody has agreed one',
              ],
              standing: 'decide',
              proposal: estate.proposalById(`term-approval:${termId}`, period),
              notes: [],
            }
          })

          return {
            found: rows.length === 0 ? 'no reading left to settle' : `${rows.length} ${rows.length === 1 ? 'reading' : 'readings'} to settle`,
            columns: ['Term', 'The lexicon wording'],
            rows,
          }
        },
      },
    ],
  }),
}

/** The reports both dropdowns offer. The record's own ten. */
function reportOptions(): FieldOption[] {
  return useCases.map((useCase) => ({ value: useCase.id, label: useCase.name }))
}

/**
 * The terms two reports both ask for, as at the period.
 *
 * Through the requirements each of them holds rather than through a list of
 * shared terms kept anywhere: what two consumers have in common is a fact about
 * their demand at a month, and it moves when the demand does.
 */
function sharedTerms(estate: Estate, left: string, right: string, period: Period): string[] {
  const termsOf = (useCaseId: string): Set<string> =>
    new Set(
      estate
        .requirementsForUseCase(useCaseId, period)
        .map((requirement) => attributeById(requirement.attributeId))
        .filter((attribute) => !attribute.orphan)
        .map((attribute) => attribute.termId),
    )

  const ours = termsOf(left)
  return [...termsOf(right)].filter((termId) => ours.has(termId))
}

/** The terms the two read differently, out of the parcel. */
function disputed(given: ChainInput): string[] {
  return given.handed('reconciliation-explanation').items.map((item) => item.id)
}

/** The attributes in the store that carry one term. */
function attributesOfTerm(termId: string): string[] {
  return attributes.filter((attribute) => !attribute.orphan && attribute.termId === termId).map((attribute) => attribute.id)
}
