import type { AgentAnswer, ResultRow, Runnable } from '../model/actions'
import { chainRun, handedOn, type ChainInput } from '../model/chain'
import { attributeById } from '../model/attributes'
import { entityById } from '../model/entities'
import { periodLabel } from '../model/periods'
import { attributeOptions, LAST_PERIOD, many } from '../actions/shared'
import { carrying, knownBy, population } from './shared'

/**
 * SOURCE A DATA GAP — WHERE THE FIRST SITUATION ENDS.
 *
 * `availability → golden source → sourcing agreement`. Availability said no;
 * this is what happens next, and it is the longest lead time in the whole
 * estate: a delivery agreement is weeks of other people's time, and starting it
 * late is the one delay nothing downstream can absorb.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * THE CONDITION THIS WHOLE DESIGN IS ARGUED ON
 * ─────────────────────────────────────────────────────────────────────────
 *
 * *"Runs only for what availability cannot answer at home."* The golden source
 * agent is the one that goes looking outside the domain, and it starts only
 * where the agent before it came back short — which is precisely the behaviour
 * that makes it affordable to buy. So the condition is declared with the agent
 * and **evaluated against what availability actually handed over**: ask about
 * three attributes the estate already holds and it stands down, saying which
 * three and that they are all present at home.
 *
 * That is why the chain asks for the data first and the source second, rather
 * than the other way round: an agent that went looking for a register before
 * anybody had asked the store would be paying to answer a question that had
 * already been answered for nothing.
 *
 * **The golden source agent may not lean on the supervisor.** *Authoritative*
 * appears once in BCBS 239 — *"should strive towards"* — and nowhere in the ECB
 * guide. What is actually required is owners, uniform definitions and lineage
 * at attribute level, so what this agent shows is the register that claims the
 * datum and the contest where two of them do, and it leaves the choice to a
 * person. There is no published scoring model and none is invented here.
 */

const GAPS = ['the datum', 'what the store could answer', 'what it would take'] as const
const CANDIDATES = ['the datum', 'the register of record', 'what it claims'] as const

