import type { ActionOutcome, ActionRun, ResultRow } from '../model/actions'
import { attributeById, findAttribute } from '../model/attributes'
import { controlsForAttribute, regimeLabel, whyNoControlAsAt } from '../model/controls'
import { findTransformation, transformationById } from '../model/transformations'
import { rulesForAttributeAsAt } from '../model/dqRules'
import { sourceById } from '../model/sources'
import { termById } from '../model/terms'
import { useCaseById } from '../model/useCases'
import { dataProductById } from '../model/dataProducts'
import { CURRENT_PERIOD, periodLabel, recordDateLabel } from '../model/periods'
import { attributeOptions, one, transformationOptions } from './shared'

/**
 * THE FOUR THAT ONLY LOOK THINGS UP.
 *
 * Rung 1 of the ladder, and the rung carries almost no risk for one reason: an
 * agent here reads, and it changes nothing and asserts nothing. The worst any of
 * these can do is fail to find something, and a person who was going to go
 * looking anyway is no worse off. That is worth saying out loud in a room that
 * arrives worried about what an agent might do, because it is also the rung
 * more of this environment leans on than any other: more of the places the
 * screens have declared land on this rung than on any of the five above it.
 *
 * It used to read *the highest materiality in the whole catalogue*, and that
 * rested on the availability & readiness agent being sized XL. Its owner sizes
 * it L; the two XL rows are proposing agents two rungs deeper. So the claim
 * that survives is the counted one rather than the estimated one, which is the
 * better claim to have been left with — a materiality is somebody's judgement
 * and the places are a fact. It is pinned in `agentLadder.test.ts` rather than
 * asserted here.
 *
 * **Explore asks what *is*, so none of these carries a month.** An attribute, a
 * lexicon term, a register and a delivery agreement simply exist; only some
 * questions are period-bound. Every one of these therefore reads the estate as
 * it stands — `CURRENT_PERIOD`, explicitly, rather than whatever month happened
 * to be in the view — and says so in words wherever it prints a figure that a
 * close decides. A search answered one way in June and another in March would be
 * the ambient period switch back under a different name.
 *
 * **Nothing here computes an answer of its own.** Each of these hands its
 * question to a derivation that already exists and arranges what comes back: the
 * whole-estate lookup, the seven degrees, the build chain, the rules standing
 * over an element. A second expression of any of those would eventually
 * disagree with the screen beside it, and this project has spent six rounds
 * finding exactly that.
 */

/* ================================================ 1 · search the repository */

/**
 * DOES THIS EXIST ALREADY, AND UNDER WHICH DEFINITION?
 *
 * The question somebody asks before writing a fourth definition of default
 * status, and the one that takes six weeks to get an answer to today — not
 * because it is hard, but because there is nobody whose job it is and nowhere
 * that holds all of it at once.
 *
 * **The answer is never a bare no.** Every reply is one of the seven degrees,
 * and where the estate holds something close it says what is close about it and
 * in what way it falls short. An environment that replied "no results" would
 * have reproduced in software the exact problem it is arguing against.
 */
