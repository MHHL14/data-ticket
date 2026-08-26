import type { AgentAnswer, FieldOption, ResultRow, Runnable } from '../model/actions'
import { chainRun, handedOn, type ChainInput } from '../model/chain'
import { attributeById } from '../model/attributes'
import { PASSING_IS_NOT_PROOF, dqRules, ruleById, rulesAsAt, rulesForAttributeAsAt } from '../model/dqRules'
import { notRunIn } from '../model/dqRuns'
import { costOfLeavingOpen } from '../model/conservatism'
import { deliversIn, entities, entityById } from '../model/entities'
import { lineageNodeId } from '../model/nodeIds'
import { periodLabel, type Period } from '../model/periods'
import type { QualitySummary } from '../derive/quality'
import type { Estate } from '../derive/withSession'
import { LAST_PERIOD, listOf, one } from '../actions/shared'
import { carrying, chosenMany, knownBy } from './shared'

/**
 * PERFORM A DATA QUALITY CHECK — THE ONE THE MONTHLY CYCLE ASKS.
 *
 * `DQ monitoring → DQ Generator → lineage`. Monitoring finds what moved, the
 * generator says whether a rule already covers it, and lineage answers the
 * question a failed check always raises next: where did this figure come from.
 *
 * **Two things the model has to be hard about.** The rule set of today applied
 * to an old month gives an **untrue** picture, because rules were written over
 * time — so the checks read at a period are the ones that were in force at that
 * period. And an entity that was not delivering reports **not run**, never
 * *failed*: a book that was not there did not fail a check.
 *
 * **Lineage asks for nothing.** §6.5 says it in as many words: it comes into
 * motion the moment a check falls, and picks up the attribute that fell. That
 * is the third of this environment's real waiting conditions and the one whose
 * sentence is the design's own — a close where everything passed leaves the
 * lineage agent standing down, saying how many checks ran and that none of them
 * fell.
 *
 * **What an unresolved deviation costs is capital, not effort.** A deviation
 * left open is to be addressed *"by an additional margin of conservatism"* in
 * the risk quantification. That consequence sits against the decision, on the
 * row, naming the quantifications the datum actually reaches — and saying
 * plainly that nothing here sizes the margin, because there is no capital model
 * in this environment and inventing a figure for one would be the single thing
 * it may never do. See `model/conservatism.ts`.
 *
 * **And the three kinds of row are three different claims.** A check that fell.
 * A check that had nothing to read, because no register delivers the datum. And
 * a book that was not there at all — which did not fail, did not pass, and did
 * not run. The third is the one a screen gets wrong by rounding, and getting it
 * wrong puts invented failure in front of a reader.
 */

const FELL = ['the attribute that fell', 'the check that fell', 'how large the deviation is'] as const

/**
 * WHAT ONE ROW OF THIS ANSWER IS ABOUT, AND ITS NAME.
 *
 * A break: one check, at one entity, at one close. §6.5 is explicit that this
 * is the thing a person decides about — *a deviation gets a decision: correct
 * it, ask for it again, or accept it with a reason* — so it is what the table
 * has one row of, and the two agents after monitoring answer about the same
 * breaks rather than about the attributes behind them.
 *
 * The id is written and read in one place, on the rule `model/nodeIds.ts`
 * follows: a rule id carries a colon of its own, so the parts are joined with a
 * character neither an id nor an entity contains, and a break is named by
 * looking its two halves up rather than by carrying a label around.
 */
type BreakKind = 'fell' | 'not-run' | 'not-live'

function breakId(kind: BreakKind, ruleId: string, entityId: string): string {
  return `${kind}|${ruleId}|${entityId}`
}

/**
 * AND THE CHECK IS PART OF THE NAME, BECAUSE MORE THAN ONE STANDS OVER A DATUM.
 *
 * Four checks guard days past due, so two of them falling at one entity in one
 * month are two breaks — and named by the datum and the entity alone they were
 * two rows with the same name, one above the other, differing in a figure. The
 * category is what tells them apart in the words somebody would use: the
 * completeness check and the timeliness check on the same book.
 */
