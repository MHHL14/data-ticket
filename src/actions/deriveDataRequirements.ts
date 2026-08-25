import type { ActionOutcome, ActionRun, ResultNote, ResultRow, RowStanding } from '../model/actions'
import type { AvailabilityDegree } from '../model/types'
import { tallyOf } from '../model/actions'
import { whatItWouldTake } from '../derive/availability'
import type { DemandConflict } from '../derive/intake'
import type { Period } from '../model/periods'
import type { RaisedDemand } from '../model/demand'
import type { BasisSelection } from '../model/policyLibrary'
import type { UseCaseKind } from '../model/types'
import { USE_CASE_KINDS, demandId } from '../model/demand'
import { articleById } from '../model/policyLibrary'
import { PILE_LABELS } from '../model/demand'
import { attributeById } from '../model/attributes'
import { periodLabel } from '../model/periods'
import { termById } from '../model/terms'
import { controlsForAttribute, regimeLabel } from '../model/controls'
import { rulesForAttribute } from '../model/dqRules'
import {
  LAST_PERIOD,
  articleOptions,
  entityOptions,
  inheritableOptions,
  listOf,
  many,
  one,
  portfolioOptions,
} from './shared'

/**
 * A NEW REPORTING DEMAND ARRIVES, AND FOUR AGENTS ANSWER IT.
 *
 * The richest cell of the grid and the acceptance criterion of the whole plan.
 * Somebody states what they have to be able to report, on what grounds, over
 * what population — and four different agents answer four different kinds of
 * question about **each requirement that falls out of it**:
 *
 * 1. the requirement itself, with the clause it came from · *the intake agent*
 * 2. the term and the attribute behind it, and where a term is already read
 *    another way, the fact that a further reading has just come into being ·
 *    *the FRIM & BLDM agent*
 * 3. what is critical, and the quality regime that follows · *the quality agent*
 * 4. whether it can actually be delivered, in seven degrees · *the availability
 *    agent*
 *
 * **The conflict is the payload.** Raise an internal steering report under the
 * internal steering clause — which is the reasonable thing for an internal
 * report to do — and the second block says, against the row that caused it,
 * that this is now the fourth reading of default status, which reports stop
 * reconciling because of it, and since when each of the others has held. That
 * arrives at intake instead of arriving in production two years later as two
 * returns that will not tie, and it is the single most valuable thing this
 * environment does.
 *
 * **Nothing here is computed twice.** Every figure comes out of `derive/intake`
 * through the session layer — the same functions the eleven-step flow reads,
 * the same conflicts `derive/conflicts` counts, the same reconciliation breaks
 * `derive/reconciliation` finds. What is new is the arrangement: four agents in
 * one pass, each attributable, rather than eleven steps walked in order.
 *
 * **What the four answer over is the rows the agents proposed, not the rows the
 * visitor has taken.** That is the difference between this action and the
 * eleven steps beside it, and it is deliberate: *can it be delivered* and *is
 * the term already read differently* are exactly what somebody needs in order
 * to decide, so answering them only after the decision would be handing over
 * the reasoning after the moment it was for.
 */

const CADENCES = ['Monthly', 'Quarterly', 'Annual', 'Continuous']
const GRAINS = ['Loan by loan', 'Contract', 'Portfolio', 'Exposure class', 'Aggregated', 'Time series']

const KIND_LABELS: Record<UseCaseKind, string> = {
  statistical: 'Statistical reporting',
  supervisory: 'Supervisory reporting',
  capital: 'Capital reporting',
  investor: 'Investor reporting',
  accounting: 'Accounting',
  model: 'Model development',
  'model-governance': 'Model governance',
  internal: 'Internal management reporting',
  scenario: 'Scenario and stress',
}

/** What the person selected, as the basis the derivation reads. */
function basisFrom(answers: Readonly<Record<string, string | string[]>>): BasisSelection[] {
  const basis: BasisSelection[] = []

  for (const articleId of many(answers, 'basis')) {
    const article = articleById(articleId)
    if (article === null) continue
    basis.push({
      kind: article.documentId.includes('policy') ? 'policy' : 'regulation',
      id: article.documentId,
      articleId,
    })
  }

  const inherits = one(answers, 'inherits')
  if (inherits !== '') basis.push({ kind: 'inheritance', id: inherits })

  const outside = one(answers, 'outside')
  if (outside !== '') basis.push({ kind: 'outside-library', id: '', text: outside })

  return basis
}