export const searchTheRepository: ActionRun = {
  asks: [
    {
      id: 'what-you-are-looking-for',
      asks: 'What are you looking for',
      why: 'A concept, in the words you would use for it. It is matched against attribute names, the lexicon terms behind them, the consumers asking and the entities and registers behind those.',
      fields: [
        {
          id: 'wording',
          label: 'The concept, in your words',
          kind: 'text',
          required: true,
          placeholder: 'default status, collateral, days past due…',
          /* Carried in from an address that already asked it, so it is not typed twice. */
          initial: (view) => view.query,
          help: 'Three letters or more. Two match half the estate and answer nothing.',
        },
      ],
    },
  ],

  agents: [
    {
      capabilityId: 'availability-readiness',
      reads: 'the store, the physical model, the registrations and the other domains',
      doing: 'asking the whole estate at once',
      title: 'What the estate holds under this name',
      lead: 'One question over attributes, the lexicon terms behind them, the consumers asking and the entities and registers delivering. Each answer is one of the seven degrees rather than a yes or a no, because “we have something very like it, and here is how it differs” is the answer that is worth the most and the hardest to get out of anybody today.',
      emptyBecause:
        'Nothing in the estate carries that wording. That is an answer rather than a dead end — the same answer as today, minus the weeks of waiting for somebody to look — and the near misses below are what comes closest.',
    },
    {
      capabilityId: 'frim-bldm-proposal',
      reads: 'the lexicon, the BLDM and the definitions already in force',
      doing: 'comparing the wording against what is already agreed',
      title: 'What is nearly this, and how it differs',
      lead: 'The near miss, said as one. Not “no”, but: we hold something very like this, it is called something else, it covers four entities rather than six, or nobody has agreed what it means yet. This is the same comparison that flags a proposed term as a near-duplicate of an existing one — one capability, pointed at the estate instead of at a proposal.',
      emptyBecause:
        'Nothing in the lexicon comes close enough to this wording to be worth calling a near miss. Where a search finds nothing and nothing is nearly it, the honest next move is to raise a request rather than to stretch a match.',
    },
  ],

  commit: (answers) => one(answers, 'wording'),

  run: ({ answers, estate, subject }): ActionOutcome => {
    const query = subject ?? one(answers, 'wording')
    /*
      As the estate stands, deliberately, and not at the month in the view.
      Explore asks what *is* — see the note at the top of this file.
    */
    const answer = estate.lookUp(query, CURRENT_PERIOD)

    const hits: ResultRow[] = answer.hits.map((hit) => ({
      id: `hit:${hit.kind}:${hit.id}`,
      says: `${hit.name} — ${KIND[hit.kind]}, matched on ${hit.matchedOn}.`,
      proposal: null,
      notes: [
        {
          tone: 'plain',
          says:
            hit.degree === null
              ? 'Not an element, so the seven degrees do not apply to it.'
              : estate.availabilityLabel(hit.degree),
          detail:
            hit.kind !== 'attribute'
              ? undefined
              : hit.askedForBy.length === 0
                ? `No consumer asks for it as at ${periodLabel(CURRENT_PERIOD)}, which is the estate as it stands rather than a month somebody picked.`
                : `Asked for by ${hit.askedForBy.map((useCaseId) => useCaseById(useCaseId).name).join(' · ')} — which is the argument for inheriting one of their readings rather than writing another.`,
        },
      ],
    }))

    /**
     * THE DECISION BELONGS BESIDE THE ANSWER THAT PROMPTED IT.
     *
     * One of the four kinds of near miss is *the data arrives and nobody has
     * agreed what it means*, and that is not an observation, it is a term
     * sitting on somebody's desk. Somebody who has just typed the name of that
     * datum should not have to go and find it in a queue of fourteen — settling
     * it here is the difference between an afternoon and a project.
     *
     * The proposal is the estate's own, resolved through the session layer, so
     * approving it here and approving it in the queue are the same act moving
     * the same figures. A second proposal composed for this screen would be the
     * one place a decision landed differently depending on where it was taken.
     */
    const near: ResultRow[] = answer.near.map((miss, index) => {
      const attribute = miss.hit.kind === 'attribute' ? findAttribute(miss.hit.id) : null
      const proposal =
        miss.kind === 'not-agreed' && attribute !== null && !attribute.orphan
          ? estate.proposalById(`term-approval:${attribute.termId}`, CURRENT_PERIOD)
          : null

      return {
        id: `near:${miss.kind}:${miss.hit.id}:${index}`,
        says: `${miss.hit.name} — ${miss.says}`,
        proposal,
        notes: [],
      }
    })

    return {
      'availability-readiness': {
        found:
          answer.hits.length === 0
            ? 'nothing under that name'
            : /* Under the rule in `derive/lookup.ts`: no superlative over a set of one. */
              `${answer.hits.length} ${answer.hits.length === 1 ? 'thing' : 'things'}, ${answer.hits.length === 1 ? 'and the answer is' : 'best of them'} ${estate.availabilityLabel(answer.degree).toLowerCase()}`,
        headline: answer.says === '' ? undefined : answer.says,
        rows: hits,
      },
      'frim-bldm-proposal': {
        found:
          answer.near.length === 0
            ? 'nothing near enough to call a near miss'
            : `${answer.near.length} near ${answer.near.length === 1 ? 'miss' : 'misses'}`,
        headline:
          answer.near.length === 0
            ? undefined
            : `${answer.near.length} ${answer.near.length === 1 ? 'thing is' : 'things are'} nearly this, and each one says in what way it falls short rather than being offered as a match.`,
        rows: near,
      },
    }
  },

  seeAlso: [
    {
      label: 'Raise a request for it',
      detail:
        'Where the answer is not enough. The request carries everything the search already knew — the wording, what was searched, what came closest — so that none of it is typed twice, and it names the desk it lands on. That handover is where the lead time of this estate actually lives.',
      go: (subject) => ({ path: 'ask', query: subject ?? '', demand: undefined }),
    },
  ],

  exportAs: 'repository-search',
}