function nameOfBreak(id: string): string {
  const [kind = '', ruleId = '', entityId = ''] = id.split('|')

  /*
    THE BOOK THAT WAS NOT THERE IS ONE ROW, NOT FORTY.

    A book that had not onboarded did not run any of the checks in force that
    month, and drawing one row per check would put forty identical lines in
    front of a reader whose whole content is a single fact about the entity. So
    it is named by the entity, and how many checks were standing that month is a
    figure in its cells.
  */
  if (kind === 'not-live') return entityById(entityId).name

  const rule = ruleById(ruleId)
  return `${attributeById(rule.attributeId).name} at ${entityById(entityId).name} — ${rule.category}`
}

/**
 * The attribute a break is on, which is what the two agents after monitoring
 * read. Empty on the row about a book that was not there: that row is about an
 * entity rather than about a datum, and nothing downstream is handed it.
 */
function attributeOfBreak(id: string): string {
  const ruleId = id.split('|')[1] ?? ''
  return ruleId === '' ? '' : ruleById(ruleId).attributeId
}

/**
 * THE MONTH'S BREAKS, READ ONCE.
 *
 * The monitoring agent reads them to report them, and the two agents after it
 * read them again to answer about the same rows — because the table has one row
 * per break and their own work is per attribute, which is coarser. Written here
 * so that the three of them cannot come to disagree about which breaks the
 * month had: what varies between them is the parcel they filter it by, which is
 * exactly what a decision between two agents is allowed to change.
 */
function theMonthsBreaks(given: ChainInput) {
  const scope = chosenMany(given.known, 'legal-entities')
  const inScope = (entityId: string) => scope.length === 0 || scope.includes(entityId)
  /*
    AND A PERIMETER OF NOTHING WIDENS BACK HERE AND NOT IN THE RECONCILIATION,
    WHICH IS ONE REGISTERED FACT READ TWO WAYS.

    `situations/shared.ts` argues the opposite case in as many words — *widening
    back to the estate would be the same lie in a quieter place* — and it is
    right about a coverage figure, which is an answer about a population. A
    month's checks are not: they either ran or they did not, at books that exist
    whether or not anybody registered a perimeter, and answering *nothing ran*
    over a bank whose checks demonstrably ran would be the quieter lie in the
    other direction.
  */
  const everywhere = scope.length === 0 ? entities.map((entity) => entity.id) : scope

  /*
    THE RULE SET OF THAT CLOSE, AND NOT THE ONE THE BOOK HOLDS TODAY.

    §6.5's first hard claim, and it is read here so that every count below is
    read off one set. The runs the estate holds were generated against the rules
    in force at each month, so the deviations were always right; what was not
    right was everything derived beside them — how many checks a book that was
    not there did not run, and the sentence at the top saying which rule set the
    close was judged against. Applying today's thirty-one extra checks to
    January 2023 would fail a month against a standard nobody had written.
  */
  const inForce = rulesAsAt(given.period)

  return {
    /** What the bank registered, which is empty where it registered none. */
    scope,
    /** Every entity this run is about: the registered perimeter, or the estate where none is. */
    population: everywhere,
    inForce,
    writtenSince: dqRules.length - inForce.length,
    /*
      A BOOK THAT WAS NOT THERE, WHICH IS NEITHER A PASS NOR A FAILURE.

      An entity inside the perimeter that had not onboarded by that close ran
      nothing at all. It is not in the estate's runs — there was nothing to
      generate a run from — so without this it is not on the screen either, and
      a reader looking at five books they registered would count four and be
      told nothing about the fifth. Reported as *not run*, never as *failed*.
    */
    notLive: everywhere.filter((entityId) => !deliversIn(entityById(entityId), given.period)),
    deviations: given.estate.openDeviations(given.period).filter((deviation) => inScope(deviation.entityId)),
    /*
      AND A CHECK THAT COULD NOT RUN IS NOT A CHECK THAT FAILED.

      §6.5 is hard about this and it is the sort of thing a screen gets wrong by
      rounding: an entity that was not delivering that month did not fail its
      checks, it did not run them. They are a different reading rather than a
      lower severity, which is why the control offers *what deviated* against
      *what deviated and what could not run* rather than a slider.
    */
    missed:
      one(given.answers, 'floor') === 'all'
        ? notRunIn(given.period).filter((run) => inScope(run.entityId))
        : [],
  }
}