export const deriveDataRequirements: ActionRun = {
  asks: [
    {
      id: 'the-report',
      asks: 'The report you are being asked for',
      why: 'Who wants it, how often, and at what grain. It decides what the answer below is even about — a monthly portfolio view and a loan-by-loan return ask for the same terms and cost completely different things.',
      fields: [
        {
          id: 'name',
          label: 'What is it called',
          kind: 'text',
          required: true,
          placeholder: 'Internal credit risk MI — concentration and early warning',
        },
        {
          id: 'kind',
          label: 'What kind of report',
          kind: 'choice',
          initial: 'internal',
          options: () => USE_CASE_KINDS.map((kind) => ({ value: kind, label: KIND_LABELS[kind] })),
        },
        {
          id: 'cadence',
          label: 'How often',
          kind: 'choice',
          initial: 'Monthly',
          options: () => CADENCES.map((cadence) => ({ value: cadence, label: cadence })),
        },
        {
          id: 'granularity',
          label: 'At what grain',
          kind: 'choice',
          initial: 'Portfolio',
          options: () => GRAINS.map((grain) => ({ value: grain, label: grain })),
        },
        {
          id: 'purpose',
          label: 'What is it for',
          kind: 'text',
          placeholder: 'Steering the book against the concentration limits, monthly.',
        },
      ],
    },
    {
      id: 'in-your-words',
      asks: 'What you must be able to report, in your own words',
      why: 'Not a formality — it is what the intake agent reads, alongside the articles you select below. There is no language model behind it: what happens is a match against the names the estate already holds, and every row it puts on the list says so.',
      fields: [
        {
          id: 'wording',
          label: 'Describe your data need',
          kind: 'longtext',
          required: true,
          placeholder:
            'A monthly view of default status and collateral value across the book, with days past due behind it.',
        },
      ],
    },
    {
      id: 'the-basis',
      asks: 'What it rests on',
      why: 'Selected out of a library rather than typed, down to the article. Every requirement derived under a selection shows where it came from, which is the whole difference between a proposal you can check and one you have to take on trust.',
      fields: [
        {
          id: 'basis',
          label: 'Regulation and policy, down to the article',
          kind: 'multi',
          options: articleOptions,
          help: 'Pick as many as apply. A clause that reads a term differently from the lexicon is exactly where a further definition comes into being, and the agents say so when it does.',
        },
        {
          id: 'inherits',
          label: 'Or follow a report that already exists',
          kind: 'choice',
          options: inheritableOptions,
          help: 'The fastest route to consistency there is, and the exact place a fourth definition gets created when it is skipped. A report following another’s definitions inherits the elements that report treats as critical, with the readings it already applies.',
        },
        {
          id: 'outside',
          label: 'Or something the library does not hold',
          kind: 'longtext',
          placeholder: 'A term sheet the desk keeps, agreed with the front office in March.',
          help: 'It goes in as free text and is marked as outside the library. The agents still read it, and every row derived under it says it cannot cite an article rather than attaching the nearest one it can find.',
        },
      ],
    },
    {
      id: 'the-scope',
      asks: 'The scope',
      why: 'The agents work inside this and nowhere outside it. An answer about coverage is an answer about a population, and one drawn over the wrong population is worse than none.',
      fields: [
        { id: 'entities', label: 'Entities', kind: 'multi', required: true, options: entityOptions },
        { id: 'portfolios', label: 'Portfolios', kind: 'multi', options: portfolioOptions },
        { id: 'from', label: 'Serving from', kind: 'period', initial: LAST_PERIOD },
      ],
    },
    {
      id: 'the-list',
      asks: 'The list you already have',
      why: 'Optional, and common: these requirements usually exist in a spreadsheet long before anybody asks for them formally. No file is read and none is uploaded — a screen that appeared to parse a spreadsheet would be claiming a language model this environment does not have.',
      fields: [
        { id: 'listName', label: 'What is the list called', kind: 'text', placeholder: 'cre-mi-requirements.xlsx' },
        { id: 'listRows', label: 'How many rows', kind: 'number', placeholder: '24' },
      ],
    },
  ],

  agents: [
    {
      capabilityId: 'intake-agent',
      reads: 'your description, the articles you selected and the policy library down to the clause',
      doing: 'reading what you wrote against the names the estate holds',
      title: 'The data requirements themselves',
      lead: 'One row per datum this demand asks for, with the clause it came out of and what put it on the list. Take it, take it on different terms, or turn it down — nothing is taken by default.',
      emptyBecause:
        'The articles you selected settle no term this estate holds, and your description names nothing it can match. That is an answer rather than a failure: what you are asking for may genuinely not exist here.',
    },
    {
      capabilityId: 'frim-bldm-proposal',
      reads: 'the lexicon, the BLDM and the readings earlier reports already apply',
      doing: 'matching each row to a term and comparing it against the readings in force',
      title: 'The term and the attribute behind each row',
      lead: 'The same comparison that finds the attribute finds the near-duplicate. Where a term this report asks for is already read another way, it says so here — dated, and with the reports that stop reconciling.',
      emptyBecause: 'Nothing was derived, so there is no term to propose and nothing to compare against the lexicon.',
    },
    {
      capabilityId: 'control-quality-requirements',
      reads: 'the critical-element registration, the control framework and the quality rules already written',
      doing: 'working out what is critical and what regime follows from it',
      title: 'What is critical, and the quality that follows',
      lead: 'A critical element feeding a report inherits that report’s control regime and its attestation cycle. The checks below are drafted from what the record says about the datum, so that they do not have to be thought up from nothing.',
      emptyBecause: 'Nothing was derived, so there is no element to be critical and no regime to follow from one.',
    },
    {
      capabilityId: 'availability-readiness',
      reads: 'the physical model, the data store and — only where it cannot answer at home — the other domains',
      doing: 'asking whether each row can actually be delivered',
      title: 'Whether it can actually be delivered',
      lead: 'Seven degrees, never a yes or a no. This is the question that costs six weeks today, which is why it does not get asked.',
      emptyBecause: 'Nothing was derived, so there is nothing to ask the store about.',
    },
  ],

  commit: (answers, { estate, raiseDemand, period }) => {
    const rows = Number.parseInt(one(answers, 'listRows'), 10)
    const fileName = one(answers, 'listName')

    const raised: RaisedDemand = {
      id: demandId(estate.demands),
      name: one(answers, 'name'),
      kind: (one(answers, 'kind') || 'internal') as UseCaseKind,
      cadence: one(answers, 'cadence') || 'Monthly',
      granularity: one(answers, 'granularity') || 'Portfolio',
      purpose: one(answers, 'purpose'),
      wording: one(answers, 'wording'),
      basis: basisFrom(answers),
      inheritsFrom: one(answers, 'inherits') === '' ? null : one(answers, 'inherits'),
      scope: {
        entityIds: many(answers, 'entities'),
        portfolioIds: many(answers, 'portfolios'),
        fromPeriod: (one(answers, 'from') || LAST_PERIOD) as RaisedDemand['scope']['fromPeriod'],
      },
      imported: fileName === '' || !Number.isFinite(rows) || rows <= 0 ? null : { fileName, rows },
      added: [],
      raisedAt: period,
    }

    raiseDemand(raised)
    return raised.id
  },

  run: ({ estate, period, subject }): ActionOutcome => {
    if (subject === null) return {}

    const demand = estate.demandById(subject)
    const derived = estate.derivedRequirements(subject, period)
    if (demand === null || derived.length === 0) return {}

    const over = derived.map((row) => row.attributeId)
    const conflicts = estate.demandConflicts(subject, period, over)
    const availability = estate.demandAvailability(subject, period, over)
    const controls = estate.demandControls(subject, period, over)

    /* ------------------------------------------------------ the intake agent */

    const citable = derived.filter((row) => row.citations.some((citation) => citation.citable)).length
    /* A clause about the rows resting on your own words is not printed where there are none of them. */
    const uncited = derived.length - citable

    const requirements: ResultRow[] = derived.map((row) => ({
      id: row.id,
      says: `${row.attributeName} — ${row.because}`,
      /*
        THE SAME THREE COLUMNS THE CHAIN DRAWS, BECAUSE IT IS THE SAME ANSWER.

        This action and `situations/setUpAUseCase` ask one question two ways —
        four blocks in one pass here, four agents in turn there — and a reader
        who has met one of them should not have to learn a second shape to read
        the other. `because` stays off the cell for the reason it does there: it
        reads "…settles the meaning of X, so a report raised under it is asking
        for it" on every row, which is one clause of difference wrapped in
        twenty words of the same.
      */
      cells: [
        row.attributeName,
        row.citations.map((citation) => citation.label).join(' · ') || 'your own words',
        PILE_LABELS[row.pile],
      ],
      proposal: estate.requirementProposalById(row.id, period),
      notes: [],
    }))

    /* ------------------------------------------------ the FRIM & BLDM agent */

    /*
      A term is offered for approval once, on the first row that reaches it.
      Two rows carrying one term would otherwise put the same proposal on the
      screen twice, and a second click would silently settle what the first one
      had already settled.
    */
    const offered = new Set<string>()

    const terms: ResultRow[] = derived.map((row) => {
      const attribute = attributeById(row.attributeId)
      const conflict = conflicts.find((candidate) => candidate.attributeId === row.attributeId) ?? null

      const notes: ResultNote[] = []
      if (conflict !== null) notes.push(conflictNote(conflict, demand.name, period))

      /*
        The approval dossier, where the term is genuinely new: the proposal, what
        already leans on it, and what the environment cannot rule out. It is the
        estate's own term-approval proposal rather than a second one written for
        this screen — approve it here and the lexicon in force is one longer on
        every screen that counts it.
      */
      let proposal = null
      if (row.termId !== null && !offered.has(row.termId)) {
        proposal = estate.proposalById(`term-approval:${row.termId}`, period)
        if (proposal !== null) offered.add(row.termId)
      }

      return {
        id: `term:${row.id}`,
        /* *X reads X* is not a sentence: where the attribute and the term carry one name there is nothing being read as anything else. */
        says:
          row.termId === null
            ? `${row.attributeName} arrives in the store and no lexicon term names it. The attribute is the only thing there is; the meaning has never been settled by anybody.`
            : `${
                row.termName === row.attributeName
                  ? `${row.attributeName} carries the lexicon term of its own name${attribute.derived ? ', and is computed rather than delivered' : ''}.`
                  : `${row.attributeName} reads ${row.termName}${attribute.derived ? ', which is computed rather than delivered' : ''}.`
              } ${
                estate.approvedAsAt(termById(row.termId), period)
                  ? 'The wording is agreed and in force.'
                  : 'The wording is proposed and nobody has agreed it yet.'
              }`,
        cells: [
          row.attributeName,
          row.termId === null ? 'no term names it' : (row.termName ?? 'no term names it'),
          attribute.derived ? 'Computed' : 'Delivered',
          row.termId === null
            ? 'Never settled by anybody'
            : estate.approvedAsAt(termById(row.termId), period)
              ? 'Agreed and in force'
              : 'Proposed, not agreed',
        ],
        proposal,
        notes,
      }
    })

    /* -------------------------------------------------- the quality agent */

    const critical = controls.filter((row) => row.cde)
    /* *0 of those have no quality check* is a nought inside a double negative, which is read twice to learn nothing is wrong. */
    const unwatched = critical.filter((row) => row.rules.length === 0).length

    const quality: ResultRow[] = controls.map((row) => {
      const attribute = attributeById(row.attributeId)
      const already = rulesForAttribute(row.attributeId).map((rule) => rule.category)
      const drafts = estate.draftChecks(attribute, already)

      const notes: ResultNote[] =
        row.cde && row.rules.length === 0
          ? [
              {
                tone: 'warn',
                says: `A critical element with nothing standing over it.`,
                detail: `${controlsForAttribute(row.attributeId).length === 0 ? 'No control framework claims it' : `It is claimed by ${controlsForAttribute(row.attributeId).map((control) => regimeLabel(control.regime)).join(' · ')}`}, and no quality check has been written for it as at ${periodLabel(period)}. This report would be the first to depend on that, which is why it goes on the control owner's desk rather than into a footnote.`,
              },
            ]
          : []

      if (drafts.length > 0) {
        notes.push({
          tone: 'plain',
          says: `${drafts.length} ${drafts.length === 1 ? 'check drafted' : 'checks drafted'} from the definition and the criticality.`,
          table: {
            caption: `Draft checks for ${row.attributeName}`,
            head: ['Kind', 'What it would check', 'Why this one'],
            rows: drafts.map((draft) => [draft.category, draft.checks, draft.because]),
          },
        })
      }

      return {
        id: `quality:${row.attributeId}`,
        says: `${row.attributeName} — ${row.cde ? 'a critical data element' : 'not a critical element'}. ${row.regime}. ${
          row.rules.length === 0 ? 'No check stands over it today' : `${row.rules.length} ${row.rules.length === 1 ? 'check stands' : 'checks stand'} over it today`
        }.`,
        /*
          The regime is not a third column here for the reason it is not one in
          the chain: where a framework claims the datum it is a list of names
          and fits, and where none does the record answers in a sentence — and a
          column that is a phrase on five rows and a paragraph on the sixth is
          the shape this table exists to get away from.
        */
        cells: [
          row.attributeName,
          row.cde ? 'Critical' : 'Not critical',
          row.rules.length === 0 ? 'Nothing stands over it' : `${row.rules.length} ${row.rules.length === 1 ? 'check' : 'checks'}`,
        ],
        proposal: null,
        notes,
      }
    })

    /* --------------------------------------------- the availability agent */

    /*
      WHAT EACH ROW STILL NEEDS, ON THE ROW, SO THE SENTENCE ABOVE CAN COUNT IT.

      These rows carried no standing at all, so every one of them read *Ready*
      under a line saying five of them needed a decision — the summary counted
      from the derivation's own three-way tally and the table answered from
      nothing. The three answers the seven degrees are read as are the three
      standings a reader already understands, and the sentence is counted off
      them below.
    */
    const stands = (degree: AvailabilityDegree): RowStanding | undefined =>
      whatItWouldTake(degree) === 'agreement' ? 'sourcing' : whatItWouldTake(degree) === 'decision' ? 'decide' : undefined

    const degrees: ResultRow[] = availability.rows.map((row) => ({
      id: `availability:${row.attributeId}`,
      standing: stands(row.degree),
      says: `${row.attributeName} — ${row.degreeLabel.toLowerCase()}. ${
        row.basis.weakest === null
          ? `Nothing was delivering for it as at ${periodLabel(period)}.`
          : `Settled on ${row.basis.weakest.entityName} at ${Math.round(row.basis.weakest.fraction * 100)}% — the weakest entity in scope decides, never the average.`
      }`,
      cells: [
        row.attributeName,
        row.degreeLabel,
        row.basis.weakest === null
          ? 'nothing was delivering'
          : `${row.basis.weakest.entityName} at ${Math.round(row.basis.weakest.fraction * 100)}%`,
      ],
      proposal: null,
      notes:
        row.basis.onboarding.length > 0
          ? [
              {
                tone: 'warn',
                says: 'Inside a first full year for part of this scope.',
                detail: `${row.basis.onboarding.map((entity) => entity.entityName).join(' · ')} — the figures are migration figures rather than steady-state ones, and they say more about the onboarding programme than about the data.`,
              },
            ]
          : [],
    }))

    /* Counted off the rows the table will draw, which is the only place it can be counted from. */
    const degreeTally = tallyOf(degrees)

    /* And named only where something landed in it: a clause about no rows is a clause about nothing. */
    const costs = listOf([
      degreeTally.ready === 0 ? null : `${degreeTally.ready} usable tomorrow`,
      degreeTally.decide === 0 ? null : `${degreeTally.decide} needing a decision`,
      degreeTally.sourcing === 0 ? null : `${degreeTally.sourcing} needing a delivery agreement`,
    ])

    const reading = listOf([
      degreeTally.ready === 0 ? null : `${degreeTally.ready} ${degreeTally.ready === 1 ? 'is' : 'are'} usable tomorrow`,
      degreeTally.decide === 0 ? null : `${degreeTally.decide} ${degreeTally.decide === 1 ? 'needs' : 'need'} a decision`,
      degreeTally.sourcing === 0
        ? null
        : `${degreeTally.sourcing} ${degreeTally.sourcing === 1 ? 'needs' : 'need'} a delivery agreement`,
    ])

    return {
      'intake-agent': {
        found: `${derived.length} data ${derived.length === 1 ? 'requirement' : 'requirements'}, ${
          uncited === 0 ? 'every one of them citable' : `${citable} of them citable`
        } down to an article`,
        headline: `${derived.length} ${derived.length === 1 ? 'row' : 'rows'} out of what you supplied. ${
          uncited === 0
            ? 'Every one of them can be cited to a clause.'
            : citable === 0
              ? `Not one of them can be cited to a clause: ${uncited === 1 ? 'it rests' : 'they rest'} on your own words and ${uncited === 1 ? 'says' : 'say'} so.`
              : `${citable} can be cited to a clause; the other ${uncited} ${uncited === 1 ? 'rests' : 'rest'} on your own words and ${uncited === 1 ? 'says' : 'say'} so.`
        }`,
        columns: ['Datum', 'What it rests on', 'Where the meaning stands'],
        rows: requirements,
      },
      'frim-bldm-proposal': {
        found:
          conflicts.length === 0
            ? `${new Set(derived.map((row) => row.termId)).size} terms, and none of them read two ways`
            : `${new Set(derived.map((row) => row.termId)).size} terms, ${conflicts.length} of which ${conflicts.length === 1 ? 'is' : 'are'} already read another way`,
        headline:
          conflicts.length === 0
            ? 'Every term this report asks for, it asks for on a reading the bank already holds.'
            : `${conflicts.length} ${conflicts.length === 1 ? 'term' : 'terms'} would carry a further reading from ${periodLabel(demand.scope.fromPeriod)}.`,
        columns: ['Attribute', 'The term it reads', 'Delivered or computed', 'The wording'],
        rows: terms,
      },
      'control-quality-requirements': {
        found:
          critical.length === 0
            ? `not one of ${controls.length} rows is a critical data element`
            : `${critical.length} of ${controls.length} rows are critical data elements`,
        headline:
          critical.length === 0
            ? `Not one of these ${controls.length} rows is registered as a critical data element.`
            : `${critical.length} of ${controls.length} rows are critical, and ${
                unwatched === 0
                  ? 'every one of those has a quality check standing over it today'
                  : `${unwatched} of those ${unwatched === 1 ? 'has' : 'have'} no quality check standing over ${unwatched === 1 ? 'it' : 'them'} today`
              }.`,
        columns: ['Datum', 'Critical', 'Checks standing today'],
        rows: quality,
      },
      'availability-readiness': {
        found: costs === '' ? 'nothing to ask about' : costs,
        headline: reading === '' ? undefined : `${reading}.`,
        columns: ['Datum', 'How far we have it', 'The weakest entity in scope'],
        rows: degrees,
      },
    }
  },

  /**
   * THE SAME CHAIN, ENTERED SOMEWHERE ELSE.
   *
   * Raising a demand nobody has raised before runs the chain forwards from
   * nothing, and it is the rarest of the three ways a change arrives — a
   * change to a report that already exists carries the largest volume by a
   * distance, and a change at a register runs the whole thing backwards. Both
   * are here rather than on a door of their own, because the door was a screen
   * this action replaced.
   *
   * The eleven steps are here too. They are not a second answer to this
   * question: they are the same derivations walked one at a time, through the
   * gaps, the build and the handover, which is what somebody wants when they
   * have stopped being shown the thing and started using it.
   */
  seeAlso: [
    {
      label: 'Walk it in eleven steps',
      detail:
        'The same demand, taken one question at a time — the piles, the conflicts, the seven degrees, what would have to be sourced, what is critical, where it would land, and whose desk each part of it is on.',
      go: { flow: 'new', step: 3 },
    },
    {
      label: 'Change a report that already exists',
      detail:
        'The same chain from most of the way along it, and the point is what does *not* have to be redone. This is the path that carries the volume in real life and the one that deserves the shortest lead time.',
      go: { flow: 'delta', step: 1, demand: undefined },
    },
    {
      label: 'Trace a change at the source',
      detail:
        'The chain backwards. A supplier changes what it sends, or an entity falls away: impact first — which attributes, which products, which reports, and which of those are regulatory — and only then repair forwards.',
      go: { flow: 'source', step: 1, demand: undefined },
    },
  ],

  exportAs: 'derived-data-requirements',
}


