import type { AgentAnswer, ResultNote, ResultRow, Runnable } from '../model/actions'
import { chainRun } from '../model/chain'
import { attributeById, findAttribute } from '../model/attributes'
import { periodLabel } from '../model/periods'
import { attributeOptions, historyOptions, LAST_PERIOD, listOf, longerThanTheRecord, many, one } from '../actions/shared'
import { population } from '../situations/shared'
import { knownByOne } from './shared'

/**
 * CAN WE GET THIS — FOR WHICH ENTITIES, AND WITH HOW MUCH HISTORY?
 *
 * The question this department is asked more often than any other, and the one
 * that is asked on its own rather than as part of anything: somebody is
 * scoping a model, or answering a request, or deciding whether a report is
 * worth starting, and what they want is not a chain. They want the seven
 * degrees over a handful of data and the depth behind each one.
 *
 * **It is the one place in the environment where availability is asked about a
 * list.** Every other reading of this agent asks about a single datum — the
 * Explore action does, and the chains ask about whatever the agent before them
 * handed over. A person scoping something is holding six or ten data at once,
 * and asking six times is the difference between a question and an afternoon.
 *
 * **Two floors, and only one of them is a supply question.** The seven degrees
 * answer whether the datum arrives at all. How much history stands behind it is
 * a different fact with a different remedy: an entity that has not been
 * delivering for long enough cannot answer for the whole series, and no
 * delivery agreement closes that gap retroactively. So a datum that arrives and
 * falls short of the history somebody needs takes a **decision** rather than an
 * agreement — whether the shorter series will do — and the row says which of
 * the two it is.
 *
 * **What it does not ask for is which entities.** Which legal entities this
 * bank consolidates is one of the eight facts it registers once, it is drawn in
 * the block above the question already answered, and it is editable there. A
 * second entity picker inside the question would be the same fact asked twice
 * on one screen, which is exactly the duplication the field model exists to
 * remove.
 */