export const performAQualityCheck: Runnable = {
  id: 'perform-a-quality-check',
  situationId: 'perform-a-quality-check',
  question: 'Did the data hold this month, and what fell?',
  button: 'Perform a data quality check',
  returns:
    'what ran, what fell and what could not run at that close, whether a rule already covers each break, what leaving one open costs in capital, and the chain behind every attribute that fell',

  runs: chainRun({
    exportAs: 'quality-check',
    knows: knownBy('perform-a-quality-check'),

    asks: [
      {
        id: 'which-close',
        asks: 'Which close',
        why: 'The checks are read as they stood at that month. Applying today’s rule set to an old close gives a picture that is untrue rather than merely stale.',
        fields: [
          {
            id: 'period',
            label: 'Reading the close of',
            kind: 'period',
            initial: LAST_PERIOD,
          },
          {
            id: 'floor',
            label: 'Severity floor',
            kind: 'choice',
            initial: 'errors',
            options: (): FieldOption[] => [
              { value: 'errors', label: 'Only what deviated' },
              { value: 'all', label: 'What deviated, and what could not run' },
            ],
            help: 'A check that could not run is not a check that failed — the second reading includes both and says which is which.',
          },
        ],
      },
    ],

    about: { column: 'The check', name: nameOfBreak },

    agents: [
      {
        capabilityId: 'dq-monitoring',
        reads: 'the checks that were in force at that close, and what each of them did at each entity',
        doing: 'reading the month’s runs',
        /*
          THE THREE THINGS A BREAK HAS BEYOND ITS OWN NAME, AND THE TWO KINDS OF
          ROW SHARE THEM.

          What it is, how much of the book it fell on, and since when. A month
          of checks over six books is the longest list in this environment and
          the one where a sentence per row costs most — and the row that *could
          not run* answers the same questions with a different answer to each,
          so it takes the same columns rather than a table of its own. A book
          that was not delivering did not fail its checks; putting the two side
          by side under one set of headings is what makes the difference legible
          instead of rhetorical.
        */
        columns: ['What happened', 'Records', 'Since'],
        title: 'What ran, and what fell',
        lead: 'One row per break, with how long it has been breaking — and one row per book that was not there at all.',
        emptyBecause: `Every check in force at that close passed at every entity that was delivering. Nothing fell. ${PASSING_IS_NOT_PROOF}`,

        answers: (given): AgentAnswer => {
          const { estate, period } = given
          const { scope, population, deviations, missed, notLive, inForce, writtenSince } = theMonthsBreaks(given)
          /*
            THE MONTH'S RUNS, OVER THE PERIMETER THIS BANK REGISTERED.

            Which is what makes the block above more than a form: clear an
            entity out of it and the month's breaks at that entity stop being
            this run's business. The rows already narrowed; the summary over
            them did not — it came from `qualityAsAt`, which is the whole estate
            — so the line said how many checks ran everywhere above a table
            listing what fell in two entities. One population, counted once, and
            an entity that was not asked about is not in either half.
          */
          const summary = summarised(estate, population, period, inForce.length)

          const rows: ResultRow[] = deviations.map((deviation) => ({
            id: breakId('fell', deviation.ruleId, deviation.entityId),
            about: breakId('fell', deviation.ruleId, deviation.entityId),
            says: `${attributeById(deviation.attributeId).name} at ${entityById(deviation.entityId).name} — ${deviation.recordsDeviating.toLocaleString('en-GB')} of ${deviation.recordsChecked.toLocaleString('en-GB')} records, ${
              deviation.deviatingSince === period
                ? 'and this is the first month it has done so'
                : `and it has been doing so since ${periodLabel(deviation.deviatingSince)}`
            }.`,
            cells: [
              'it deviated',
              `${deviation.recordsDeviating.toLocaleString('en-GB')} of ${deviation.recordsChecked.toLocaleString('en-GB')}`,
              deviation.deviatingSince === period ? 'this month, for the first time' : periodLabel(deviation.deviatingSince),
            ],
            /*
              SAID RATHER THAN LEFT TO BE DERIVED, BECAUSE THE TWO READINGS PART
              COMPANY HERE.

              A row's standing derives to *needs a decision* from the proposal
              alone, which is right; but whether the agent is **content** with
              the row — the question a bulk sentence turns on — is what it said
              beyond proposing. A check that fell is this agent saying something
              is wrong, and §6.5 gives it a decision of its own: correct it, ask
              for the delivery again, or accept it with a reason. So no sentence
              at the top of this table may ever sweep a break, and the way to
              make that true is to say it here.
            */
            standing: 'decide',
            proposal: estate.deviationProposalById(estate.deviationId(deviation), period),
            /*
              WHAT LEAVING IT OPEN COSTS, AGAINST THE DECISION RATHER THAN
              ANYWHERE ELSE.

              A deviation reported as a task has told a reader it costs an
              afternoon. The same deviation reported against the returns it
              feeds has told them it costs capital every quarter it stays open,
              which is true and is the reason to settle it today. It is a note
              rather than a cell because it names the quantifications it reaches
              — a list, at whatever length that list turns out to be — and a
              cell holding a list is a card wearing a table's markup.
            */
            notes: [{ tone: 'warn' as const, ...cost(deviation) }],
          }))

          const couldNotRun: ResultRow[] = missed.map((run) => ({
            id: breakId('not-run', run.ruleId, run.entityId),
            about: breakId('not-run', run.ruleId, run.entityId),
            says: `${attributeById(ruleById(run.ruleId).attributeId).name} at ${entityById(run.entityId).name} — did not run. ${run.note}`,
            /* And no month under *Since*: a check that has never had anything to read did not start doing so in June. */
            cells: ['it did not run', 'nothing was checked', 'it never has'],
            /*
              It needs somebody rather than being ready, and it is not a
              deviation: a book that was not there did not fail anything.
            */
            standing: 'decide',
            proposal: null,
            notes: [],
          }))

          /*
            AND THE BOOKS THAT WERE NOT THERE, ONE ROW EACH.

            Not one row per check, because the whole content of forty of them
            would be the same single fact about the entity. What each row
            carries instead is how many checks were standing that month — which
            is the size of what is unanswered for that book, and the figure a
            reader needs to know how much of the close is missing rather than
            merely that some of it is.
          */
          const notThere: ResultRow[] = (one(given.answers, 'floor') === 'all' ? notLive : []).map(
            (entityId) => ({
              id: breakId('not-live', '', entityId),
              about: breakId('not-live', '', entityId),
              says: `${entityById(entityId).name} was not delivering at ${periodLabel(period)}, so not one of the ${inForce.length} checks in force could read anything at it. It did not fail them — it did not run them.`,
              cells: [
                'it did not run',
                `nothing was checked, of ${inForce.length}`,
                `it began delivering in ${periodLabel(entityById(entityId).onboardedAt)}`,
              ],
              /*
                It needs somebody, and what it needs is a judgement about the
                perimeter rather than about a book: an entity registered as in
                scope that was not delivering is either the perimeter being
                wrong for this close or a close somebody cannot report on.
              */
              standing: 'decide',
              proposal: null,
              notes: [],
            }),
          )

          /*
            THE CLEAN MONTH IS AN ANSWER, AND IT IS NOT THREE NOUGHTS.

            *N checks ran, 0 deviated, 0 could not run* is the good month
            written as two counts of nothing, and it reads as though the line
            had been generated rather than said. Each of the three is left out
            where it is empty, and where everything is empty the sentence says
            the one thing that is true instead.
          */
          const ran = listOf([
            summary.checked === 0 ? 'no check ran' : `${summary.checked} ${summary.checked === 1 ? 'check' : 'checks'} ran`,
            summary.deviated === 0 ? null : `${summary.deviated} deviated`,
            summary.notRun === 0 ? null : `${summary.notRun} could not run`,
          ])

          /*
            A CHECK CAN FAIL TO RUN FOR TWO DIFFERENT REASONS, AND ONE CAUSE WAS
            BEING PUT AGAINST BOTH.

            *N could not run — an entity that was not delivering did not fail,
            it did not run* was appended to the whole figure, and most of the
            figure is not that at all: a check at a book that was perfectly
            present, on an attribute no register delivers, has nothing to read
            either. At the latest close every one of the five is the second kind
            and the sentence named the first. Two counts, and each says the
            reason it is the count of.
          */
          const absent = notLive.length * inForce.length
          const unfed = summary.notRun - absent

          const counts = listOf([
            absent === 0 ? null : `${absent} because a book was not there`,
            unfed === 0 ? null : `${unfed} because no register delivers what ${unfed === 1 ? 'it reads' : 'they read'}`,
          ])

          const couldNot =
            summary.notRun === 0
              ? ''
              : `${summary.notRun} could not run at all — ${counts}. An entity that was not delivering did not fail, it did not run.`

          /*
            WHICH RULE SET THE CLOSE WAS JUDGED AGAINST, SAID ONCE AND COUNTED.

            The claim §6.5 makes and the one a reader of an old month cannot
            check for themselves: the checks read at a close are the ones that
            were in force at it. Said as the two figures rather than as a
            promise — this many stood then, this many have been written since
            and are not applied backwards — because a promise is what every
            monitoring tool in this trade already makes.
          */
          const readOn = `Read on the ${inForce.length} checks in force at ${periodLabel(period)}${
            writtenSince === 0
              ? ', which is every check the book holds'
              : `, not the ${writtenSince} written since`
          }.${
            /* Where nobody registered a perimeter, the figures above are the whole estate's — said, not left to be assumed. */
            scope.length === 0 ? ' You have registered no perimeter, so this reads over every entity in the estate.' : ''
          }`

          return {
            found:
              summary.checked === 0 ? ran
              : summary.deviated === 0 && summary.notRun === 0 ? `${ran}, and every one of them passed`
              : ran,
            headline:
              summary.checked === 0
                ? `Nothing ran at ${periodLabel(period)} over the perimeter you registered. ${readOn}`
                : `${
                    summary.deviated === 0
                      ? `Every one of the ${summary.checked} checks that ran at ${periodLabel(period)} passed. ${PASSING_IS_NOT_PROOF}`
                      : `${summary.deviated} of ${summary.checked} checks that ran at ${periodLabel(period)} deviated.`
                  }${couldNot === '' ? '' : ` ${couldNot}`} ${readOn}`,
            rows: [...rows, ...couldNotRun, ...notThere],
            hands: handedOn(
              'attributes a check fell on',
              [...FELL],
              /* One parcel entry per attribute, however many entities it fell at. */
              [...new Set(deviations.map((deviation) => deviation.attributeId))].map((attributeId) => {
                const fell = deviations.filter((deviation) => deviation.attributeId === attributeId)

                return carrying(attributeId, {
                  [FELL[0]]: attributeById(attributeId).name,
                  [FELL[1]]: fell.map((deviation) => deviation.category).join(' · '),
                  [FELL[2]]: `${fell.reduce((total, deviation) => total + deviation.recordsDeviating, 0)} records across ${fell.length} ${fell.length === 1 ? 'entity' : 'entities'}`,
                })
              }),
            ),
          }
        },
      },

      {
        capabilityId: 'control-quality-requirements',
        takesFrom: ['dq-monitoring'],
        reads: 'the checks already written for these attributes, and what the definition and the criticality would ask for',
        doing: 'asking whether a rule already covers each break',
        /*
          The two directions the lead names, one column each: what was already
          standing over this at that close, and what the definition would ask
          for on top of it. *Already covered by a check that runs* is the answer
          this agent exists to be able to give, and it should be findable by
          looking rather than by reading.

          What the definition would ask for on top of that was a second column
          and is a list rather than a count — the checks it would write, with
          what each one would check and why that one — so it is the note the row
          opens to, where a list can be read.

          It is a fact about the attribute rather than about the break, so two
          breaks on one attribute at two entities carry the same answer. That is
          the table saying the same thing about two different rows, which is
          what a column is for, and not the agent answering twice.
        */
        columns: ['Already standing over it'],
        title: 'Whether a rule already covers this',
        lead: 'Two directions at once: down from the definition, and up from the checks that already stood over it at that close.',
        emptyBecause: 'Nothing fell, so there is no break for a rule to cover.',

        runsWhen: {
          only: 'Runs only for the attributes a check actually fell on',
          needed: (given) => fallen(given).length > 0,
          otherwise: (given) => `${theCloseWent(given)}, so there is no break to write a rule for.`,
        },

        answers: (given): AgentAnswer => {
          const { estate, period } = given

          const rows: ResultRow[] = breaksHandedOn(given).map((id) => {
            const attributeId = attributeOfBreak(id)
            const standing = rulesForAttributeAsAt(attributeId, period)
            const drafts = estate.dqDrafts(attributeId, period)

            return {
              id: `cover:${id}`,
              about: id,
              says: `${attributeById(attributeId).name} — ${
                standing.length === 0
                  ? 'nothing was standing over it at that close'
                  : `${standing.length} ${standing.length === 1 ? 'check was' : 'checks were'} in force over it at that close`
              }, and ${drafts.length === 0 ? 'the record asks for nothing further' : `${drafts.length} further ${drafts.length === 1 ? 'check follows' : 'checks follow'} from the definition`}.`,
              cells: [
                standing.length === 0
                  ? 'nothing was standing over it'
                  : `${standing.length} ${standing.length === 1 ? 'check' : 'checks'}`,
              ],
              proposal: null,
              notes:
                drafts.length === 0
                  ? []
                  : [
                      {
                        tone: 'plain',
                        says: `${drafts.length} ${drafts.length === 1 ? 'check drafted' : 'checks drafted'} from the definition and the criticality.`,
                        table: {
                          caption: `What would be written for ${attributeById(attributeId).name}`,
                          head: ['Kind', 'What it would check', 'Why this one'],
                          rows: drafts.map((draft) => [draft.category, draft.checks, draft.because]),
                        },
                      },
                    ],
            }
          })

          const covered = breaksHandedOn(given).filter(
            (id) => rulesForAttributeAsAt(attributeOfBreak(id), period).length > 0,
          ).length

          return {
            found:
              covered === 0
                ? `not one of ${rows.length} ${rows.length === 1 ? 'break was' : 'breaks was'} already covered by a check in force`
                : `${covered} of ${rows.length} ${rows.length === 1 ? 'break was' : 'breaks were'} already covered by a check in force`,
            rows,
          }
        },
      },

      {
        capabilityId: 'lineage-qa',
        takesFrom: ['dq-monitoring'],
        reads: 'the chain behind each attribute that fell, back towards the register it comes from',
        doing: 'walking back from what fell',
        /*
          How far the chain behind the figure goes, and where it cannot be read
          through. Both are facts about the attribute that fell rather than
          about the entity it fell at, so two breaks on one attribute carry the
          same walk — which is the answer being true of both rather than the
          agent working twice.
        */
        columns: ['How far back', 'Where it breaks'],
        title: 'Where the figures that fell come from',
        lead: 'It asks you for nothing. A check falls, and this picks up the attribute that fell and walks it back.',
        emptyBecause: 'Nothing fell, so there is nothing to trace.',

        /**
         * §6.5's own sentence, and the clearest of the three conditions: the
         * lineage agent is not asked for anything and does not start until a
         * check falls.
         */
        runsWhen: {
          only: 'Runs only when a check falls, and picks up the attribute that fell',
          needed: (given) => fallen(given).length > 0,
          otherwise: (given) => `${theCloseWent(given)}, so nothing has to be traced.`,
        },

        answers: (given): AgentAnswer => {
          const { estate, period } = given

          const rows: ResultRow[] = breaksHandedOn(given).map((id) => {
            const attributeId = attributeOfBreak(id)
            const walk = estate.walk(lineageNodeId('attribute', attributeId), 'upstream', period)

            return {
              id: `chain:${id}`,
              about: id,
              says: `${attributeById(attributeId).name} — ${walk.steps.length} ${walk.steps.length === 1 ? 'step' : 'steps'} back${
                walk.breaks.length === 0
                  ? ', and the path reads all the way to the register it comes from'
                  : `, and the path cannot be read through ${walk.breaks.length} of them`
              }.`,
              cells: [
                `${walk.steps.length} ${walk.steps.length === 1 ? 'step' : 'steps'} back`,
                walk.breaks.length === 0
                  ? 'reads all the way'
                  : `${walk.breaks.length} cannot be read through`,
              ],
              standing: walk.breaks.length === 0 ? undefined : 'uncited',
              proposal: null,
              notes: walk.breaks.map((broken) => ({
                tone: 'warn' as const,
                says: `Cannot be read through ${broken.label}.`,
                detail: broken.says,
              })),
            }
          })

          const broken = rows.filter((row) => row.standing === 'uncited').length

          return {
            found: `${rows.length} ${rows.length === 1 ? 'chain' : 'chains'} walked back, ${
              broken === 0 ? 'and every step of them is written down' : `${broken} of them with a step nobody wrote down`
            }`,
            rows,
          }
        },
      },
    ],
  }),
}