const KIND: Record<'attribute' | 'consumer' | 'entity' | 'register', string> = {
  attribute: 'an element in the store',
  consumer: 'a consumer of the estate',
  entity: 'a delivering entity',
  register: 'a register of record',
}

/* ==================================================== 2 · check availability */

/**
 * DO WE HAVE THIS ALREADY, AND FOR WHICH ENTITIES?
 *
 * The seven-degree answer, per entity, with how far back the history goes —
 * because *we have it* and *we have it for four of the six books, one of which
 * only since last year* send a project down two completely different branches,
 * and today the difference is discovered months in.
 */
export const checkAvailability: ActionRun = {
  asks: [
    {
      id: 'which-datum',
      asks: 'Which datum',
      why: 'One element. The answer is a degree, and the degree is decided on the entities delivering it and on whether anybody has agreed what it means.',
      fields: [
        {
          id: 'attribute',
          label: 'The datum',
          kind: 'choice',
          required: true,
          options: attributeOptions,
          placeholder: 'Choose the datum…',
        },
      ],
    },
  ],

  agents: [
    {
      capabilityId: 'availability-readiness',
      reads: 'the store, the physical model and the registrations behind it',
      doing: 'settling which of the seven degrees applies, and on what',
      title: 'Which of the seven degrees, and why that one',
      lead: 'Meaning is settled before supply is even asked about: an element nobody has defined, or one whose term is still on a desk, is not a coverage question at all. Only once the concept holds is it worth asking how much of it arrived, and from whom.',
      emptyBecause:
        'No element in this estate carries that id, so there is nothing to be available or unavailable. An address can outlive the thing it pointed at.',
    },
    {
      capabilityId: 'sourcing-agreement-consistency',
      reads: 'what each entity has delivered, month by month, against what it signed',
      doing: 'reading the depth of history behind each book',
      title: 'How far back it goes, per book',
      lead: 'Coverage is a share of a book at a moment; history is how many months of it there are. A model needs sixty and will accept thirty-six, so an element delivered beautifully for eight months is not available for the thing somebody wants it for — and that is not visible in a percentage.',
      emptyBecause:
        'Nothing delivers this element, so there is no history to be deep or shallow. The gap is a sourcing question rather than a completeness one.',
    },
  ],

  commit: (answers) => one(answers, 'attribute'),

  run: ({ answers, estate, subject }): ActionOutcome => {
    const attributeId = subject ?? one(answers, 'attribute')
    if (findAttribute(attributeId) === null) return {}

    const attribute = attributeById(attributeId)
    /* As the estate stands. See the note at the top of this file. */
    const basis = estate.availabilityBasis(attributeId, CURRENT_PERIOD)
    const term = attribute.orphan ? null : termById(attribute.termId)

    const degrees: ResultRow[] = basis.judged.map((row) => ({
      id: `entity:${row.entityId}`,
      says: `${row.entityName} — ${(row.fraction * 100).toFixed(0)}% of its book carries ${attribute.name.toLowerCase()}, over ${row.historyMonths} ${row.historyMonths === 1 ? 'month' : 'months'} of history as at ${periodLabel(CURRENT_PERIOD)}.`,
      proposal: null,
      notes:
        row.entityId === basis.weakest?.entityId && basis.judged.length > 1
          ? [
              {
                tone: 'warn',
                says: 'The degree for the whole estate was settled on this book.',
                detail:
                  'An answer is only as good as its weakest entity in scope, because a report covering all of them covers this one too — which is why the degree is not an average.',
              },
            ]
          : [],
    }))

    const onboarding: ResultRow[] = basis.onboarding.map((row) => ({
      id: `onboarding:${row.entityId}`,
      says: `${row.entityName} is inside its first year — ${row.historyMonths} ${row.historyMonths === 1 ? 'month' : 'months'} as at ${periodLabel(CURRENT_PERIOD)}, so its figure is a migration figure rather than a steady-state one.`,
      proposal: null,
      notes: [],
    }))

    return {
      'availability-readiness': {
        found: `${estate.availabilityLabel(basis.degree).toLowerCase()} — settled on ${settledOn[basis.reason]}`,
        headline: `${attribute.name} is “${estate.availabilityLabel(basis.degree)}” as the estate stands at ${periodLabel(CURRENT_PERIOD)}, settled on ${settledOn[basis.reason]}${
          term === null ? ', and no lexicon term names it at all' : `, under the lexicon term ${term.name.toLowerCase()}`
        }.`,
        rows:
          degrees.length > 0
            ? degrees
            : [
                {
                  id: 'nobody',
                  says: `Nothing delivers ${attribute.name.toLowerCase()} as at ${periodLabel(CURRENT_PERIOD)}.`,
                  proposal: null,
                  notes: [
                    {
                      tone: 'warn',
                      says: 'The answer is about meaning or sourcing rather than about coverage.',
                      detail: settledOn[basis.reason],
                    },
                  ],
                },
              ],
      },
      'sourcing-agreement-consistency': {
        found:
          basis.onboarding.length === 0
            ? basis.steadyState
              ? 'every book past its first year'
              : 'no book past its first year yet'
            : `${basis.onboarding.length} ${basis.onboarding.length === 1 ? 'book' : 'books'} still inside the first year`,
        headline:
          basis.best === null
            ? undefined
            : `The deepest history behind it is ${basis.best.historyMonths} ${basis.best.historyMonths === 1 ? 'month' : 'months'}, at ${basis.best.entityName}. A model asks for sixty and will argue about thirty-six.`,
        rows:
          onboarding.length > 0
            ? onboarding
            : [
                {
                  id: 'steady',
                  says:
                    basis.best === null
                      ? 'No book delivers it, so there is no history behind it at any depth.'
                      : `Every book in scope is past its first year as at ${periodLabel(CURRENT_PERIOD)}, so the figures above are steady-state rather than migration figures.`,
                  proposal: null,
                  notes: [],
                },
              ],
      },
    }
  },

  seeAlso: [
    {
      label: 'Open it in the estate',
      detail:
        'The element itself, with everything the record holds against it: who asks for it, what stands over it, where it comes from and what it feeds.',
      go: (subject) => ({ destination: 'requirements', do: undefined, selected: subject, demand: undefined, query: '' }),
    },
  ],

  exportAs: 'availability',
}

