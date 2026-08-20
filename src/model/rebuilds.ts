import { periods, periodIndex, periodLabel, type Period } from './periods'
import { dataProducts, dataProductById, existsAsAt, type DataProduct } from './dataProducts'
import { entities, deliversIn } from './entities'
import { deliveryFor } from './deliveries'
import { agreementFor, standardAsAt } from './agreements'
import { chance, createRng, pick } from './rng'

/**
 * The monthly rebuild, across fifty-four months.
 *
 * **When the build can start is not a property of the build.** Every product
 * in a period waits for the last delivery to land, and when that lands is what
 * the delivery agreements and the entities decide. So the day a rebuild runs
 * is computed from the agreements and the deliveries — never authored here —
 * and the June 2026 failure is the two-day Clearing delay arriving at the far
 * end of the month rather than a second, independent statement that something
 * went wrong. Take the lateness out of `deliveries.ts` and the failure
 * disappears on its own, which is the only kind of downstream effect worth
 * modelling.
 *
 * **Three scars, and each is found by clicking rather than by being told.**
 *
 * A product fails in the month its late delivery arrives — June 2026, where
 * the run finished after the books closed. Click through to Clearing and the
 * two days are there in the delivery record.
 *
 * A rebuild takes markedly longer at the end of the record than at the start,
 * because the book grows and four more entities onboard into it. Open any
 * product and read its own series: the trend is plain and the month-to-month
 * is not, because a series that only ever increases is a formula rather than a
 * record of anything.
 *
 * One product was not rebuilt at all in August 2023, and nobody noticed until
 * September picked it up. It is the instrument and market product precisely
 * because no consumer data set draws on it — a skip anywhere else would have
 * failed a submission and somebody would have been on the phone that
 * afternoon. That it went unnoticed is a fact about what depends on what, and
 * the model can be read to check it.
 *
 * **The ordinary failures are texture and are drawn, not authored.** A record
 * in which the only failures are the three interesting ones is as unbelievable
 * as one with none: pipelines fail, for dull reasons, and a status column
 * where every row for four years reads the same is width spent on nothing.
 */

export type RebuildStatus = 'succeeded' | 'failed' | 'not-run'

/**
 * What held this rebuild up. Two kinds, because they are two different
 * conversations: a product waits on an entity's delivery, and a consumer data
 * set waits on the products it is drawn from.
 */
export type WaitedFor =
  | { kind: 'delivery'; entityId: string }
  | { kind: 'data-product'; productId: string }
  | { kind: 'nothing' }

export interface Rebuild {
  productId: string
  period: Period
  /** Working days after the close it ran on. Null when it did not run at all. */
  ranOnDay: number | null
  /** How long it took. Zero only where it did not run. */
  durationMinutes: number
  status: RebuildStatus
  /** What happened, where anything did. Empty for an ordinary successful run. */
  note: string
  waitedFor: WaitedFor
}

/**
 * The nightly window the batch has. Everything queues through it in order, so
 * a period's compute time is the sum of its durations rather than the longest
 * of them — which is what a serial batch actually costs, and what makes the
 * growth in durations show up as growth in the close.
 */
export const BATCH_MINUTES_PER_DAY = 360

/**
 * The working day the period has to be published by. Not a technical limit: it
 * is when the books close, and a product that publishes after it has missed
 * the month rather than merely run late.
 */
export const BOOKS_CLOSE_DAY = 15

/**
 * How much bigger the book is each month.
 *
 * Read here as how much longer a rebuild takes, and in `dqRuns` as how many
 * more records a check reads. One fact, one number: a rebuild that grew while
 * the volume it ran over stood still would be two files disagreeing about the
 * same estate.
 */
export const BOOK_GROWTH_PER_MONTH = 0.008

/** How much each entity beyond the two that were always there adds to a run. */
const VOLUME_PER_EXTRA_ENTITY = 0.1

/** The dull failures. Low enough to be texture, high enough that the column means something. */
const FAILURE_RATE = 0.014

const ORDINARY_FAILURES = [
  'The run stopped part way through on a key it had never seen before, and was restarted by hand the next morning.',
  'The upstream extract arrived truncated; the load was rolled back and repeated once the full file came.',
  'The run overlapped a platform upgrade and was stopped part way, leaving the product on the previous month until it was repeated.',
  'A schema change landed upstream without notice and the load failed on the first column that moved.',
  'The run completed and the reconciliation against the ledger did not tie out, so the product was withheld.',
]

