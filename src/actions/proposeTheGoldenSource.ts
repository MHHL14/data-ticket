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
 * also happens to sit, and where two candidates contradict each other. It does
 * not resolve the contradiction and it must not appear to: two registers both
 * claiming to be the record for one datum is a decision for a person, and an
 * agent that picked one would be settling a governance question by sorting a
 * list.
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

    const claims: ResultRow[] = golden.candidates.map((claim) => ({
      id: `claim:${claim.source.id}`,
      says: `${claim.source.name} — ${claim.claim} Registered as the record for it since ${recordDateLabel(claim.from)}.`,
      proposal: null,
      notes:
        golden.status === 'contested'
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
              proposal: null,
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

    const amendments: ResultRow[] = scope.map((entityId) => {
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
        says:
          golden.status === 'none'
            ? `Register a source for ${attribute.name.toLowerCase()} and add it to the delivery agreement of ${entity.name} from ${periodLabel(from)}. Nothing is signed here: it goes to Data Sourcing, and that wait is the longest of the three this environment records.`
            : `Extend the delivery agreement of ${entity.name} to carry ${attribute.name.toLowerCase()} from ${periodLabel(from)}, against ${
                golden.source === null ? 'whichever of the two claimants is settled on' : golden.source.name
              }. Written through the authorised source list and the feed definition at the same time, because a change made in one of the three is what makes the three diverge.`,
        proposal: null,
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
            : `${scope.length} ${scope.length === 1 ? 'agreement' : 'agreements'} to amend, and ${drift.length} ${drift.length === 1 ? 'place' : 'places'} where the artefacts already disagree`,
        headline:
          scope.length === 0
            ? undefined
            : `${scope.length} delivery ${scope.length === 1 ? 'agreement' : 'agreements'} would change, from ${periodLabel(from)}. None of it is signed here.`,
        rows: amendments,
      },
    }
  },

  exportAs: 'proposed-golden-source',
}