/**
 * WHY THE DEGREE CAME OUT WHERE IT DID, IN WORDS RATHER THAN AS ITS OWN
 * IDENTIFIER — AND EXPORTED, BECAUSE A SECOND COPY WOULD BE A SECOND ANSWER.
 *
 * A fragment rather than a sentence, because both readers of it put it after
 * *settled on*. The run of its own the agent list opens asks the same agent the
 * same question over a list rather than over one datum, and a wording of its
 * own there would be two sentences about what `not-sourced` means, on two
 * screens, drifting apart from the first time one of them is edited.
 *
 * `AttributeDrawer` writes a third and much longer account of the same reason,
 * with the figures the basis carries in it. That one is a deliberate third
 * register rather than a third copy — it is the paragraph a reader gets having
 * stopped at one element — and it predates both of these.
 */
export const settledOn: Record<string, string> = {
  'no-term': 'the fact that no lexicon term names it at all',
  'term-not-yet-requested': 'the fact that nobody had asked for the term yet',
  'awaiting-approval': 'the term still sitting on somebody’s desk',
  conflict: 'consumers reading the agreed definition differently anyway',
  'not-sourced': 'the fact that no register is registered for it',
  'nothing-delivered': 'the fact that no book delivers it meaningfully',
  'weakest-entity': 'the weakest book in scope',
}

/* =========================================== 3 · explain this transformation */

/**
 * WHAT DOES THIS STEP ACTUALLY DO?
 *
 * Technical lineage is largely delivered by the platform; business lineage is
 * kept by nobody. This is the gap between them — and the answer for a good
 * number of these steps is that nothing anywhere describes what they do, which
 * is what an examiner is told today.
 */