/** What each product costs to build before volume is applied. Minutes. */
const BASE_MINUTES: Record<string, number> = {
  'exposure-and-arrears': 55,
  'collateral-and-security': 40,
  'obligor-rating': 30,
  'credit-risk-parameters': 45,
  'forbearance-and-workout': 25,
  'counterparty-profile': 35,
  'group-and-connections': 20,
  'instrument-and-market': 60,
  'ledger-position': 50,
  'impairment-and-staging': 45,
  'lifetime-loss-parameters': 20,
  'anacredit-delivery': 70,
  'ecl-calculation-set': 65,
  'credit-portfolio-mi': 40,
}

/**
 * THE ONE MONTH NOBODY NOTICED.
 *
 * Hand-authored, because a skip drawn at random is a skip nobody can point at.
 * The product is the one no consumer data set draws from, which is what makes
 * "and nobody noticed" true rather than merely stated.
 */
const NOT_RUN: { productId: string; period: Period }[] = [{ productId: 'instrument-and-market', period: '2023-08' }]

/**
 * How many working days after the close this entity's delivery actually
 * landed.
 *
 * Exported because Run asks it directly: "what arrived" is a list of days, and
 * a screen that printed the agreed deadline and the days late side by side
 * would be asking a reader to do the addition that this function already does —
 * in the one place the delivery window is also computed from.
 */
export function deliveryLandsOn(entityId: string, period: Period): number {
  const standard = standardAsAt(agreementFor(entityId), period)
  const delivery = deliveryFor(entityId, period)
  return standard.deadlineDays + (delivery?.daysLate ?? 0)
}

export interface DeliveryWindow {
  /** The day the first delivery of the period landed. */
  firstDay: number
  /** The day the last one did, which is when the build can start. */
  lastDay: number
  firstEntityId: string
  lastEntityId: string
}

/**
 * When the deliveries of a period landed, first and last.
 *
 * Read from the agreements and the deliveries every time rather than recorded
 * anywhere. The deadline is a contract term that amendments move — Neuflize's
 * went from ten working days to eight in May 2024 — and the lateness is what
 * actually happened, so the window closes on a different day in a month where
 * something slipped and the build has to start later because of it.
 */
export function deliveryWindow(period: Period): DeliveryWindow | null {
  const live = entities.filter((entity) => deliversIn(entity, period))
  if (live.length === 0) return null

  let first = live[0]!
  let last = live[0]!

  for (const entity of live) {
    if (deliveryLandsOn(entity.id, period) < deliveryLandsOn(first.id, period)) first = entity
    if (deliveryLandsOn(entity.id, period) > deliveryLandsOn(last.id, period)) last = entity
  }

  return {
    firstDay: deliveryLandsOn(first.id, period),
    lastDay: deliveryLandsOn(last.id, period),
    firstEntityId: first.id,
    lastEntityId: last.id,
  }
}

/** How much bigger a run is at this period than it was when the record opened. */
function volumeFactor(period: Period): number {
  const monthsIn = periodIndex(period)
  const live = entities.filter((entity) => deliversIn(entity, period)).length
  return (1 + BOOK_GROWTH_PER_MONTH * monthsIn) * (1 + VOLUME_PER_EXTRA_ENTITY * Math.max(0, live - 2))
}

/** The product a data set waits on: the one that finishes last in the queue. */
function slowestInput(product: DataProduct, ranBy: Map<string, number>): string | null {
  let latest: string | null = null

  for (const inputId of product.drawsFromIds) {
    const position = ranBy.get(inputId)
    if (position === undefined) continue
    if (latest === null || position > ranBy.get(latest)!) latest = inputId
  }

  return latest
}