/**
 * What leaving one deviation open costs, as the note the row carries.
 *
 * `says` is the line drawn in the row; `detail` is the argument behind the
 * click. Both come off one call, because the two halves are one answer about
 * one break and computing them twice is two chances to disagree.
 */
function cost(deviation: { consumers: string[]; takingAnExtract: string[] }) {
  const { says, detail } = costOfLeavingOpen(deviation.consumers, deviation.takingAnExtract)
  return { says, detail }
}

/**
 * WHY AN AGENT IS STANDING DOWN, COUNTED OVER THE POPULATION THIS RUN IS ABOUT.
 *
 * The two agents behind lineage's condition each said *all N checks that ran at
 * that close passed* out of `qualityAsAt`, which is the **whole estate** — over
 * a perimeter of one entity that had not onboarded, the monitoring block said
 * *nothing ran* and the two under it said two hundred and fourteen checks ran
 * and every one of them passed. Both halves of that are wrong: the figure is
 * counted over a bank nobody asked about, and thirty of those two hundred and
 * fourteen deviated somewhere else entirely.
 *
 * The comment above `summarised` records this being found once and fixed in one
 * of the three places it stood. So it is written once here, and the two
 * conditions read it rather than counting again.
 */
function theCloseWent(given: ChainInput): string {
  const { population, inForce } = theMonthsBreaks(given)
  const summary = summarised(given.estate, population, given.period, inForce.length)

  if (summary.checked === 0) {
    return `nothing ran at ${periodLabel(given.period)} over the perimeter you registered`
  }

  return `all ${summary.checked} checks that ran at ${periodLabel(given.period)} over the perimeter you registered passed`
}

