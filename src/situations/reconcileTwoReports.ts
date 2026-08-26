import type { AgentAnswer, FieldOption, ResultNote, ResultRow, Runnable } from '../model/actions'
import type { Estate } from '../derive/withSession'
import { chainRun, handedOn, type ChainAgent, type ChainInput } from '../model/chain'
import { attributeById } from '../model/attributes'
import { lineageNodeId } from '../model/nodeIds'
import { periodLabel, type Period } from '../model/periods'
import { termById } from '../model/terms'
import { useCases } from '../model/useCases'
import { LAST_PERIOD, many, one } from '../actions/shared'
import { AXES, AXIS_GROUPS, ENDING_SAYS, toleranceFrom, type Bridge, type Tolerance } from '../model/bridge'
import { attributesOfTerm, bridgeFor, closeOf, knownAxes, type TermBridge } from '../derive/reconciliationBridge'
import type { Reconciliation } from '../derive/reconciliation'
import { carrying, chosen, knownBy, population } from './shared'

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
 * exactly why no tool does it. The screen says so once, in the sentence above
 * the table, and nowhere else: a screen that says it twice is arguing with the
 * reader.
 *
 * **What the bridge is made of.** The spine of causes and the arithmetic are in
 * `model/bridge.ts`; the two figures and what each cause is worth are counted
 * in `derive/reconciliationBridge.ts`. What is here is the question a person is
 * asked and the table they read the answer in.
 *
 * Three things about that question are worth reading twice. Each report is
 * struck on **its own** close, read off its cadence, so a monthly return and an
 * annual one asked about at one reference date are compared where they actually
 * stand. The bridge is built out of the causes somebody **expected**, so the
 * residual is the distance between their explanation and the facts rather than
 * a number this environment arranged to be nil. And the tolerance the residual
 * is judged inside comes from the precision this bank declared, which turns a
 * dropdown that looks like a formatting choice into the threshold §9 says it
 * has been all along.
 */

const PARTED = ['the term', 'where the two part company', 'what nothing names yet'] as const
const WALKED = ['the term', 'the attribute behind it', 'where the two chains split'] as const

/**
 * THE BRIDGE ITSELF, AS AN AGENT THAT TAKES ITS TURN — AND IT TAKES THE FIRST
 * OF THREE HERE OR THE ONLY ONE IN A CHAIN OF ONE.
 *
 * Lifted out of the array below and given a name so that the agent list can run
 * it on its own. That door asks the same question this situation asks and gets
 * this same block back; what it does not do is start the two agents after it.
 * See `solo/bridgeTwoReports.ts`, which sets out why the two doors are
 * different and why the block is nevertheless written once.
 *
 * **It is the same object in both places rather than a copy, and that is the
 * whole reason it was moved rather than rewritten.** A bridge is the one
 * artefact in this environment that §8 says *is* the thing the process exists
 * for, so two expressions of one bridge — two tables, two residuals, two
 * readings of what a cause is worth — would be the failure this environment
 * argues against, in the place it would cost the most.
 */
