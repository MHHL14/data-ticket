import type { ActionOutcome, ActionRun, ResultNote, ResultRow } from '../model/actions'
import { attributeById, findAttribute } from '../model/attributes'
import { termById } from '../model/terms'
import { controlsForAttribute, regimeLabel, whyNoControlAsAt } from '../model/controls'
import { rulesForAttributeAsAt } from '../model/dqRules'
import { periodLabel } from '../model/periods'
import { attributeOptions, one } from './shared'

/**
 * WHICH QUALITY DEMANDS FOLLOW FROM THIS?
 *
 * Two agents, and between them they answer the question in both directions.
 * The **quality requirements agent** works forwards from the definition and the
 * criticality: what would have to be true of this datum for the definition to
 * hold, drafted so that nobody has to think it up from nothing. The **coverage
 * agent** works backwards from what is already there: which of those checks
 * exist, which frameworks claim the element, and whether the two of them line
 * up.
 *
 * **The backwards half is what stops the forwards half doing harm.** An agent
 * that drafted five checks for an element three checks already stand over would
 * be adding controls to the population that has too many while the population
 * with none stays uncovered — which is precisely the finding the coverage
 * analysis exists to make. So the drafts are filtered against what is written,
 * and the block says what it did not draft as well as what it did.
 *
 * **Nothing is drafted out of prose.** A check is proposed because of something
 * the record says about the datum — that it is derived, that it is critical,
 * that a term names it at all — never because a sentence in a definition was
 * read by something claiming to understand it. See `draftChecks`.
 */
export const proposeDqRequirements: ActionRun = {
  asks: [
    {
      id: 'which-datum',
      asks: 'Which datum',
      why: 'The checks follow from what this particular datum is: whether a term defines it, whether it is computed, and whether anything critical reads it. One at a time, because a regime drafted over a list is a regime nobody signs.',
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
      capabilityId: 'control-quality-requirements',
      reads: 'the lexicon definition, the critical-element registration and the control framework',
      doing: 'working out what would have to be true for the definition to hold',
      title: 'The checks that follow from the definition',
      lead: 'Drafted, never written. Each one names what in the record put it on the list, so that a control owner is reviewing a proposal rather than accepting a suggestion.',
      emptyBecause:
        'Every check that follows from this definition has already been written. That is the good answer to this question and it is rarer than the other one.',
    },
    {
      capabilityId: 'smart-control-framework',
      reads: 'the critical-element registration, the control framework and the rule catalogue',
      doing: 'checking what already stands over this, and what does not',
      title: 'What already stands over it',
      lead: 'The other direction, and the one that stops the first doing harm: an element three checks already cover does not need five more, and the elements with none are where the drafting is worth doing.',
      emptyBecause:
        'No attribute in this estate carries that id, so there is nothing to have a control over. An address can outlive the thing it pointed at.',
    },
  ],

  commit: (answers) => one(answers, 'attribute'),

  run: ({ answers, estate, period, subject }): ActionOutcome => {
    const attributeId = subject ?? one(answers, 'attribute')
    if (findAttribute(attributeId) === null) return {}

    const attribute = attributeById(attributeId)
    const term = attribute.orphan ? null : termById(attribute.termId)
    const existing = rulesForAttributeAsAt(attributeId, period)
    const controls = controlsForAttribute(attributeId)
    const drafts = estate.dqDrafts(attributeId, period)

    /* ------------------------------------------- the quality requirements agent */

    /**
     * One proposal per drafted check, matched to its draft by category.
     *
     * Both come out of the same derivation — see `derive/dqRequirements.ts` —
     * so the row and the card cannot come to disagree about what was drafted.
     * A declaration that drafted the checks itself and asked for the proposals
     * separately would be two answers to one question, which is the failure
     * this project has now found six times.
     */
    const proposals = estate.dqCheckProposals(attributeId, period)

    const proposed: ResultRow[] = drafts.map((draft) => {
      const proposal =
        proposals.find(
          (candidate) => candidate.effect.kind === 'settle-check' && candidate.effect.category === draft.category,
        ) ?? null

      return {
        id: `draft:${draft.category}`,
        says: `${draft.category} — ${draft.checks}`,
        proposal,
        /*
          WHY THIS CHECK IS ON THE LIST, SAID ONCE.

          It was a note under the row and the first line of the card's basis,
          which put the same paragraph on the screen twice, two inches apart —
          and read cold that does not look like a layout repeating itself, it
          looks like two different reasons that happen to be identical. The
          basis is where it belongs, because it travels with the proposal into
          the export; the note stays only where there is no card to carry it.
        */
        notes:
          proposal === null
            ? [{ tone: 'plain' as const, says: 'Why this one, and not one somebody thought of.', detail: draft.because }]
            : [],
      }
    })

    /* ------------------------------------------------- the coverage agent */

    const why = whyNoControlAsAt(attributeId, period)

    const standing: ResultRow[] = [
      {
        id: `rules:${attributeId}`,
        says:
          existing.length === 0
            ? `No quality check stands over ${attribute.name.toLowerCase()} as at ${periodLabel(period)}.`
            : `${existing.length} ${existing.length === 1 ? 'check stands' : 'checks stand'} over ${attribute.name.toLowerCase()} as at ${periodLabel(period)}: ${existing.map((rule) => rule.category).join(' · ')}.`,
        proposal: null,
        notes:
          existing.length === 0
            ? []
            : [
                {
                  tone: 'plain',
                  says: 'What each of them checks today.',
                  table: {
                    caption: `Checks in force over ${attribute.name}`,
                    head: ['Kind', 'What it checks'],
                    rows: existing.map((rule) => [rule.category, rule.checks]),
                  },
                },
              ],
      },
      {
        id: `controls:${attributeId}`,
        says:
          controls.length === 0
            ? `No control framework claims ${attribute.name.toLowerCase()}.`
            : `${controls.map((control) => regimeLabel(control.regime)).join(' · ')} ${controls.length === 1 ? 'claims' : 'claim'} it, so it carries ${controls.length === 1 ? 'that regime' : 'those regimes'} and the attestation cycle behind ${controls.length === 1 ? 'it' : 'them'}.`,
        proposal: null,
        notes: coverageNote(attribute.cde, controls.length, existing.length, why === null ? null : estate.saysWhyNoControl(why)),
      },
    ]

    return {
      'control-quality-requirements': {
        found:
          drafts.length === 0
            ? 'nothing left to draft'
            : `${drafts.length} ${drafts.length === 1 ? 'check' : 'checks'} drafted from the definition${attribute.cde ? ' and the critical status' : ''}`,
        /*
          AND THE WORDING IS ONLY "IN FORCE" WHERE SOMEBODY APPROVED IT.

          This said "against the reading of X in force at June 2026" for every
          datum with a term, including the ones whose term has sat in the
          approval queue for three years — with the card two lines below saying,
          correctly, that nobody has agreed the wording. One screen, two answers
          to whether the bank is bound by a definition.
        */
        headline:
          drafts.length === 0
            ? undefined
            : `${drafts.length} drafted, ${existing.length} already written${
                term === null
                  ? ', and no lexicon term to validate against'
                  : estate.approvedAsAt(term, period)
                    ? `, against the reading of ${term.name.toLowerCase()} in force at ${periodLabel(period)}`
                    : `, against a wording of ${term.name.toLowerCase()} that nobody has agreed as at ${periodLabel(period)}`
              }.`,
        rows: proposed,
      },
      'smart-control-framework': {
        found: `${existing.length} ${existing.length === 1 ? 'check' : 'checks'} and ${controls.length} ${controls.length === 1 ? 'framework' : 'frameworks'} standing over it today`,
        headline:
          attribute.cde && existing.length === 0
            ? 'A critical data element with nothing standing over it. That is the population the Smart Control Framework exists to count.'
            : undefined,
        rows: standing,
      },
    }
  },

  exportAs: 'proposed-dq-requirements',
}