export const explainThisTransformation: ActionRun = {
  asks: [
    {
      id: 'which-step',
      asks: 'Which step',
      why: 'One step of one chain. The ones nobody ever wrote down are in the list and marked as exactly that, because they are the reason the question is worth asking.',
      fields: [
        {
          id: 'step',
          label: 'The step',
          kind: 'choice',
          required: true,
          options: transformationOptions,
          placeholder: 'Choose the step…',
        },
      ],
    },
  ],

  /*
    ONE AGENT WHERE THERE WERE TWO, AND THE SELECTION IS WHY.

    The plain-language reading used to be its own capability — a semantic
    bridge that read transformation logic and said in ordinary words what it
    did to the data — and it was not selected. Its question did not go with it:
    *what happens to this on the way* is the second half of what the lineage
    Q&A agent answers, and an answer to it that could not read a step would be
    a technical graph with a friendly sentence in front of it. So one agent
    reads the step out and places it in the chain, which is one act.
  */
  agents: [
    {
      capabilityId: 'lineage-qa',
      reads: 'the transformation logic, the lexicon terms behind what it touches, and the lineage graph either side of it',
      doing: 'putting the step into ordinary words and placing it in the chain it belongs to',
      title: 'What it does, and what it sits between',
      lead: 'The logic read out and tied back to the terms and the elements it moves — or, where nobody ever wrote it down, that fact stated rather than smoothed over. A step means very little on its own either: what it reads, what it produces, and who is downstream of the product it feeds are what decide whether changing it is an afternoon or a quarter.',
      emptyBecause: 'No step in this estate carries that id, so there is nothing to read and nothing to place.',
    },
  ],

  commit: (answers) => one(answers, 'step'),

  run: ({ answers, estate, subject }): ActionOutcome => {
    const stepId = subject ?? one(answers, 'step')
    if (findTransformation(stepId) === null) return {}

    const step = transformationById(stepId)
    const output = step.output
    /* As the estate stands. See the note at the top of this file. */
    const at = CURRENT_PERIOD
    const product = output.kind === 'data-product' ? dataProductById(output.id) : null
    const dataSets = product === null ? [] : estate.dataSetsDrawingOn(product.id, at)
    const consumers = product === null ? [] : estate.consumersServed(product.id, at)

    const reading: ResultRow[] = [
      {
        id: `step:${step.id}`,
        says: step.documented && step.what !== '' ? `${step.name} — ${step.what}` : `${step.name} — nobody ever wrote down what this does.`,
        proposal: null,
        notes: step.documented
          ? [
              {
                tone: 'plain',
                says: `It runs ${step.where === 'in-platform' ? 'on the platform' : 'off the platform, by hand'}, and has done since ${recordDateLabel(step.since)}.`,
                detail:
                  step.where === 'outside-platform'
                    ? 'A step somebody performs by hand is a step with no log, no version and no owner on the platform — so what it did last month can only be established by asking the person who did it.'
                    : undefined,
              },
            ]
          : [
              {
                tone: 'warn',
                says: 'Undocumented, and it runs every month regardless.',
                detail: `It has run since ${recordDateLabel(step.since)} and nothing anywhere describes it. That is what an examiner is told today, and it is why a definition change that has to pass through this step has to be reasoned through blind.`,
              },
            ],
      },
    ]

    const inputs: ResultRow[] = step.inputs.map((input) => ({
      id: `in:${input.kind}:${input.id}`,
      says:
        input.kind === 'source'
          ? `Reads ${sourceById(input.id).name}, a register of record.`
          : `Reads ${dataProductById(input.id).name}, which something else builds first.`,
      proposal: null,
      notes: [],
    }))

    const produces: ResultRow = {
      id: `out:${output.kind}:${output.id}`,
      says:
        product === null
          ? `Writes back into ${sourceById(output.id).name}.`
          : `Produces ${product.name}, which ${consumers.length === 0 ? 'no consumer is served from' : `serves ${consumers.map((useCaseId) => useCaseById(useCaseId).name).join(' · ')}`} as at ${periodLabel(at)}.`,
      proposal: null,
      notes:
        product === null
          ? []
          : [
              {
                tone: dataSets.length === 0 ? 'warn' : 'plain',
                says:
                  dataSets.length === 0
                    ? 'No consumer data set is drawn from that product.'
                    : `${dataSets.length} consumer ${dataSets.length === 1 ? 'data set is' : 'data sets are'} drawn from that product.`,
                detail:
                  dataSets.length === 0
                    ? 'Anybody reading this is taking an extract that nothing here records — which is how a change to this step reaches a report nobody thought to tell.'
                    : dataSets.map((set) => set.name).join(' · '),
              },
            ],
    }

    return {
      'lineage-qa': {
        found: `${step.documented ? 'a description somebody wrote' : 'no description anywhere'}, ${step.inputs.length} in, one out`,
        headline: step.documented
          ? `${step.name} sits between ${step.inputs.length} ${step.inputs.length === 1 ? 'input' : 'inputs'} and one output, as at ${periodLabel(at)}.`
          : `This step exists only as code. It runs; it cannot be explained — which is the gap this capability is for. It sits between ${step.inputs.length} ${step.inputs.length === 1 ? 'input' : 'inputs'} and one output, as at ${periodLabel(at)}.`,
        rows: [...reading, ...inputs, produces],
      },
    }
  },

  exportAs: 'what-this-step-does',
}