export const theBridge: ChainAgent = {
  capabilityId: 'reconciliation-explanation',
  reads: 'what both reports ask for, the books behind them at each of their own closes, and the readings each of them applies',
  doing: 'comparing the two, term by term',
  /*
    A BRIDGE IS A TABLE, AND IT WAS BEING WRITTEN OUT AS PROSE.

    Whether the two read a term the same way, where they part and since
    when — and the question the whole situation asks is answered by
    reading down the first of them. The divergence's own sentence is not a
    cell: it is an argument about one term and it is where arguments go,
    on the row that opens.
  */
  /*
    THE THREE FIGURES A BRIDGE IS, AND NOTHING ELSE ACROSS THE ROW.

    What the gap is, what somebody's explanation accounts for, and what is
    left. Those are the whole of the answer §6.6 asks for, and the last of
    them is the one the situation exists to produce: a reconciliation that
    comes back *they do not tie* has told nobody anything.

    Where the two part company at the level of meaning is not a cell. It
    is an argument about one term, dated, and it goes where arguments go —
    on the row that opens, beside the bridge itself.
  */
  columns: ['Differs by', 'What names it', 'Residual'],
  title: 'The bridge, term by term',
  lead: 'Two populations, each at its own close, with every cause you expected priced against the gap between them.',
  emptyBecause: 'These two ask for nothing in common at that date, so there is nothing to reconcile between them.',

  answers: ({ answers, estate, known, period }): AgentAnswer => {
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
    const perimeter = population(known)
    /*
      AND A PERIMETER OF NOTHING IS NOT TWO REPORTS THAT AGREE.

      Clear the registered entities and both figures come back nought for
      every term, which every ending below reads as *the two count the
      same population*. They do not count the same population; they count
      no population, and the row's own line knows it — `counts` says *had
      no book inside your perimeter*. Known one function away and thrown
      away at the summary, which is where three of this task's four worst
      findings turned out to live.
    */
    const nobody = perimeter.length === 0

    const expected = knownAxes(many(answers, 'causes'))
    const own = ownCause(answers)
    const tolerance = toleranceOf(answers, known)

    const compared = shared.map((termId) => ({
      termId,
      /*
        The estate's own reconciliation, taken for exactly this pair. Every
        pair it returns has a divergence in it by construction — two
        readings of one definition tie by construction and are left out —
        so a term that comes back with no pair is a term these two agree
        on, and that is an answer rather than an absence.

        It is read alongside the bridge rather than folded into it. Where
        two reports mean different things by a word there is nothing in
        this estate that says what that is worth in records, and a
        divergence entered as a driver of nought would read as a cause
        that turned out not to matter.
      */
      parted: partedFor(estate, left, right, termId, period),
      built: bridgeFor(estate, {
        left,
        right,
        termId,
        period,
        perimeter,
        expected,
        own,
        tolerance,
      }),
    }))

    const rows: ResultRow[] = compared.map((entry) => {
      const { bridge } = entry.built

      return {
        id: `term:${entry.termId}`,
        about: entry.termId,
        says: `${termById(entry.termId).name} — ${counts(entry.built.left)} and ${counts(entry.built.right)}. ${
          nobody
            ? 'Nothing is counted over a perimeter of no entities, so these two figures agreeing says nothing about the two reports.'
            : entry.built.asked
            ? ENDING_SAYS[bridge.ending]
            : `Both ask for it at ${periodLabel(period)}, and neither of them files a return that reaches it — so at the two months these figures are actually struck on there is nothing to compare.`
        }${
          entry.parted === null
            ? ''
            : ` And they do not mean the same thing by it: they part company in ${entry.parted.divergences[0]!.where}.`
        }`,
        cells: [
          nobody ? 'nothing counted'
          : !entry.built.asked ? 'neither asked for it'
          : bridge.difference === 0 ? 'they tie'
          : records(bridge.difference),
          /*
            Nothing to name is not the same as *three causes worth
            nothing*. Where the two already agree there was never anything
            for a cause to account for, and printing the count of what
            somebody ticked over it would credit an explanation to a gap
            that does not exist.
          */
          bridge.difference === 0 ? 'nothing to name'
          : bridge.drivers.length === 0 ? 'nothing you expected'
          : `${bridge.drivers.length} ${bridge.drivers.length === 1 ? 'cause' : 'causes'}, ${records(
              bridge.difference - bridge.residual,
            )}`,
          nobody || !entry.built.asked ? 'nothing to compare' : residualCell(entry.built),
        ],
        /*
          A DIFFERENCE NOBODY CAN NAME RESTS ON NOBODY'S WORDS, WHICH IS
          WHAT *NO CITATION* MEANS.

          And it is the right standing rather than a near one: there is no
          validation rule anywhere between these two, so a remainder here
          is not a rule somebody failed — it is a figure with nothing
          behind it. A term read two ways still needs a person even where
          the populations tie, because that is a decision about meaning
          and no arithmetic settles it.
        */
        standing:
          nobody ? 'decide'
          : bridge.ending === 'unexplained' ? 'uncited'
          : entry.parted !== null ? 'decide'
          /*
            A term both reports ask for that neither of them files at the
            months they are compared at is not a clean row. Somebody asked
            to reconcile it and got no comparison, and what to do about
            that — compare at another date, or accept that these two are
            never comparable on it — is a person's call rather than an
            answer this environment has.
          */
          : !entry.built.asked ? 'decide'
          : 'ready',
        proposal: null,
        notes: [bridgeNote(entry.built), ...divergenceNotes(entry.parted)],
      }
    })

    /*
      FOUR ENDINGS, COUNTED, AND NOT ONE OF THEM COLLAPSED INTO ANOTHER.

      *Every difference is named* said over rows that all tied is a claim
      about work nobody did, and said over rows that fell inside the band
      is a claim the band is doing quietly. They are four different states
      of a reconciliation and the sentence at the top has to be able to
      say which one it came out at.
    */
    const tied = compared.filter((entry) => entry.built.bridge.ending === 'nothing-to-explain').length
    const banded = compared.filter((entry) => entry.built.bridge.ending === 'within-tolerance').length
    const open = compared.filter((entry) => entry.built.bridge.ending === 'unexplained')

    /* Two reports agreeing on everything they share is the good ending, and it is not *0 of them read two ways*. */
    const nowhere = `and no validation rule anywhere links these two reports, so this comparison is the bank's own control and nobody else's`

    const outcome =
      nobody ? 'No entity is registered in your perimeter, so neither of them counts anything and there is nothing to bridge'
      : open.length > 0 ? `${open.length} of them carry a difference nothing you expected names`
      : banded > 0 ? 'Every difference between them is either named or inside the band your declared precision gives'
      : tied === shared.length ? 'The two count the same population for every one of them'
      : 'Every difference between them is named and quantified'

    return {
      found:
        shared.length === 0
          ? 'nothing these two both ask for, so there is nothing to reconcile'
          : nobody
            ? `${shared.length} shared ${shared.length === 1 ? 'term' : 'terms'}, and no entity registered to count any of them over`
            : `${shared.length} shared ${shared.length === 1 ? 'term' : 'terms'}, ${
                open.length === 0
                  ? 'and nothing between them is left unnamed'
                  : `${open.length} of them differing by something nothing names`
              }`,
      headline:
        shared.length === 0
          ? undefined
          : `${shared.length} ${shared.length === 1 ? 'term is' : 'terms are'} asked for by both at ${periodLabel(period)}, and the two are struck on ${closeSays(left, period)} and ${closeSays(right, period)}. ${outcome} — ${nowhere}.`,
      rows,
      hands: handedOn(
        'terms that did not come out clean',
        [...PARTED],
        compared
          .filter((entry) => entry.parted !== null || entry.built.bridge.ending === 'unexplained')
          .map((entry) =>
            carrying(entry.termId, {
              [PARTED[0]]: termById(entry.termId).name,
              [PARTED[1]]:
                entry.parted === null
                  ? 'nowhere the lexicon can see — the two agree on what it means'
                  : entry.parted.divergences[0]!.where,
              [PARTED[2]]:
                entry.built.bridge.residual === 0
                  ? 'nothing — the whole difference is named'
                  : records(entry.built.bridge.residual),
            }),
          ),
      ),
    }
  },
}