/** The conflict, as the note that goes against the row that caused it. */
function conflictNote(conflict: DemandConflict, demandName: string, period: Period): ResultNote {
  return {
    tone: 'conflict',
    says: conflict.says,
    detail: `You selected ${conflict.appliesFrom}, which ${conflict.applies.toLowerCase()}. As at ${periodLabel(period)} the bank already holds ${conflict.existing.length} ${
      conflict.existing.length === 1 ? 'reading' : 'readings'
    } of this term; from ${periodLabel(conflict.since)} — the first period this report is asked to serve — there is one more. Whether it is the same concept worded differently is a decision for a person, and it goes to the lexicon owner. The environment can say the readings differ and since when; it cannot say they are the same thing.`,
    table: {
      caption: `Readings of ${conflict.termName} in force`,
      head: ['Whose reading', 'What it says', 'Since'],
      rows: [
        ...conflict.existing.map((reading) => [
          reading.holder,
          reading.definition,
          reading.since === null ? 'before this record opens' : periodLabel(reading.since),
        ]),
        [demandName, conflict.applies, periodLabel(conflict.since)],
      ],
      mine: conflict.existing.length,
    },
    list: conflict.breaks.map((row) => ({
      what: row.useCaseName,
      says: row.says,
      flag: row.alreadyDiverging ? 'already in a break' : undefined,
    })),
  }
}