/**
 * What the absence of a control means here, which is not the same thing in
 * every case.
 *
 * Handed the reason as the sentence rather than as the identifier. It used to
 * take `NoControlReason` and print it, so a reader was shown
 * `nothing-checks-it` — a model key, hyphens and all — inside an otherwise
 * plain-English paragraph. The sentence for each reason already existed in
 * `derive/coverageOfControls.ts`; this asks for it.
 */
function coverageNote(
  cde: boolean,
  controls: number,
  checks: number,
  why: string | null,
): ResultNote[] {
  if (cde && controls === 0) {
    return [
      {
        tone: 'warn',
        says: 'Critical, and no framework claims it.',
        detail: `${why === null ? '' : `${why} `}A critical element outside every control framework is not a gap somebody created — it is one nobody has been made responsible for, which is why it goes on a named desk rather than into a footnote.`,
      },
    ]
  }

  if (controls > 1) {
    return [
      {
        tone: 'warn',
        says: 'More than one framework stands over it.',
        detail:
          'Two regimes over one element is the other half of the coverage finding, and it costs real money: the same datum gets attested twice on two cycles, while elements with nothing over them stay uncovered.',
      },
    ]
  }

  if (controls > 0 && checks === 0) {
    return [
      {
        tone: 'warn',
        says: 'Claimed by a framework, and no check was ever written for it.',
        detail:
          'A control that asks for a check nobody wrote is covered on paper and unwatched in practice, which is the more dangerous of the two shapes — because it reports as covered.',
      },
    ]
  }

  return []
}
