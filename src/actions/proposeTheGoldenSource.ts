import type { ActionOutcome, ActionRun, ResultNote, ResultRow } from '../model/actions'
import { attributeById, findAttribute } from '../model/attributes'
import { entityById } from '../model/entities'
import { periodLabel, recordDateLabel } from '../model/periods'
import type { DriftSide } from '../derive/sourcing'
import { LAST_PERIOD, attributeOptions, entityOptions, many, one } from './shared'

/**
 * The three places one arrangement is written down, named functionally. A
 * reader has to be able to tell which two of them disagree, and "DSA" would
 * name a system rather than a kind of document.
 */
const ARTEFACT = (side: DriftSide): string =>
  ({
    'data-sharing-agreement': 'the delivery agreement',
    'standard-feed-definition': 'the feed definition',
    'source-registrations': 'the authorised source list',
    'what-arrived': 'what actually arrived',
  })[side]

/**
 * WHERE SHOULD THIS COME FROM?
 *
 * Two agents, and the division between them is the design's own. The **golden
 * source agent** says where a datum genuinely originates rather than where it
 * also happens to sit, and where two candidates contradict each other it puts
 * the contradiction on the table whole — and then proposes, with the one thing
 * that separates the two claimants said out loud and three buttons under it.
 *
 * **The proposal is the human gate, not a way past it.** This comment used to
 * say the agent must not resolve a contest and must not appear to, which is
 * right about resolving and was wrong about proposing: it left a cell called
 * *Propose the golden source* with nothing to accept, adjust or reject, which
 * is the criticism this whole environment answers surviving inside the answer
 * to it. Rung three of the ladder is *propose*, and what makes it rung three
 * rather than rung six is exactly that a person still decides. What the agent
 * may not do is pick one quietly, and it does not: the claim of the other
 * register is printed beside it, the reasoning is precedence and says so, and
 * the one thing that would settle the question outright — where the datum is
 * created — is named as something this estate does not hold.
 *
 * The **sourcing agreement agent** does the other half, and the two halves are
 * different kinds of work. Writing a proposed change through every artefact
 * that records it — the delivery agreement, the authorised source list, the
 * feed definition — is automation. Noticing that those three already disagree
 * with each other today is not, and it is the thing nobody does, because they
 * are three documents maintained by three people.
 *
 * **Nothing here is signed.** The amendment comes back in draft with the desk
 * it would go to, exactly as the intake's does, because a delivery agreement is
 * a contract with a supplier and it is signed by people on their own timetable.
 * That wait is the longest of the three this environment records.
 */