export const reconcileTwoReports: Runnable = {
  id: 'reconcile-two-reports',
  situationId: 'reconcile-two-reports',
  question: 'These two ought to agree. Can I explain, line by line, why they do not?',
  button: 'Reconcile two data sets or reports',
  returns:
    'a bridge for every term the two share — what they differ by, what each cause you expected is worth, and what is left over that nothing names',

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
            help: 'The date both are asked about. Each of them is then struck on its own close, read off the cadence it files on — a monthly return and an annual one are never reporting the same month.',
          },
        ],
      },
      {
        id: 'what-you-expect',
        asks: 'What you expect to be behind it',
        why: 'A bridge is your argument, not the tool’s. You say what you believe is at work, the registers put a figure on what they can reach, and what is left over is the residual — which is the number worth having.',
        fields: [
          {
            id: 'causes',
            label: 'Causes you expect',
            kind: 'multi',
            options: causeOptions,
            help: 'Three of them carry a figure here and say underneath what it would be; the rest are named against the difference and leave the residual where it is. And this is a spine rather than a closed list — the supervisor’s own template calls its headings illustrative and says the bank should adapt them, so naming one of your own below is the ordinary path.',
          },
          {
            id: 'otherCause',
            label: 'A cause of your own',
            kind: 'text',
            placeholder: 'Name it…',
          },
          {
            id: 'otherAmount',
            label: 'What it is worth, in records',
            kind: 'number',
            placeholder: 'Leave empty if you cannot size it',
            help: 'Sized or not, it stands in the bridge. Only a figure moves the residual, and this is the one figure in the bridge that is yours rather than the registers’.',
          },
          {
            id: 'tolerance',
            label: 'Tolerance basis',
            kind: 'choice',
            initial: 'declared-precision',
            options: (): FieldOption[] => [
              { value: 'declared-precision', label: 'An interval from the precision you declared' },
              { value: 'exact', label: 'Exact' },
            ],
            help: 'Declaring a finer precision narrows this band. It is a threshold rather than a formatting choice, and answering it upwards manufactures breaks that were always inside it.',
          },
        ],
      },
    ],

    /*
      WHAT ONE ROW OF THIS ANSWER IS ABOUT.

      A term both reports ask for. The reconciliation agent says whether they
      read it the same way, the lineage agent walks the chains behind it, and
      the mapping agent says what the lexicon holds for it — three questions
      about one term, which is one row.
    */
    about: { column: 'Term', name: (id) => termById(id).name },

    agents: [
      theBridge,

      {
        capabilityId: 'lineage-qa',
        takesFrom: ['reconciliation-explanation'],
        reads: 'the chain behind each disputed term, from both ends',
        doing: 'walking back to where the two chains split',
        /*
          How far the walk goes and where it cannot be read through. Which
          attributes carried it is a fan-out under one term rather than a
          dimension of it, so it is counted here and named in the note the row
          opens to.
        */
        columns: ['How far back', 'Where it breaks'],
        title: 'Where the two chains split',
        lead: 'The walk back to the node where the two chains stop sharing one.',
        emptyBecause: 'Nothing was handed to this agent, so there is no chain to walk.',

        runsWhen: {
          only: 'Runs only for the terms that did not come out clean',
          needed: (given) => disputed(given).length > 0,
          otherwise: ({ answers, estate, period }) => {
            const shared = sharedTerms(estate, one(answers, 'left'), one(answers, 'right'), period).length
            return shared === 0
              ? `these two ask for nothing in common at ${periodLabel(period)}, so there is no bridge to walk.`
              : `all ${shared} shared ${shared === 1 ? 'term is' : 'terms are'} read the same way and every difference between them is named, so there is nothing left to trace.`
          },
        },

        answers: (given): AgentAnswer => {
          const { estate, period } = given

          const walked = disputed(given).map((termId) => {
            const chains = attributesOfTerm(termId).map((attributeId) => ({
              attributeId,
              walk: estate.walk(lineageNodeId('attribute', attributeId), 'upstream', period),
            }))

            return {
              termId,
              chains,
              steps: chains.reduce((total, chain) => total + chain.walk.steps.length, 0),
              breaks: chains.flatMap((chain) =>
                chain.walk.breaks.map((broken) => ({ ...broken, attributeId: chain.attributeId })),
              ),
            }
          })

          const rows: ResultRow[] = walked.map((entry) => ({
            id: `chain:${entry.termId}`,
            about: entry.termId,
            says: `${termById(entry.termId).name} — ${entry.chains.length} ${
              entry.chains.length === 1 ? 'chain' : 'chains'
            } behind it and ${entry.steps} ${entry.steps === 1 ? 'step' : 'steps'} in all${
              entry.breaks.length === 0
                ? ', every one of them written down'
                : `, of which ${entry.breaks.length} cannot be read through`
            }.`,
            cells: [
              `${entry.chains.length} ${entry.chains.length === 1 ? 'chain' : 'chains'}, ${entry.steps} ${
                entry.steps === 1 ? 'step' : 'steps'
              }`,
              entry.breaks.length === 0
                ? 'reads all the way'
                : `${entry.breaks.length} cannot be read through`,
            ],
            standing: entry.breaks.length === 0 ? undefined : 'uncited',
            proposal: null,
            /*
              AND THE CHAINS THEMSELVES, IN THE ROW RATHER THAN AS ROWS.

              One term is carried by more than one attribute in the store, so
              this agent's own work is finer than what the chain is about — and
              two rows about one term would leave one of them nowhere to go in a
              table with one row per term. So the count is the cell and the
              walk is the note the row opens to, which is where the chain behind
              a figure has always belonged.
            */
            notes: [
              {
                tone: 'plain' as const,
                says: `${entry.chains.length} ${entry.chains.length === 1 ? 'chain' : 'chains'} behind ${termById(entry.termId).name}.`,
                table: {
                  caption: `The chains behind ${termById(entry.termId).name}`,
                  /* The bridge's supporting material, and it leaves with the bridge. */
                  of: 'Chains behind the loose ends',
                  head: ['Attribute', 'How far back', 'Where it breaks'],
                  rows: entry.chains.map((chain) => [
                    attributeById(chain.attributeId).name,
                    `${chain.walk.steps.length} ${chain.walk.steps.length === 1 ? 'step' : 'steps'} back`,
                    chain.walk.breaks.length === 0
                      ? 'reads all the way'
                      : `${chain.walk.breaks.length} unreadable`,
                  ]),
                },
              },
              ...entry.breaks.map((broken) => ({
                tone: 'warn' as const,
                says: `Cannot be read through ${broken.label}.`,
                detail: broken.says,
              })),
            ],
          }))

          const chains = walked.reduce((total, entry) => total + entry.chains.length, 0)

          return {
            found: `${chains} ${chains === 1 ? 'chain' : 'chains'} walked behind ${walked.length} disputed ${
              walked.length === 1 ? 'term' : 'terms'
            }`,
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
        /*
          One cell, because there is one fact left to add: whether the lexicon
          has a wording in force for this term at all. The block could be a
          sentence at that width; it is a column because the two agents beside
          it are, and a reader who has learned to read across should not have to
          change how they read halfway along one row.
        */
        columns: ['The lexicon wording'],
        title: 'What would have to be settled',
        lead: 'Whether the lexicon holds a wording for each of these, and whether either report departs from it.',
        emptyBecause:
          'The two agree on every term they share and nothing between them is left unnamed, so nothing reached this agent.',

        answers: (given): AgentAnswer => {
          const { answers, estate, period } = given
          const left = one(answers, 'left')
          const right = one(answers, 'right')

          const rows: ResultRow[] = walked(given).map((termId) => {
            const term = termById(termId)
            const inForce = estate.approvedAsAt(term, period)
            /*
              A TERM REACHES THIS AGENT FOR TWO DIFFERENT REASONS NOW.

              Either the two read it differently, which is a reading to settle
              and the thing this agent exists for — or the populations differ by
              something nothing names, which is not a reading at all. Saying
              *at least one of these two departs from the lexicon* about the
              second would be this agent inventing a disagreement to explain a
              number, which is the precise move the whole situation argues
              against.
            */
            const departs = partedFor(estate, left, right, termId, period) !== null

            return {
              id: `settle:${termId}`,
              about: termId,
              says: `${term.name} — ${
                !inForce
                  ? 'nobody has agreed a wording for it at all, so neither report is departing from anything.'
                  : departs
                    ? `the lexicon wording is in force at ${periodLabel(period)} and at least one of these two departs from it.`
                    : `the lexicon wording is in force at ${periodLabel(period)} and neither of these two departs from it, so what separates them is not a matter of meaning.`
              }`,
              cells: [
                !inForce ? 'Nobody has agreed one'
                : departs ? 'In force, and departed from'
                : 'In force, and neither departs',
              ],
              /*
                Nothing to settle where the wording is in force and neither
                report departs from it. Three buttons under a row this agent has
                nothing to propose about would be the environment asking for a
                decision it cannot record.
              */
              standing: inForce && !departs ? undefined : 'decide',
              proposal: inForce && !departs ? null : estate.proposalById(`term-approval:${termId}`, period),
              notes: [],
            }
          })

          const settle = rows.filter((row) => row.standing === 'decide').length

          return {
            found: settle === 0 ? 'no reading left to settle' : `${settle} ${settle === 1 ? 'reading' : 'readings'} to settle`,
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
 * THE SPINE, OFFERED UNDER ITS OWN HEADINGS.
 *
 * The grouped option is what lets a list of twenty causes be chosen from
 * without a widget written for it: the group is the heading, the axis is the
 * option, and the shell has never heard of either. Every one of them carries
 * the line that says what it means, because a person is being asked to commit
 * to a cause and *netting* on its own is a word rather than a question.
 *
 * **Only three of them carry a line, and the line is the point.** Every one of
 * the twenty had its sentence under it, and seventeen of those ended by saying
 * the registers could not size it — seventeen repetitions of one fact, which
 * is what makes repetition look like content and what turned a question into
 * six hundred pixels of chips. What is left underneath is the three the registers actually
 * reach, saying so; the other seventeen are this trade's own vocabulary and
 * read correctly with nothing under them. A reader sees three marked chips and
 * knows before choosing which of their expectations will come back with a
 * figure, which is the thing they would otherwise have found out by running it.
 *
 * The sentence under the field would have been the tidier place for it, and it
 * is written there too — but a field's help does not reach a visitor, by this
 * shell's own decision, so it would have been said where nobody reads.
 */
function causeOptions(): FieldOption[] {
  return AXES.map((axis) => ({
    value: axis.id,
    label: axis.label,
    group: AXIS_GROUPS.find((group) => group.id === axis.group)?.label ?? '',
    ...(axis.uncounted === null ? { detail: `${axis.detail} This one the registers can size.` } : {}),
  }))
}

/** A count of records as this environment prints one, grouped and named. */
function records(count: number): string {
  return `${count.toLocaleString('en-GB')} ${Math.abs(count) === 1 ? 'record' : 'records'}`
}

/**
 * WHAT ONE REPORT COUNTS, AND THE TWO WAYS OF COUNTING NOTHING.
 *
 * The same distinction the quality situation makes between a check that failed
 * and a check that did not run, in the place it costs the most. A report that
 * asked for this term at its own close and found no records is reporting
 * nought; a report that did not ask for it at that close is not reporting
 * anything, and printing *counts 0 records* over the second would put a figure
 * in front of a reader that nobody ever filed.
 */
function counts(at: TermBridge['left']): string {
  /*
    And a third way of counting nothing, which is the record's rather than the
    bank's: an annual return asked about before this record holds a December was
    last struck behind the first month there is. It did not file nought; there
    is nowhere here to read what it filed.
  */
  if (at.close === null) {
    return `the record does not reach back to ${at.useCaseName}'s ${at.cadence.toLowerCase()} close`
  }
  if (at.attributeIds.length === 0) {
    return `${at.useCaseName} did not ask for it at ${periodLabel(at.close)}`
  }
  if (at.entityIds.length === 0) {
    return `${at.useCaseName} had no book inside your perimeter at ${periodLabel(at.close)}`
  }
  return `${at.useCaseName} counts ${records(at.counted)} at ${periodLabel(at.close)}`
}

/** A close as the headline names it, or the fact that the record does not hold one. */
function closeSays(useCaseId: string, period: Period): string {
  const close = closeOf(useCaseId, period)
  return close === null ? 'a close this record does not reach' : periodLabel(close)
}

/**
 * THE ONE CELL THE WHOLE SITUATION IS FOR, AND ITS FOUR READINGS.
 *
 * Two figures that already agreed, a difference wholly named, a remainder
 * inside the band the declared precision gives, and a remainder nothing names.
 * The first two are both a residual of nothing and they mean opposite things
 * about the work — nobody explained anything against somebody explained all of
 * it — so they are never printed the same way.
 */
function residualCell({ bridge }: TermBridge): string {
  switch (bridge.ending) {
    case 'nothing-to-explain':
      return 'nothing to explain'
    case 'explained':
      return 'nil — all of it named'
    case 'within-tolerance':
      return `${records(bridge.residual)}, inside your band`
    default:
      return `${records(bridge.residual)}, named by nothing`
  }
}

/**
 * THE BRIDGE ITSELF, WHICH IS A TABLE AND BELONGS IN THE ROW.
 *
 * §8 says this is one of the three situations where the export **is** the thing
 * the process exists for, rather than a copy of a screen — so what a row opens
 * to has to be the artefact: every cause, what it is worth, and why, with the
 * residual as the last line rather than as a caption. The cause somebody named
 * themselves is marked as theirs, because in a bridge that is the line a
 * reviewer goes to first.
 */
function bridgeNote({ left, right, bridge }: TermBridge): ResultNote {
  const named = bridge.drivers.findIndex((driver) => driver.named === true)

  return {
    tone: 'plain',
    says: heaviest(bridge),
    table: {
      caption: `The bridge, ${records(left.counted)} to ${records(right.counted)}`,
      /*
        Named, so that the file holds one bridge rather than forty-five tables
        nobody can reach without opening forty-five rows. §8 calls this one of
        the three places where the export *is* the thing the process exists for,
        and a bridge that only exists inside a row is a bridge nobody can send.
      */
      of: 'The bridge, cause by cause',
      /*
        The amount last, where an amount goes in a bridge — and where the
        reasoning beside it has the room a sentence needs. Read the other way
        round the figures sat in the middle of the row with the argument
        squeezed into whatever was left, which on a table this table is the
        artefact of is the wrong thing to give away.
      */
      /*
        THE UNIT IN THE HEADING AND THE FIGURE IN THE CELL, WHICH IS THE WHOLE
        OF WHY THIS LEAVES AS A WORKBOOK.

        The amount column read *0 records* down its length. On screen that is a
        cell a person can read; in the file it is a column of text, and a bridge
        whose amounts cannot be summed, sorted or subtracted is a picture of a
        bridge. A unit belongs in a heading — it is the same on every row — and
        the cell belongs to the quantity. §8 puts it plainly: typed numbers and
        real dates are the point.
      */
      head: ['Cause', 'Why', 'What it is worth, in records'],
      rows: [
        ...bridge.drivers.map((driver) => [
          driver.label,
          driver.says,
          driver.amount === null ? '—' : driver.amount.toLocaleString('en-GB'),
        ]),
        /*
          The band, and not the ending. What this bridge ended as is already the
          row's own line two inches above; saying it again here does not read as
          a layout repeating itself, it reads as two findings. What is only
          sayable here is what the residual was judged against.
        */
        ['Residual', bridge.tolerance.says, bridge.residual.toLocaleString('en-GB')],
      ],
      ...(named === -1 ? {} : { mine: named }),
    },
  }
}

/**
 * THE ONE LINE THIS BRIDGE IS WORTH IN THE ROW ITSELF.
 *
 * A note's own line is drawn beside the row's name while the row is shut, so it
 * has to be about *this* term. It said which two reports were being compared
 * and on which closes — true, and identical on all forty-five rows, which is a
 * column repeating its neighbour and makes the repetition look like
 * information. What is worth a line here is which cause is carrying the weight,
 * because that is the thing a reader would otherwise have to open every row to
 * find out.
 */
function heaviest(bridge: Bridge): string {
  if (bridge.ending === 'nothing-to-explain') return 'The two already agree, so there is nothing to name.'

  const carrying = bridge.drivers
    .filter((driver) => driver.amount !== null && driver.amount !== 0)
    .sort((one, other) => Math.abs(other.amount!) - Math.abs(one.amount!))[0]

  if (carrying === undefined) {
    return bridge.drivers.length === 0
      ? 'You named no cause, so nothing here accounts for any of it.'
      : 'Not one of the causes you named accounts for any of it.'
  }

  return carrying.amount! < 0
    ? `${carrying.label} carries ${records(Math.abs(carrying.amount!))} of it, the other way.`
    : `${carrying.label} carries ${records(carrying.amount!)} of it.`
}

/**
 * Where the two mean different things by the word, beside the bridge rather
 * than inside it. All of them, including the first: the row's own line names
 * only *where* they part — in the definition, in the demand, in the chain — and
 * the argument itself is a sentence with a date on it that has nowhere to go in
 * a cell. The first is the loud one and is toned as the conflict it is.
 */
function divergenceNotes(parted: Reconciliation | null): ResultNote[] {
  return (parted?.divergences ?? []).map((divergence, at) => ({
    tone: at === 0 ? ('conflict' as const) : ('plain' as const),
    says: `${divergence.atLabel} — ${divergence.says}`,
    detail:
      divergence.since === null
        ? undefined
        : `It has read this way since ${periodLabel(divergence.since)}.`,
  }))
}

/**
 * The estate's own reconciliation of exactly this pair on one term, or nothing.
 *
 * Read by two agents in this chain, so it is written once: a second expression
 * of *do these two depart from each other* would eventually have the mapping
 * agent settling a reading the bridge above it says nobody departs from.
 */
function partedFor(
  estate: Estate,
  left: string,
  right: string,
  termId: string,
  period: Period,
): Reconciliation | null {
  return (
    estate
      .reconciliationsFor(termId, period)
      .find(
        (row) =>
          (row.left.useCaseId === left && row.right.useCaseId === right) ||
          (row.left.useCaseId === right && row.right.useCaseId === left),
      ) ?? null
  )
}

/**
 * THE CAUSE SOMEBODY NAMED THEMSELVES, WITH OR WITHOUT A FIGURE.
 *
 * A figure that will not parse is no figure rather than nought, and the
 * difference matters: nought is a cause that turned out to account for nothing,
 * and no figure is a cause nobody could size. An empty box is the second.
 */
function ownCause(answers: Readonly<Record<string, string | string[]>>) {
  const label = one(answers, 'otherCause')
  if (label.trim() === '') return null

  const typed = one(answers, 'otherAmount').replace(/[\s,]/g, '')
  const amount = typed === '' ? Number.NaN : Number(typed)

  return { label, amount: Number.isFinite(amount) ? amount : null }
}

/**
 * THE BAND THE RESIDUAL IS JUDGED INSIDE, OUT OF WHAT THIS BANK REGISTERED.
 *
 * §5's *declared precision*, doing the work §9 says it has been doing all
 * along. The person chooses whether the reconciliation is judged exactly or
 * inside an interval; what that interval **is** is not theirs to choose here,
 * because it is the precision they registered, and a band typed beside the
 * figure it is judging would be a tolerance somebody set to fit the answer.
 */
function toleranceOf(
  answers: Readonly<Record<string, string | string[]>>,
  known: Parameters<typeof chosen>[0],
): Tolerance {
  return toleranceFrom(
    one(answers, 'tolerance') === 'exact' ? 'exact' : 'declared-precision',
    chosen(known, 'declared-precision'),
  )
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

/** The terms that did not come out clean, out of the reconciliation agent's parcel. */
function disputed(given: ChainInput): string[] {
  return given.handed('reconciliation-explanation').items.map((item) => item.id)
}

/**
 * AND THE TERMS THE MAPPING AGENT WAS ACTUALLY HANDED, WHICH IS LINEAGE'S
 * PARCEL AND NOT THE ONE TWO STEPS BACK.
 *
 * It declared it takes from lineage and read the reconciliation agent's parcel,
 * which is two different claims about the same chain: nothing read what lineage
 * handed on, so the parcel existed to be drawn rather than to be used, and a
 * term turned down between the second agent and the third reached the third
 * anyway. The handover rule is the whole of what *you decide between them*
 * means, and a declaration that routes around it is the one shape this file is
 * not allowed to have.
 */
function walked(given: ChainInput): string[] {
  return given.handed('lineage-qa').items.map((item) => item.id)
}