export const checkWhatWeCanGet: Runnable = {
  id: 'availability-readiness',
  question: 'Can we get this — for which entities, and with how much history?',
  button: 'Check what we can get',
  returns:
    'the seven-degree answer per datum over the entities you consolidate, the book each answer was settled on, and how deep the history behind it runs',

  runs: chainRun({
    exportAs: 'what-we-can-get',
    knows: knownByOne('availability-readiness'),

    asks: [
      {
        id: 'which-data',
        asks: 'Which data, and what would count as having it',
        why: 'One row per datum. The degree answers whether it arrives; the history answers whether what arrives reaches back far enough for what you are about to do with it.',
        fields: [
          {
            id: 'attributes',
            label: 'The data',
            kind: 'multi',
            required: true,
            options: attributeOptions,
            help: 'The data no lexicon term names are in the list and marked as such, because a datum in the store that nothing defines is the answer people most often miss.',
          },
          {
            id: 'history',
            label: 'History required',
            kind: 'choice',
            initial: '24',
            options: historyOptions,
            help: 'An entity that has not been delivering for this long cannot answer for the whole series, and history is the one gap an agreement cannot close.',
          },
          {
            id: 'at',
            label: 'As at',
            kind: 'period',
            initial: LAST_PERIOD,
            help: 'The close the store is read at. A term approved last year was pending the year before, and the degree answers accordingly.',
          },
        ],
      },
    ],

    /*
      ONE ROW PER DATUM, WHICH IS ALSO ONE ROW PER ANSWER.

      A chain of one, so the join has one block to join and the table is the
      table every other outcome in this environment draws. Nothing here is a
      narrower shape than a chain's: the two columns are this agent's own
      findings, the first column names the thing, and the standing at the end of
      the row is the shell's.
    */
    about: { column: 'Datum', name: (id) => attributeById(id).name },

    agents: [
      {
        capabilityId: 'availability-readiness',
        reads: 'the store, the physical model and the registrations, over the entities and the basis you registered',
        doing: 'asking the store what it can already answer, and how far back',
        /*
          TWO COLUMNS, AND THE THIRD ONE IS THE SHELL'S.

          How far we have it and how deep it runs are two different facts with
          two different remedies. *What it would take* is not a third column: it
          is the standing the shell already draws at the end of every row, and
          two cells saying one thing is the contradiction this environment
          cannot afford on its own screen.
        */
        columns: ['How far we have it', 'History behind it'],
        title: 'What the store can answer',
        lead: 'The seven degrees, per datum, over the entities you consolidate — with the book each answer was settled on, because an answer is only as good as the weakest book in scope and a report covering all of them covers that one too.',
        emptyBecause: 'No datum was named, so there is nothing to ask the store about.',

        answers: ({ answers, estate, known, period }): AgentAnswer => {
          /* Whatever still resolves. An address outlives the thing it pointed at, and a list can too. */
          const wanted = many(answers, 'attributes').filter((id) => findAttribute(id) !== null)
          /* The perimeter this bank registered, and nothing narrower: this question has no report scope of its own. */
          const scope = population(known)
          const needsMonths = Number(one(answers, 'history') || '24')

          const read = wanted.map((attributeId) => {
            const basis = estate.availabilityBasis(attributeId, period, scope)
            const would = estate.whatItWouldTake(basis.degree)
            const arrives = would === 'usable'

            /*
              THE HISTORY FLOOR IS ONLY ASKED ABOUT WHERE THE DATUM ARRIVES.

              Measuring the depth of a series with nothing in it reads on screen
              as *it arrives, and not for long enough* over a datum at nought per
              cent. The floor answers the second question, and the second
              question only exists once the first has been answered yes.

              And what `historyMonths` measures is worth being exact about: it is
              how long **this entity** has been delivering into the record at
              all, not how long this datum has been arriving from it. The estate
              holds no per-attribute start date, so what can honestly be said is
              that a book is too new to answer for a series this long — which is
              a fact about the perimeter and is said as one.
            */
            /*
              AND IT IS MEASURED OVER EVERY BOOK IN THE PERIMETER, INCLUDING THE
              ONES INSIDE THEIR FIRST YEAR — WHICH IS WHERE THIS RUN PARTS
              COMPANY WITH THE CHAIN THAT ASKS THE SAME AGENT THE SAME THING.

              A chain sourcing a gap reads the depth off the books the *degree*
              was settled on, because what it is about to do with the answer is
              negotiate a delivery agreement, and a book still onboarding is not
              somebody to negotiate with. This question is about the history
              itself, over the perimeter this bank consolidates — and the book
              that has been live for nine months is precisely the one an answer
              of *forty-two months* would hide. *We have it for four of the six,
              one of which only since last year* is the finding this run exists
              to produce, so the shallow book is counted rather than set aside,
              and the note beside the row says why it is shallow.
            */
            const books = [...basis.judged, ...basis.onboarding]
            const short = arrives ? books.filter((entity) => entity.historyMonths < needsMonths) : []
            const shallowest = books.reduce(
              (worst: { entityName: string; historyMonths: number } | null, entity) =>
                worst === null || entity.historyMonths < worst.historyMonths ? entity : worst,
              null,
            )

            return { attributeId, basis, would, arrives, short, shallowest }
          })

          const rows: ResultRow[] = read.map((entry) => {
            const notes: ResultNote[] = []

            /*
              ONE NOTE ABOUT THE SHORT BOOKS, NOT TWO.

              A book inside its first year is usually also the book that falls
              short of the series, so a warning about the series and a note
              about the onboarding printed the same book twice, two inches
              apart — which reads as two findings rather than as one said twice.
              The onboarding is *why* that book is short, so it goes into the
              warning where it explains something, and stands on its own only
              where nothing fell short and it is a caveat about the percentage
              instead.
            */
            if (entry.short.length > 0) {
              notes.push({
                tone: 'warn',
                says: 'It arrives, and not over the series you asked for.',
                detail: listOf([
                  entry.short.map((entity) => shortSays(entity, needsMonths, entry.basis.onboarding)).join(' · '),
                  longerThanTheRecord(needsMonths)
                    ? 'and this record itself is shorter than the series you asked for, so nothing in it could answer for the whole of it'
                    : null,
                ]),
              })
            } else if (entry.basis.onboarding.length > 0) {
              /*
                A PERCENTAGE READ OFF A BOOK THAT HAS BEEN LIVE FOR FOUR MONTHS
                IS A MIGRATION FIGURE.

                Read as coverage it is the one figure in this answer somebody
                would act on wrongly, and nothing else in the environment says it
                about a list of data.
              */
              notes.push({
                tone: 'plain',
                says: `${entry.basis.onboarding.length} ${entry.basis.onboarding.length === 1 ? 'book is' : 'books are'} still inside the first year.`,
                detail: entry.basis.onboarding
                  .map((entity) => `${entity.entityName} — ${entity.historyMonths} months, so its figure is a migration figure rather than a steady-state one`)
                  .join(' · '),
              })
            }

            if (entry.basis.judged.length === 0) {
              notes.push({
                tone: 'warn',
                says: 'The answer is about meaning or sourcing rather than about coverage.',
                detail: REASON[entry.basis.reason] ?? 'Nothing the record holds decides it either way.',
              })
            }

            return {
              id: `datum:${entry.attributeId}`,
              about: entry.attributeId,
              says: `${attributeById(entry.attributeId).name} — ${estate.availabilityLabel(entry.basis.degree).toLowerCase()} as at ${periodLabel(period)}${
                entry.basis.weakest === null
                  ? ', with nothing delivering for it'
                  : `, settled on ${entry.basis.weakest.entityName} at ${Math.round(entry.basis.weakest.fraction * 100)}%`
              }.`,
              cells: [
                estate.availabilityLabel(entry.basis.degree),
                entry.shallowest === null
                  ? 'nothing delivering'
                  : `${entry.shallowest.historyMonths} ${entry.shallowest.historyMonths === 1 ? 'month' : 'months'} at ${entry.shallowest.entityName}`,
              ],
              /*
                THREE ANSWERS RATHER THAN TWO, AND THE MIDDLE ONE IS THE POINT.

                A datum that arrives and falls short of the history somebody
                needs takes a decision — whether the shorter series will do — and
                that is the bank's own call rather than a supplier's. Collapsing
                it into *needs sourcing* would put a supplier's name on it.
              */
              standing: !entry.arrives ? 'sourcing' : entry.short.length > 0 ? 'decide' : 'ready',
              proposal: null,
              notes,
            }
          })

          const gaps = read.filter((entry) => !entry.arrives || entry.short.length > 0)
          const athome = read.length - gaps.length
          const over = `${scope.length} ${scope.length === 1 ? 'entity' : 'entities'}`

          /*
            Both ends of this reach nought, and a count of nought is said in the
            positive here or it is not said at all: everything is answerable, or
            none of it is, or the two figures where both are real.
          */
          return {
            found:
              read.length === 0
                ? 'no datum was named, so there is nothing to ask the store about'
                : gaps.length === 0
                  ? `all ${read.length} can be answered on the terms you asked for`
                  : gaps.length === read.length
                    ? `not one of the ${read.length} can be answered on the terms you asked for`
                    : `${gaps.length} of ${read.length} cannot be answered on the terms you asked for`,
            headline:
              read.length === 0
                ? undefined
                : gaps.length === 0
                  ? `All ${read.length} of these are answerable over ${over} as at ${periodLabel(period)}, with ${needsMonths} months behind them.`
                  : athome === 0
                    ? `Not one of these ${read.length} can be answered over ${over} on the terms you asked for.`
                    : `${athome} of ${read.length} ${athome === 1 ? 'is' : 'are'} answerable over ${over} on the terms you asked for. The other ${gaps.length} ${gaps.length === 1 ? 'is' : 'are'} not.`,
            rows,
          }
        },
      },
    ],

    seeAlso: [
      {
        label: 'Source what is missing',
        detail:
          'Where the answer is no. The next question is which register would hold it and what would have to be signed for it — and that is the longest lead time in this estate, so starting it late is the one delay nothing downstream can absorb.',
        go: { destination: 'situations', selected: 'source-a-data-gap' },
      },
    ],
  }),
}