/**
 * THE MONTH'S CHECKS OVER A PERIMETER, ADDED UP PER ENTITY.
 *
 * The estate answers this per entity and for the whole estate, and neither of
 * those is what a chain working inside a registered perimeter is asking. Adding
 * the per-entity answers is the same arithmetic the estate-wide one does, over
 * the entities somebody actually named — and an empty perimeter has excluded
 * nobody, so it is added up over every entity instead.
 *
 * **And the books that were not there are added in by hand, because nothing
 * else could add them.** The estate holds a run for every check that met a book;
 * a book that had not onboarded produced no runs at all, so counting only what
 * the estate holds reports a close over four entities under a heading naming
 * five. What did not run there is the whole rule set of that close — which is
 * why the figure is the rules in force and not the rules the book holds today.
 */
function summarised(
  estate: Estate,
  population: readonly string[],
  period: Period,
  inForce: number,
): QualitySummary {
  const added = population.reduce<QualitySummary>(
    (total, entityId) => {
      const live = deliversIn(entityById(entityId), period)
      const here = live
        ? estate.qualityForEntity(entityId, period)
        : { checked: 0, passed: 0, deviated: 0, notRun: inForce }

      return {
        period,
        checked: total.checked + here.checked,
        passed: total.passed + here.passed,
        deviated: total.deviated + here.deviated,
        notRun: total.notRun + here.notRun,
        passRate: 0,
      }
    },
    { period, checked: 0, passed: 0, deviated: 0, notRun: 0, passRate: 0 },
  )

  /*
    AND THE RATE LAST, BECAUSE IT IS A RATIO AND NOT A SUM.

    It carried a nought through the fold — harmless while nothing read it, and
    a figure asserted into a structure whose own definition says *passed over
    checked* the moment anything did. This summary is the perimeter-narrowed
    one, which is exactly the one a later reader reaches for first.
  */
  return { ...added, passRate: added.checked === 0 ? 0 : added.passed / added.checked }
}

/** The attributes a check fell on, out of the parcel. */
function fallen(given: ChainInput): string[] {
  return given.handed('dq-monitoring').items.map((item) => item.id)
}

/**
 * THE BREAKS THAT REACHED THIS AGENT, WHICH IS THE PARCEL AND THE MONTH READ
 * TOGETHER.
 *
 * The parcel names the *attributes* a check fell on, because that is what §6.5
 * says passes and it is what these agents actually read. The table is per
 * break, so the two are read against each other: this month's breaks, on the
 * attributes that came through. A row somebody turns down between two agents
 * takes its breaks with it, which is what makes the handover more than a label.
 */
function breaksHandedOn(given: ChainInput): string[] {
  const handed = new Set(fallen(given))
  const { deviations, missed } = theMonthsBreaks(given)

  return [
    ...deviations
      .filter((deviation) => handed.has(deviation.attributeId))
      .map((deviation) => breakId('fell', deviation.ruleId, deviation.entityId)),
    ...missed
      .filter((run) => handed.has(ruleById(run.ruleId).attributeId))
      .map((run) => breakId('not-run', run.ruleId, run.entityId)),
  ]
}