/* ======================================================= 4 · show the rules */

/**
 * WHICH RULES WATCH THIS, AND WHAT DO THEY CHECK?
 *
 * Or — and this is the answer worth the most — the fact that there are none.
 * An element nothing watches does not announce itself; it looks exactly like an
 * element everything is fine with.
 */
export const showTheRules: ActionRun = {
  asks: [
    {
      id: 'which-datum',
      asks: 'Which datum',
      why: 'One element. Rules stand over elements, and whether anything stands over this one is the answer rather than a detail of it.',
      fields: [
        {
          id: 'attribute',
          label: 'The datum',
          kind: 'choice',
          required: true,
          options: attributeOptions,
          placeholder: 'Choose the datum…',
        },
      ],
    },
  ],

  agents: [
    {
      capabilityId: 'smart-control-framework',
      reads: 'the control framework, the rule set and the critical-element register',
      doing: 'listing what stands over it, and what does not',
      title: 'What stands over it today',
      lead: 'The rules in force and the frameworks claiming them, or the plain statement that nothing is watching. Set arithmetic over registers the bank already has — the half of this capability that costs least and finds most, and the one that turns a feeling into a priority list.',
      emptyBecause:
        'No rule in this estate stands over that element as at the latest close, and no control claims it. That is the finding rather than an empty panel: nothing is watching it, and nothing would tell anybody if that stopped being all right.',
    },
    {
      capabilityId: 'dq-monitoring',
      reads: 'the runs behind those rules and the shape of the data over time',
      doing: 'asking what the rules would not catch',
      title: 'What these rules would not catch',
      lead: 'Rule-based checks catch what somebody thought of. This is the other half: the categories nothing here covers, and what has actually been deviating, so that “it is watched” does not quietly become “it is fine”.',
      emptyBecause:
        'Nothing runs over this element, so there is no run history to read a pattern out of. Where nothing is checked, there is nothing for a pattern to be an exception to.',
    },
  ],

  commit: (answers) => one(answers, 'attribute'),

  run: ({ answers, estate, subject }): ActionOutcome => {
    const attributeId = subject ?? one(answers, 'attribute')
    if (findAttribute(attributeId) === null) return {}

    const attribute = attributeById(attributeId)
    /* As the estate stands. See the note at the top of this file. */
    const at = CURRENT_PERIOD
    const rules = rulesForAttributeAsAt(attributeId, at)
    const standing = controlsForAttribute(attributeId)
    const deviations = estate.deviationsForAttribute(attributeId, at)
    const assurance = estate.assuranceOf([attributeId], at)
    const why = whyNoControlAsAt(attributeId, at)

    const ruleRows: ResultRow[] =
      rules.length > 0
        ? rules.map((rule) => ({
            id: `rule:${rule.id}`,
            says: `${rule.checks} — a ${rule.category} check, in force since ${recordDateLabel(rule.inForceFrom)}.`,
            proposal: null,
            notes: standing
              .filter((control) => control.requires.includes(rule.category))
              .map((control) => ({
                tone: 'plain' as const,
                says: `${regimeLabel(control.regime)} requires a ${rule.category} check here, and ${control.signedBy} signs for it.`,
              })),
          }))
        : [
            {
              id: 'nothing-watching',
              says: `Nothing checks ${attribute.name.toLowerCase()} as at ${periodLabel(at)}.`,
              proposal: null,
              notes: [
                {
                  tone: attribute.cde ? 'conflict' : 'warn',
                  says: attribute.cde
                    ? 'It is a critical data element and nothing is watching it.'
                    : 'Nothing is watching it, and nothing would say so.',
                  detail:
                    why === null
                      ? 'No control claims it and no rule runs over it, so there is nothing to have found anything.'
                      : NO_CONTROL[why],
                },
              ],
            },
          ]

    const gaps: ResultRow[] = [
      {
        id: 'what-is-not-covered',
        says:
          assurance.uncovered === 0
            ? `Every framework claiming ${attribute.name.toLowerCase()} has something behind it as at ${periodLabel(at)} — ${assurance.rules} ${assurance.rules === 1 ? 'check' : 'checks'} under ${assurance.controls} ${assurance.controls === 1 ? 'control' : 'controls'}.`
            : `It is a critical element with nothing standing over it as at ${periodLabel(at)}, so there is no check for a pattern to be an exception to.`,
        proposal: null,
        notes: [],
      },
      {
        id: 'what-has-been-deviating',
        says:
          deviations.length === 0
            ? `No check over ${attribute.name.toLowerCase()} deviated in ${periodLabel(at)}.`
            : `${deviations.length} ${deviations.length === 1 ? 'check' : 'checks'} over ${attribute.name.toLowerCase()} deviated in ${periodLabel(at)}, on ${deviations.reduce((total, deviation) => total + deviation.recordsDeviating, 0).toLocaleString('en-GB')} records.`,
        proposal: null,
        notes:
          deviations.length === 0
            ? []
            : [
                {
                  tone: 'warn',
                  says: 'A rule-based check found these. Nothing here is looking for what nobody thought to check.',
                  detail: deviations
                    .map(
                      (deviation) =>
                        `Deviating since ${periodLabel(deviation.deviatingSince)} at one book — ${deviation.note}`,
                    )
                    .join(' '),
                },
              ],
      },
    ]

    return {
      'smart-control-framework': {
        found:
          rules.length === 0
            ? 'nothing watching it at all'
            : `${rules.length} ${rules.length === 1 ? 'rule' : 'rules'}, under ${standing.length} ${standing.length === 1 ? 'framework' : 'frameworks'}`,
        headline:
          rules.length === 0
            ? `Nothing stands over ${attribute.name.toLowerCase()} as at ${periodLabel(at)}${attribute.cde ? ', and it is a critical data element' : ''}.`
            : `${rules.length} ${rules.length === 1 ? 'rule stands' : 'rules stand'} over ${attribute.name.toLowerCase()} as at ${periodLabel(at)}, claimed by ${standing.length === 0 ? 'no control framework' : standing.map((control) => regimeLabel(control.regime)).join(' · ')}.`,
        rows: ruleRows,
      },
      'dq-monitoring': {
        found:
          deviations.length === 0
            ? 'nothing deviating, and nothing looking beyond the rules'
            : `${deviations.length} ${deviations.length === 1 ? 'deviation' : 'deviations'} the rules did catch`,
        rows: gaps,
      },
    }
  },

  exportAs: 'rules-standing-over-it',
}

/** Why nothing stands over an element, in words rather than as its own identifier. */
const NO_CONTROL: Record<string, string> = {
  'nothing-checks-it':
    'No check in force reads it, so a framework claiming it is claiming something nothing discharges. The obligation exists on paper and nothing satisfies it.',
  'no-framework-claims-it':
    'No consumer asking for it sits inside a control framework, so nothing is required to watch it and nothing does. That is a decision that has never been taken by anybody, and nowhere records it.',
  'the-checks-it-has-are-not-the-ones-asked-for':
    'It is checked, and not for the categories the framework over it asks for. Checked and uncovered are different states, and the first is regularly mistaken for the second.',
}