/**
 * ONE SHORT BOOK, SAID ONCE, WITH THE REASON IT IS SHORT WHERE THERE IS ONE.
 *
 * *Nine months against the twenty-four you asked for* and *inside its first
 * year* are the same fact from two ends, and a reader shown both separately
 * reads two problems. The second is the explanation of the first, so it goes
 * inside it.
 */
function shortSays(
  entity: { entityId: string; entityName: string; historyMonths: number },
  needsMonths: number,
  onboarding: readonly { entityId: string }[],
): string {
  const migrating = onboarding.some((book) => book.entityId === entity.entityId)
  return `${entity.entityName} has been delivering into this record for ${entity.historyMonths} months, against the ${needsMonths} you asked for${
    migrating ? ' — it is inside its first year, so its coverage figure is a migration figure too' : ''
  }`
}

/** Why the degree came out where it did, in words rather than as its own identifier. */
const REASON: Record<string, string> = {
  'no-term': 'No lexicon term names it at all, so there is nothing for coverage to be coverage of.',
  'term-not-yet-requested': 'Nobody had asked for the term yet as at this close.',
  'awaiting-approval': 'The term is still sitting on somebody’s desk, so the bank is not bound by any wording for it.',
  conflict: 'Consumers read the agreed definition differently anyway, which is a question about meaning rather than supply.',
  'not-sourced': 'No register is registered for it, so nothing is supposed to be delivering it.',
  'nothing-delivered': 'No book delivers it meaningfully as at this close.',
  'weakest-entity': 'The weakest book in scope decided it, because a report covering all of them covers that one too.',
}