export const proposeTheGoldenSource: ActionRun = {
  asks: [
    {
      id: 'which-datum',
      asks: 'Which datum needs a source',
      why: 'One at a time, because the answer is a register and a contract rather than a list — and a screen that answered for forty of them at once would be a report nobody acts on.',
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
    {
      id: 'for-whom',
      asks: 'For which scope, and from when',
      why: 'A delivery agreement is per entity and dated. What comes back is an amendment to particular agreements from a particular period, not a statement about the estate in general.',
      fields: [
        { id: 'entities', label: 'Entities', kind: 'multi', options: entityOptions },
        {
          id: 'from',
          label: 'From',
          kind: 'period',
          initial: LAST_PERIOD,
          /*
            SAID OUT LOUD, BECAUSE THIS BOX DOES TWO THINGS.

            It is the month the amendment would take effect from, and it is also
            the month the record is read at — the shell runs every agent at the
            month a declaration asks for, which is what stops one action showing
            a June answer under a March filename. That is right, and it is not
            what a box labelled "From" looks like it does: set it to a month
            before a registration was withdrawn and the agent proposes sourcing
            against the withdrawn register, correctly and without appearing to.
            A reader who was not told has no way to work that out from the
            answer, so they are told before they set it.
          */
          help: 'Both the month the amendment would run from and the month the record is read at, which are the same question: what was registered then is what an agreement starting then would have to name.',
        },
      ],
    },
  ],

  agents: [
    {
      capabilityId: 'golden-source',
      reads: 'the source registrations, the lineage graph and the standard feed definitions',
      doing: 'working out where this genuinely originates',
      title: 'Where this genuinely originates',
      lead: 'The register of record, with what it claims and from when — and where two registers both claim it, the contest rather than a choice between them.',
      emptyBecause:
        'No attribute in this estate carries that id, so there is nothing to find a register for. An address can outlive the thing it pointed at.',
    },
    {
      capabilityId: 'sourcing-agreement-consistency',
      reads: 'the delivery agreements, the authorised source lists and the feed definitions',
      doing: 'drafting the amendment and comparing the three artefacts against each other',
      title: 'The amendment, in draft — and where the artefacts already disagree',
      lead: 'The change written through every place it is recorded, which is automation; and the places those records already contradict each other today, which is not, and which nobody checks because they are three documents kept by three people.',
      emptyBecause:
        'No entity was named, so there is no delivery agreement to amend and nothing to compare. Pick a scope above and this fills in.',
    },
  ],

  commit: (answers) => one(answers, 'attribute'),

  run: ({ answers, estate, period, subject }): ActionOutcome => {
    const attributeId = subject ?? one(answers, 'attribute')
    if (findAttribute(attributeId) === null) return {}

    const attribute = attributeById(attributeId)
    const golden = estate.goldenSourceAsAt(attributeId, period)
    const scope = many(answers, 'entities')
    const from = (one(answers, 'from') || LAST_PERIOD) as typeof LAST_PERIOD

    /* ------------------------------------------------- the golden source agent */

    /**
     * The proposal goes on the row of the register it names, and on no other.
     *
     * Two claim rows and one proposal: putting it under both would offer the
     * same decision twice, and putting it under the block instead of under a
     * row would take it away from the claim it is about — which is the one
     * thing a reader compares it against.
     */
    const proposed = estate.goldenSourceProposal(attributeId, period)
    const namesThisRegister = (sourceId: string): boolean =>
      proposed !== null && proposed.effect.kind === 'settle-source' && proposed.effect.sourceId === sourceId

    const claims: ResultRow[] = golden.candidates.map((claim, at) => ({
      id: `claim:${claim.source.id}`,
      says: `${claim.source.name} — ${claim.claim} Registered as the record for it since ${recordDateLabel(claim.from)}.`,
      proposal: namesThisRegister(claim.source.id) ? proposed : null,
      /*
        THE CONTEST IS ONE FACT, SO IT IS STATED ONCE.

        It was attached to every claim row, so a contest between two registers
        printed the same paragraph and the same two-row table twice on one
        screen — which reads as two findings rather than as one said twice. It
        belongs on the first claim, where the proposal is, because that is where
        somebody is about to act on it.
      */
      notes:
        golden.status === 'contested' && at === 0
          ? [
              {
                tone: 'conflict',
                says: `Two registers both claim to be the record for ${attribute.name.toLowerCase()}.`,
                detail:
                  'Which one this report reads is a decision for a person, not something the environment can settle. What it can do is put the contradiction on the table inside a minute instead of inside a fortnight of asking around — and say that until somebody settles it, two chains lead back to two different origins for one figure.',
                list: golden.candidates.map((candidate) => ({
                  what: candidate.source.name,
                  says: candidate.claim,
                })),
              } satisfies ResultNote,
            ]
          : [],
    }))

    /* Where it is also held, which is not the same question and must not be answered as if it were. */
    const alsoHeld: ResultRow[] = golden.alsoHeldIn.map((claim) => ({
      id: `also:${claim.source.id}`,
      says: `${claim.source.name} also holds it, and is the record of nothing. Half an estate reads a datum from a store like this; reading it there does not make it the origin, and treating a copy as a source is how a chain comes to end in the wrong place.`,
      proposal: null,
      notes: [],
    }))

    const nothing: ResultRow[] =
      golden.status === 'none'
        ? [
            {
              id: 'none',
              says: `No register of record is registered for ${attribute.name.toLowerCase()} as at ${periodLabel(period)}.`,
              /*
                And the proposal that follows from that, which names no register
                because there is none to name. What it proposes is the search —
                the one act available — with what naming a register would have
                needed written on it rather than a candidate invented to fill
                the space.
              */
              proposal: proposed,
              notes: [
                {
                  tone: 'warn',
                  says: 'This is a source to find and an agreement to negotiate, not a mapping to draw.',
                  detail: `${
                    golden.alsoHeldIn.length === 0
                      ? 'Nothing anywhere is registered as holding it either'
                      : `${golden.alsoHeldIn.length} stores hold it and none of them is the record of anything`
                    }. That is the fifth of the seven degrees — agreed, modelled, and nobody ever went and got it — and it is the expensive end of this question by an order of magnitude.`,
                },
              ],
            },
          ]
        : []

    /* ------------------------------------------ the sourcing agreement agent */

    const drift = scope.flatMap((entityId) =>
      estate.agreementDrift(entityId, period).map((row) => ({ entityId, row })),
    )

    /**
     * WHAT THE AGREEMENT SAYS TODAY, AND — ONLY WHERE IT DOES NOT ALREADY
     * PROVIDE FOR THE DATUM — THE AMENDMENT AS SOMETHING TO TAKE.
     *
     * The row used to propose extending every agreement in scope whether or not
     * it already carried the datum, which for an entity that had agreed to send
     * it years ago was an amendment to a contract that needed none. The three
     * artefacts are compared first now, and where all three already provide for
     * it the row says so and offers nothing — because an environment that asks
     * somebody to sign a change to nothing is worse than one that says there is
     * nothing to sign.
     */
    const drafted = scope.map((entityId) => ({
      entityId,
      draft: estate.amendmentFor(attributeId, entityId, from, golden.source?.id ?? null),
      amendment: estate.agreementAmendmentProposal(attributeId, entityId, period, from),
    }))

    const toAmend = drafted.filter((entry) => entry.amendment !== null).length

    const amendments: ResultRow[] = drafted.map(({ entityId, draft, amendment }) => {
      const entity = entityById(entityId)
      const theirs = drift.filter((entry) => entry.entityId === entityId)

      const notes: ResultNote[] =
        theirs.length === 0
          ? []
          : [
              {
                tone: 'warn',
                says: `${theirs.length} ${theirs.length === 1 ? 'place where the artefacts already disagree' : 'places where the artefacts already disagree'} for ${entity.name}.`,
                detail:
                  'Not caused by this change and not fixed by it. The delivery agreement, the authorised source list and the feed definition describe one arrangement and are maintained by hand in three documents by three people, so they drift — and nothing today compares them.',
                table: {
                  caption: `Where the artefacts disagree for ${entity.name}`,
                  head: ['What disagrees', 'Between which two records'],
                  rows: theirs.map((entry) => [entry.row.what, entry.row.between.map(ARTEFACT).join(' and ')]),
                },
              },
            ]

      return {
        id: `amend:${entityId}`,
        says: !draft.inForce
          ? `${entity.name} has no delivery agreement in force as at ${periodLabel(from)}, so there is nothing to amend from that month. An entity that was not delivering did not fail to deliver this.`
          : draft.changes.length === 0
            ? `The delivery agreement of ${entity.name} already provides for ${attribute.name.toLowerCase()} from ${periodLabel(from)} — named in scope, carried by the feed definition, and taken from a register the authorised source list names. There is nothing here to amend, which is the answer this question is least often given.`
            : `${draft.changes.length} ${draft.changes.length === 1 ? 'change' : 'changes'} to ${draft.touches.length} of the three artefacts that describe the delivery of ${entity.name} — ${draft.touches.map(ARTEFACT).join(' and ')} — would make ${attribute.name.toLowerCase()} provided for from ${periodLabel(from)}. All three are prose, kept by three people, which is why a change made in one of them is what makes the three diverge.`,
        proposal: amendment,
        notes,
      }
    })

    return {
      'golden-source': {
        found:
          golden.status === 'none'
            ? 'no register of record at all'
            : golden.status === 'contested'
              ? `${golden.candidates.length} registers both claiming it`
              : `${golden.source!.name}, registered as the record for it`,
        headline:
          golden.status === 'none'
            ? `Nothing is registered as the record for ${attribute.name.toLowerCase()} as at ${periodLabel(period)}.`
            : golden.status === 'contested'
              ? `Two authoritative claims on one datum as at ${periodLabel(period)}. That is a contest, not a choice.`
              : /*
                  The nought said in words, under the rule the register list
                  follows: "and 0 other stores hold it without being the record
                  of anything" is a nought inside a negative clause, and a
                  reader has to unpick two of them to arrive at "it is only in
                  one place", which is the plainest thing on the screen.
                */
                `${golden.source!.name} is the register of record as at ${periodLabel(period)}${
                  golden.alsoHeldIn.length === 0
                    ? ', and it is the only place in the estate that holds it.'
                    : `, and ${golden.alsoHeldIn.length} other ${golden.alsoHeldIn.length === 1 ? 'store holds' : 'stores hold'} it without being the record of anything.`
                }`,
        rows: [...nothing, ...claims, ...alsoHeld],
      },
      'sourcing-agreement-consistency': {
        found:
          scope.length === 0
            ? 'no entity named, so no agreement to amend'
            : `${toAmend} of ${scope.length} ${scope.length === 1 ? 'agreement' : 'agreements'} to amend, and ${drift.length} ${drift.length === 1 ? 'place' : 'places'} where the artefacts already disagree`,
        headline:
          scope.length === 0
            ? undefined
            : toAmend === 0
              ? `Every agreement in scope already provides for ${attribute.name.toLowerCase()} as at ${periodLabel(from)}. Nothing would have to be signed, which is worth as much as a list of changes and is said less often.`
              : `${toAmend} delivery ${toAmend === 1 ? 'agreement' : 'agreements'} would change, from ${periodLabel(from)}. None of it is signed here: what a decision does is put the draft on a desk.`,
        rows: amendments,
      },
    }
  },

  exportAs: 'proposed-golden-source',
}