function build(): Rebuild[] {
  const durationRng = createRng('rebuild-duration')
  const failureRng = createRng('rebuild-failure')
  const reasonRng = createRng('rebuild-reason')

  const result: Rebuild[] = []
  const skipped = new Set(NOT_RUN.map((entry) => `${entry.productId}:${entry.period}`))
  /** The last period each product actually published in, so the catch-up can say so. */
  const lastPublished = new Map<string, Period>()

  for (const period of periods) {
    const window = deliveryWindow(period)
    const factor = volumeFactor(period)
    const running = dataProducts.filter((product) => existsAsAt(product, period))

    /** Queue position in minutes, so the day each product ran can be worked out. */
    let cumulative = 0
    const finishedAt = new Map<string, number>()
    const thisPeriod = new Map<string, Rebuild>()

    for (const product of running) {
      // A deliberate raw draw: symmetric noise around the volume-scaled target,
      // so it needs the full [0, 1) value recentred on zero.
      const noise = (durationRng() - 0.5) * 0.12
      const duration = Math.round(BASE_MINUTES[product.id]! * factor * (1 + noise))
      const missed = skipped.has(`${product.id}:${period}`)

      if (missed) {
        result.push({
          productId: product.id,
          period,
          ranOnDay: null,
          durationMinutes: 0,
          status: 'not-run',
          note: 'The rebuild simply did not run this month. Nothing raised it, because no consumer data set draws on this product — so nothing downstream failed to notice with.',
          waitedFor: { kind: 'nothing' },
        })
        continue
      }

      cumulative += duration
      finishedAt.set(product.id, cumulative)

      const ranOnDay = (window?.lastDay ?? 0) + Math.ceil(cumulative / BATCH_MINUTES_PER_DAY)

      const waitedFor: WaitedFor =
        product.kind === 'consumer-data-set'
          ? (() => {
              const inputId = slowestInput(product, finishedAt)
              return inputId === null ? { kind: 'nothing' } : { kind: 'data-product', productId: inputId }
            })()
          : window === null
            ? { kind: 'nothing' }
            : { kind: 'delivery', entityId: window.lastEntityId }

      /**
       * An input that did not publish is a failure here, and it is derived
       * rather than authored: take the upstream failure away and this one goes
       * with it. Checked first, because a set that had nothing to read did not
       * fail for any of the reasons below.
       */
      const brokenInput = product.drawsFromIds
        .map((inputId) => thisPeriod.get(inputId))
        .find((upstream) => upstream !== undefined && upstream.status !== 'succeeded')

      let status: RebuildStatus = 'succeeded'
      let note = ''

      if (brokenInput !== undefined) {
        status = 'failed'
        note = `${dataProductById(brokenInput.productId).name.replace(/^the /, 'The ')} did not publish this month, so there was nothing to draw from.`
      } else if (ranOnDay > BOOKS_CLOSE_DAY && window !== null) {
        const late = deliveryFor(window.lastEntityId, period)?.daysLate ?? 0
        const entityName = entities.find((entity) => entity.id === window.lastEntityId)!.name
        status = 'failed'
        note =
          late > 0
            ? `The ${entityName} delivery arrived ${late} ${late === 1 ? 'day' : 'days'} late, on working day ${window.lastDay}. The run finished on day ${ranOnDay}, after the books closed on day ${BOOKS_CLOSE_DAY}.`
            : `The run finished on working day ${ranOnDay}, after the books closed on day ${BOOKS_CLOSE_DAY}. Nothing arrived late; the build itself no longer fits the window.`
      } else if (chance(failureRng, FAILURE_RATE)) {
        status = 'failed'
        note = pick(reasonRng, ORDINARY_FAILURES)
      } else {
        const previous = lastPublished.get(product.id)
        if (previous !== undefined && periodIndex(period) - periodIndex(previous) > 1) {
          note = `Two months of change published at once: the ${periodLabel(previous)} run was the last one that landed, and nothing reported the gap until this rebuild picked it up.`
        }
      }

      if (status === 'succeeded') lastPublished.set(product.id, period)

      const rebuild: Rebuild = {
        productId: product.id,
        period,
        ranOnDay,
        durationMinutes: duration,
        status,
        note,
        waitedFor,
      }

      thisPeriod.set(product.id, rebuild)
      result.push(rebuild)
    }
  }

  return result
}

export const rebuilds: readonly Rebuild[] = build()

const BY_PERIOD: ReadonlyMap<Period, Rebuild[]> = (() => {
  const byPeriod = new Map<Period, Rebuild[]>()
  for (const rebuild of rebuilds) {
    const existing = byPeriod.get(rebuild.period)
    if (existing) existing.push(rebuild)
    else byPeriod.set(rebuild.period, [rebuild])
  }
  return byPeriod
})()

export function rebuildsIn(period: Period): Rebuild[] {
  return BY_PERIOD.get(period) ?? []
}

export function rebuildFor(productId: string, period: Period): Rebuild | null {
  return rebuildsIn(period).find((rebuild) => rebuild.productId === productId) ?? null
}

/** Every month this product has been rebuilt in, in order. */
export function rebuildHistory(productId: string): Rebuild[] {
  return rebuilds.filter((rebuild) => rebuild.productId === productId)
}

/**
 * The most recent rebuild at or before the period, or null where the product
 * did not exist yet. Null rather than a row of zeroes, for the reason an
 * entity that had not onboarded has no delivery row: a rebuild of nothing and
 * the absence of one read identically on a screen.
 */
export function lastRebuild(productId: string, period: Period): Rebuild | null {
  const now = periodIndex(period)
  const history = rebuildHistory(productId).filter((rebuild) => periodIndex(rebuild.period) <= now)
  return history[history.length - 1] ?? null
}

/** The rebuilds of a period that did not publish, whichever way they failed to. */
export function failedIn(period: Period): Rebuild[] {
  return rebuildsIn(period).filter((rebuild) => rebuild.status !== 'succeeded')
}