export const sourceADataGap: Runnable = {
  id: 'source-a-data-gap',
  situationId: 'source-a-data-gap',
  question: 'We do not have this. Where would we get it, and from whom?',
  button: 'Source a data gap',
  returns:
    'what the store cannot answer at home, the register that claims each of those — or the fact that none does — and the delivery agreement that would have to change, per supplier',

  runs: chainRun({
    exportAs: 'sourcing-a-gap',
    knows: knownBy('source-a-data-gap'),

    asks: [
      {
        id: 'which-attributes',
        asks: 'Which data',
        why: 'One row per datum. The answer is per datum and per supplier, because an agreement is signed with a supplier and not with a report.',
        fields: [
          {
            id: 'attributes',
            label: 'The data you cannot get',
            kind: 'multi',
            required: true,
            options: attributeOptions,
            help: 'Take them from an open use case, or pick them here. What the store already answers for is dropped by the first agent rather than carried through the chain.',
          },
          {
            id: 'from',
            label: 'Wanted from',
            kind: 'period',
            initial: LAST_PERIOD,
            help: 'The month an agreement would run from, and the month the record is read at — what was registered then is what an agreement starting then would have to name.',
          },
        ],
      },
    ],

    agents: [
      {
        capabilityId: 'availability-readiness',
        reads: 'the store and the physical model, over the entities and the basis you registered',
        doing: 'asking the store what it can already answer',
        title: 'What the store can answer at home',
        lead: 'The seven degrees, per datum. What comes back usable is finished here and goes no further down the chain — which is the point of asking first.',
        emptyBecause: 'No datum was named, so there is nothing to ask the store about.',

        answers: ({ answers, estate, known, period }): AgentAnswer => {
          const wanted = many(answers, 'attributes')
          /*
            The perimeter this bank registered, and the store is asked about
            exactly it. This chain has no scope of its own to narrow by — it is
            asked about data rather than about a report — so the registered
            perimeter is the population, and the line below already said the
            answer was over that many entities while the degrees were settled
            over every delivering entity in the record.
          */
          const scope = population(known)

          const read = wanted.map((attributeId) => {
            const basis = estate.availabilityBasis(attributeId, period, scope)
            return { attributeId, basis, takes: estate.whatItWouldTake(basis.degree) }
          })

          const rows: ResultRow[] = read.map((entry) => ({
            id: `degree:${entry.attributeId}`,
            says: `${attributeById(entry.attributeId).name} — ${estate.availabilityLabel(entry.basis.degree).toLowerCase()} as at ${periodLabel(period)}${
              entry.basis.weakest === null
                ? ', with nothing delivering for it'
                : `, settled on ${entry.basis.weakest.entityName} at ${Math.round(entry.basis.weakest.fraction * 100)}%`
            }.`,
            /*
              THE THREE THINGS A SEVEN-DEGREE ANSWER HAS, WHICH A SENTENCE HIDES.

              Which degree, and which book decided it — read down two columns
              rather than through one sentence per datum that opens the same way
              every time. What it would take is not a fourth column: the shell
              draws the standing at the end of every row, and two columns saying
              one thing is the contradiction this environment cannot afford on
              its own screen.
            */
            cells: [
              attributeById(entry.attributeId).name,
              estate.availabilityLabel(entry.basis.degree),
              entry.basis.weakest === null
                ? 'nothing delivering'
                : `${entry.basis.weakest.entityName} at ${Math.round(entry.basis.weakest.fraction * 100)}%`,
            ],
            standing: entry.takes === 'usable' ? 'ready' : 'sourcing',
            proposal: null,
            notes: [],
          }))

          const gaps = read.filter((entry) => entry.takes !== 'usable')
          const athome = read.length - gaps.length
          const over = `${scope.length} ${scope.length === 1 ? 'entity' : 'entities'}`

          /*
            Both halves of this reach nought and both used to print it: *0 of 2
            cannot be answered at home*, and *0 are not, and only those go on* —
            a sentence promising that a set of nothing goes on to the next
            agent. Each end is said in the positive instead, which is also the
            answer a reader wants: everything is here, or none of it is.
          */
          return {
            found:
              read.length === 0
                ? 'no datum was named, so there is nothing to ask the store about'
                : gaps.length === 0
                  ? `all ${read.length} can be answered at home`
                  : `${gaps.length} of ${read.length} cannot be answered at home`,
            columns: ['Datum', 'How far we have it', 'The weakest entity in scope'],
            headline:
              read.length === 0
                ? undefined
                : gaps.length === 0
                  ? `All ${read.length} of these are already answerable over ${over}, so nothing goes on from here.`
                  : athome === 0
                    ? `Not one of these ${read.length} can be answered over ${over}, so all of them go on.`
                    : `${athome} of ${read.length} are already answerable over ${over}. The other ${gaps.length} ${gaps.length === 1 ? 'is' : 'are'} not, and only those go on.`,
            rows,
            /*
              THE PARCEL IS THE GAP, WHICH IS WHAT MAKES THE NEXT CONDITION
              REAL RATHER THAN DECORATIVE.

              Everything usable stops here. The agent after this one is handed
              exactly what the store could not answer, so its condition is a
              question about the parcel rather than a sentence written on a
              screen.
            */
            hands: handedOn(
              'data the store cannot answer for',
              [...GAPS],
              gaps.map((entry) =>
                carrying(entry.attributeId, {
                  [GAPS[0]]: attributeById(entry.attributeId).name,
                  [GAPS[1]]: estate.availabilityLabel(entry.basis.degree),
                  [GAPS[2]]: entry.takes === 'agreement' ? 'a delivery agreement' : 'a decision',
                }),
              ),
            ),
          }
        },
      },

      {
        capabilityId: 'golden-source',
        takesFrom: ['availability-readiness'],
        reads: 'the source registrations, the lineage graph and the standard feed definitions',
        doing: 'working out where each of these genuinely originates',
        title: 'Where each of these would come from',
        lead: 'The register of record with what it claims and from when — and where two registers both claim one datum, the contest rather than a choice between them. Nothing here cites a requirement that does not exist: what a supervisor asks for is owners, definitions and a traceable path, not a golden source.',
        emptyBecause: 'Nothing was handed to this agent, so there is no register to look for.',

        runsWhen: {
          only: 'Runs only for what availability cannot answer at home',
          needed: (given) => gaps(given).length > 0,
          /*
            Counted from what was asked about rather than from the empty parcel,
            because "nothing came through" and "all six came through answered"
            are the same empty parcel and only the second is worth reading.
          */
          otherwise: (given) => {
            const asked = many(given.answers, 'attributes').length
            return asked === 0
              ? 'no datum was named, so there is nothing to go looking for.'
              : `availability answered all ${asked} of them at home, so there is nothing to go looking for.`
          },
        },

        answers: (given): AgentAnswer => {
          const { estate, period } = given
          const found = gaps(given).map((attributeId) => ({
            attributeId,
            golden: estate.goldenSourceAsAt(attributeId, period),
          }))

          const rows: ResultRow[] = found.map((entry) => ({
            id: `source:${entry.attributeId}`,
            says:
              entry.golden.status === 'none'
                ? `${attributeById(entry.attributeId).name} — nothing is registered as the record for it as at ${periodLabel(period)}. That is a source to find and an agreement to negotiate rather than a mapping to draw.`
                : entry.golden.status === 'contested'
                  ? `${attributeById(entry.attributeId).name} — ${entry.golden.candidates.length} registers both claim to be the record for it. That is a contest, not a choice.`
                  : `${attributeById(entry.attributeId).name} — ${entry.golden.source!.name} is the register of record as at ${periodLabel(period)}.`,
            /*
              THE REGISTER OF RECORD, AND HOW MANY THINK THEY ARE IT.

              Three states told as three different sentences read as three
              different findings; as two cells they read as one question asked
              of every datum, which is what it is. A contest is one register in
              the second column and two in the third, and it can be found by
              looking down the column rather than by reading for the word
              *contest*.
            */
            cells: [
              attributeById(entry.attributeId).name,
              entry.golden.source?.name ?? 'nothing is registered for it',
              `${entry.golden.candidates.length} ${entry.golden.candidates.length === 1 ? 'register claims it' : 'registers claim it'}`,
            ],
            standing: entry.golden.status === 'registered' ? undefined : 'conflict',
            proposal: estate.goldenSourceProposal(entry.attributeId, period),
            notes: [],
          }))

          const registered = found.filter((entry) => entry.golden.status === 'registered').length

          return {
            found:
              registered === 0
                ? `not one of ${found.length} has a register of record`
                : `${registered} of ${found.length} already ${registered === 1 ? 'has' : 'have'} a register of record`,
            columns: ['Datum', 'The register of record', 'What claims it'],
            rows,
            hands: handedOn(
              'data with a source to agree',
              [...CANDIDATES],
              found.map((entry) =>
                carrying(entry.attributeId, {
                  [CANDIDATES[0]]: attributeById(entry.attributeId).name,
                  [CANDIDATES[1]]: entry.golden.source?.name ?? 'none registered',
                  [CANDIDATES[2]]: entry.golden.candidates[0]?.claim ?? 'nothing claims it',
                }),
              ),
            ),
          }
        },
      },

      {
        capabilityId: 'sourcing-agreement-consistency',
        takesFrom: ['golden-source'],
        reads: 'the delivery agreements, the authorised source lists and the feed definitions, per entity you registered',
        doing: 'drafting the amendment and comparing the three artefacts against each other',
        title: 'What each supplier would have to sign',
        lead: 'One row per supplier per datum, because an agreement is per supplier. Where all three artefacts already provide for it, the row says so and offers nothing — an environment that asks somebody to sign a change to nothing is worse than one that says there is nothing to sign.',
        emptyBecause: 'No supplier is in the perimeter you registered, so there is no agreement to amend.',

        /*
          AND THE CHAIN FALLS QUIET BEHIND A CONDITION THAT DID NOT HOLD.

          Where availability answered everything at home, the agent before this
          one stood down and handed nothing on — and drafting amendments to
          nothing would be this agent reporting *0 of 0 agreements would change*,
          which reads as an answer and is a run nobody needed.
        */
        runsWhen: {
          only: 'Runs only where there is a source to agree',
          needed: (given) => given.handed('golden-source').items.length > 0,
          otherwise: () => 'nothing came through needing a source, so there is no agreement to draft.',
        },

        answers: (given): AgentAnswer => {
          const { estate, known, period } = given
          const parcel = given.handed('golden-source')
          const scope = population(known)

          const drafted = parcel.items.flatMap((item) =>
            scope.map((entityId) => ({
              attributeId: item.id,
              entityId,
              draft: estate.amendmentFor(item.id, entityId, period, null),
              amendment: estate.agreementAmendmentProposal(item.id, entityId, period, period),
            })),
          )

          const rows: ResultRow[] = drafted.map((entry) => ({
            id: `amend:${entry.attributeId}:${entry.entityId}`,
            says: !entry.draft.inForce
              ? `${entityById(entry.entityId).name} has no delivery agreement in force as at ${periodLabel(period)}, so there is nothing to amend from that month.`
              : entry.draft.changes.length === 0
                ? `${entityById(entry.entityId).name} already provides for ${attributeById(entry.attributeId).name.toLowerCase()} from ${periodLabel(period)}. There is nothing here to sign.`
                : `${entityById(entry.entityId).name} — ${entry.draft.changes.length} ${entry.draft.changes.length === 1 ? 'change' : 'changes'} across ${entry.draft.touches.length} of the three documents that describe its delivery would make ${attributeById(entry.attributeId).name.toLowerCase()} provided for from ${periodLabel(period)}.`,
            /*
              ONE ROW PER SUPPLIER PER DATUM, WHICH IS THE CASE A SENTENCE
              SERVES WORST.

              Six suppliers against four data is twenty-four rows whose
              sentences differ in two words each — the supplier's name and a
              number — and a reader looking for the arrangements that would have
              to change is reading twenty-four near-identical paragraphs to find
              them. As columns the supplier is a column, the datum is a column,
              and the answer is a number.
            */
            cells: [
              entityById(entry.entityId).name,
              attributeById(entry.attributeId).name,
              !entry.draft.inForce
                ? 'no agreement in force'
                : entry.draft.changes.length === 0
                  ? 'nothing to sign'
                  : `${entry.draft.changes.length} ${entry.draft.changes.length === 1 ? 'change' : 'changes'}`,
              !entry.draft.inForce || entry.draft.changes.length === 0
                ? 'none of the three'
                : `${entry.draft.touches.length} of the three`,
            ],
            proposal: entry.amendment,
            notes: [],
          }))

          const toSign = drafted.filter((entry) => entry.amendment !== null).length

          return {
            found:
              toSign === 0
                ? `not one of ${drafted.length} ${drafted.length === 1 ? 'agreement' : 'agreements'} would have to change`
                : `${toSign} of ${drafted.length} ${drafted.length === 1 ? 'agreement' : 'agreements'} would have to change`,
            headline:
              drafted.length === 0
                ? undefined
                : toSign === 0
                  ? `Every one of these ${drafted.length} supplier arrangements already provides for what came through, so there is nothing here to sign.`
                  : `${toSign} of ${drafted.length} supplier arrangements would change from ${periodLabel(period)}. None of it is signed here: what a decision does is put the draft on a desk.`,
            columns: ['Supplier', 'Datum', 'What would change', 'Documents touched'],
            rows,
          }
        },
      },
    ],
  }),
}

/** What availability could not answer at home, out of the parcel. */
function gaps(given: ChainInput): string[] {
  return given.handed('availability-readiness').items.map((item) => item.id)
}
