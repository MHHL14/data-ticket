import type { AgentAnswer, FieldOption, ResultRow, Runnable } from '../model/actions'
import { chainRun, handedOn, type ChainInput } from '../model/chain'
import { attributeById } from '../model/attributes'
import { ruleById, rulesForAttributeAsAt } from '../model/dqRules'
import { notRunIn } from '../model/dqRuns'
import { entityById } from '../model/entities'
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
 * the risk quantification. That consequence belongs against the decision, and
 * it is Task 11's along with the rest of §6.5's own field list.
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
function breakId(kind: 'fell' | 'not-run', ruleId: string, entityId: string): string {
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
  const [, ruleId = '', entityId = ''] = id.split('|')
  const rule = ruleById(ruleId)

  return `${attributeById(rule.attributeId).name} at ${entityById(entityId).name} — ${rule.category}`
}

/** The attribute a break is on, which is what the two agents after monitoring read. */
function attributeOfBreak(id: string): string {
  return ruleById(id.split('|')[1] ?? '').attributeId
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

  return {
    scope,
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
    'what ran and what fell at that close, whether a rule already covers each break, and the chain behind every attribute that fell',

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

    about: { column: 'What fell', name: nameOfBreak },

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
        lead: 'One row per break, with how long it has been breaking. A deviation that started this month and one that has been there for a year are different problems, and only one of them is news.',
        emptyBecause: 'Every check in force at that close passed at every entity that was delivering. Nothing fell.',

        answers: (given): AgentAnswer => {
          const { estate, period } = given
          const { scope, deviations, missed } = theMonthsBreaks(given)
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
          const summary = summarised(estate, scope, period)

          const rows: ResultRow[] = deviations.map((deviation) => ({
            id: breakId('fell', deviation.ruleId, deviation.entityId),
            about: breakId('fell', deviation.ruleId, deviation.entityId),
            says: `${attributeById(deviation.attributeId).name} at ${entityById(deviation.entityId).name} — ${deviation.recordsDeviating} of ${deviation.recordsChecked} records, ${
              deviation.deviatingSince === period
                ? 'and this is the first month it has done so'
                : `and it has been doing so since ${periodLabel(deviation.deviatingSince)}`
            }.`,
            cells: [
              'it deviated',
              `${deviation.recordsDeviating} of ${deviation.recordsChecked}`,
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
            notes: [],
          }))

          const couldNotRun: ResultRow[] = missed.map((run) => ({
            id: breakId('not-run', run.ruleId, run.entityId),
            about: breakId('not-run', run.ruleId, run.entityId),
            says: `${attributeById(ruleById(run.ruleId).attributeId).name} at ${entityById(run.entityId).name} — did not run. ${run.note}`,
            cells: ['it did not run', 'nothing was checked', periodLabel(period)],
            /*
              It needs somebody rather than being ready, and it is not a
              deviation: a book that was not there did not fail anything.
            */
            standing: 'decide',
            proposal: null,
            notes: [],
          }))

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

          const notRunSays =
            'an entity that was not delivering did not fail, it did not run'

          return {
            found:
              summary.checked === 0 ? ran
              : summary.deviated === 0 && summary.notRun === 0 ? `${ran}, and every one of them passed`
              : ran,
            headline:
              summary.checked === 0
                ? `Nothing ran at ${periodLabel(period)} over the perimeter you registered.`
                : summary.deviated === 0
                ? `Every one of the ${summary.checked} checks that ran at ${periodLabel(period)} passed.${
                    summary.notRun === 0 ? '' : ` ${summary.notRun} could not run at all — ${notRunSays}.`
                  }`
                : `${summary.deviated} of ${summary.checked} checks that ran at ${periodLabel(period)} deviated.${
                    summary.notRun === 0 ? '' : ` ${summary.notRun} could not run at all — ${notRunSays}.`
                  }`,
            rows: [...rows, ...couldNotRun],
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
        lead: 'Two directions at once: down from the definition, and up from the checks that already run. “Already covered by a check that runs” is a better answer than a new proposal, and it is the one nobody can give today.',
        emptyBecause: 'Nothing fell, so there is no break for a rule to cover.',

        runsWhen: {
          only: 'Runs only for the attributes a check actually fell on',
          needed: (given) => fallen(given).length > 0,
          otherwise: ({ estate, period }) => {
            const summary = estate.qualityAsAt(period)
            return `all ${summary.checked} checks that ran at ${periodLabel(period)} passed, so there is no break to write a rule for.`
          },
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
        lead: 'It asks you for nothing. A check falls, and this picks up the attribute that fell and walks it back — which is the question everybody asks next and nobody can answer inside a day.',
        emptyBecause: 'Nothing fell, so there is nothing to trace.',

        /**
         * §6.5's own sentence, and the clearest of the three conditions: the
         * lineage agent is not asked for anything and does not start until a
         * check falls.
         */
        runsWhen: {
          only: 'Runs only when a check falls, and picks up the attribute that fell',
          needed: (given) => fallen(given).length > 0,
          otherwise: ({ estate, period }) => {
            const summary = estate.qualityAsAt(period)
            return `every one of the ${summary.checked} checks that ran at ${periodLabel(period)} passed, so nothing has to be traced.`
          },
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
 * The month's checks over a perimeter, added up per entity.
 *
 * The estate answers this per entity and for the whole estate, and neither of
 * those is what a chain working inside a registered perimeter is asking. Adding
 * the per-entity answers is the same arithmetic the estate-wide one does, over
 * the entities somebody actually named — and an empty perimeter has excluded
 * nobody, so it is the estate-wide answer.
 */
function summarised(estate: Estate, scope: readonly string[], period: Period): QualitySummary {
  if (scope.length === 0) return estate.qualityAsAt(period)

  return scope.reduce<QualitySummary>(
    (total, entityId) => {
      const here = estate.qualityForEntity(entityId, period)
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
