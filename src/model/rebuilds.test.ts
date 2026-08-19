import {
  BOOKS_CLOSE_DAY,
  deliveryWindow,
  lastRebuild,
  rebuildFor,
  rebuildHistory,
  rebuilds,
  rebuildsIn,
} from './rebuilds'
import { dataProductById, dataProducts, existsAsAt } from './dataProducts'
import { lateDeliveries } from './deliveries'
import { entities } from './entities'
import { periods, periodIndex, recordIndex } from './periods'

/**
 * What was rebuilt each month, how long it took, and what failed. The scars
 * this file carries have to be findable by clicking, so the tests pin the
 * mechanisms that produce them rather than the sentences describing them.
 */
describe('rebuilds', () => {
  test('one row per product per period, from the month the product existed', () => {
    for (const rebuild of rebuilds) {
      const product = dataProductById(rebuild.productId)
      expect(existsAsAt(product, rebuild.period)).toBe(true)
    }

    // And nothing is missing: every product that existed has a row.
    for (const period of periods) {
      const expected = dataProducts.filter((product) => existsAsAt(product, period))
      expect(rebuildsIn(period)).toHaveLength(expected.length)
    }
  })

  test('no rebuild predates its product', () => {
    for (const product of dataProducts) {
      const history = rebuildHistory(product.id)
      expect(history.length).toBeGreaterThan(0)

      for (const rebuild of history) {
        expect(periodIndex(rebuild.period)).toBeGreaterThanOrEqual(recordIndex(product.since))
      }
    }
  })

  test('a failed rebuild states why, and a run that did not happen states that', () => {
    const failed = rebuilds.filter((rebuild) => rebuild.status === 'failed')
    const missed = rebuilds.filter((rebuild) => rebuild.status === 'not-run')

    expect(failed.length).toBeGreaterThan(0)
    expect(missed.length).toBeGreaterThan(0)

    for (const rebuild of [...failed, ...missed]) expect(rebuild.note.length).toBeGreaterThan(0)
    // A run that did not happen has no day and no duration; a zero would read
    // as a rebuild that took no time rather than as one that never started.
    for (const rebuild of missed) {
      expect(rebuild.ranOnDay).toBeNull()
      expect(rebuild.durationMinutes).toBe(0)
    }
  })

  test('a successful ordinary run says nothing, because there is nothing to say', () => {
    const quiet = rebuilds.filter((rebuild) => rebuild.status === 'succeeded' && rebuild.note === '')
    expect(quiet.length).toBeGreaterThan(rebuilds.length / 2)
  })

  /**
   * THE CLEARING DELIVERY, SEEN FROM DOWNSTREAM.
   *
   * The sourcing block already records that the June 2026 delivery arrived two
   * days late. The failure here is not a second statement of that fact — it is
   * that fact arriving at the far end of the month, and the test pins the
   * mechanism: the window closed two days later than it would have, the queue
   * pushed the last two data sets past the close, and the entity every product
   * in the month waited on is the one the delivery record says was late.
   */
  test('the late Clearing delivery turns up as a failed rebuild rather than being invented separately', () => {
    expect(lateDeliveries('2026-06').map((delivery) => delivery.entityId)).toContain('clearing')

    const window = deliveryWindow('2026-06')!
    expect(window.lastEntityId).toBe('clearing')
    expect(window.lastDay).toBe(deliveryWindow('2026-05')!.lastDay + 2)

    const overran = rebuildsIn('2026-06').filter(
      (rebuild) => rebuild.status === 'failed' && (rebuild.ranOnDay ?? 0) > BOOKS_CLOSE_DAY,
    )

    expect(overran.length).toBeGreaterThan(0)
    for (const rebuild of overran) {
      expect(rebuild.note).toContain('Clearing')

      // And it is reachable by walking, not only by reading: what it waited on
      // waited on the delivery that was late.
      expect(rebuild.waitedFor.kind).toBe('data-product')
      if (rebuild.waitedFor.kind !== 'data-product') return
      expect(rebuildFor(rebuild.waitedFor.productId, '2026-06')!.waitedFor).toEqual({
        kind: 'delivery',
        entityId: 'clearing',
      })
    }

    // The month before, with nothing late, everything published inside the
    // window — so the failure belongs to the lateness and not to the month.
    expect(rebuildsIn('2026-05').filter((rebuild) => (rebuild.ranOnDay ?? 0) > BOOKS_CLOSE_DAY)).toHaveLength(0)
  })

  /**
   * The overrun message has two forms and only one of them is true of this
   * record. Every run that missed the close missed it because something
   * arrived late; none of them missed it because the build had outgrown the
   * window on its own, and the model must not be quietly asserting otherwise
   * in a sentence nobody happens to open.
   */
  test('every run that missed the close missed it behind a late delivery', () => {
    const overran = rebuilds.filter((rebuild) => (rebuild.ranOnDay ?? 0) > BOOKS_CLOSE_DAY)

    expect(overran.length).toBeGreaterThan(0)
    for (const rebuild of overran) {
      expect(rebuild.status).toBe('failed')
      expect(rebuild.note).toContain('late')
      expect(lateDeliveries(rebuild.period).length).toBeGreaterThan(0)
    }
  })

  /**
   * One month a product was simply not rebuilt, and nothing downstream drew on
   * it — which is exactly why nobody noticed until the next period picked it
   * up. A skip on a product a consumer set depends on would have failed a
   * submission, and somebody would have been on the phone that afternoon.
   */
  test('the month a product was not rebuilt is followed by the month it was noticed', () => {
    const missed = rebuilds.filter((rebuild) => rebuild.status === 'not-run')
    expect(missed).toHaveLength(1)

    const skipped = missed[0]!
    expect(skipped.productId).toBe('instrument-and-market')
    expect(skipped.period).toBe('2023-08')

    // Nothing draws on it, which is the reason it went unnoticed.
    const drawnOn = dataProducts.filter((product) => product.drawsFromIds.includes(skipped.productId))
    expect(drawnOn).toHaveLength(0)

    const next = rebuildFor(skipped.productId, '2023-09')!
    expect(next.status).toBe('succeeded')
    expect(next.note).not.toBe('')
  })

  /**
   * A failure upstream is a failure downstream, derived rather than authored.
   * A consumer data set whose input did not publish cannot publish either, and
   * saying so is the whole reason the products and the sets live in one model.
   */
  test('a consumer data set fails in the month a product it draws from failed', () => {
    const upstreamFailures = rebuilds.filter(
      (rebuild) => rebuild.status !== 'succeeded' && dataProductById(rebuild.productId).kind === 'product',
    )

    let checked = 0
    for (const failure of upstreamFailures) {
      const dependents = dataProducts.filter((product) => product.drawsFromIds.includes(failure.productId))

      for (const dependent of dependents) {
        const downstream = rebuildFor(dependent.id, failure.period)
        if (downstream === null) continue
        expect(downstream.status).toBe('failed')
        checked += 1
      }
    }

    expect(checked).toBeGreaterThan(0)
  })

  /**
   * The trend is the point and the smoothness would be the giveaway. Volume
   * grows as the book grows and as entities onboard, so a rebuild takes
   * markedly longer at the end of the record than at the start — but a series
   * that only ever increases is a formula rather than a month.
   */
  test('duration grows across the history without being suspiciously smooth', () => {
    const history = rebuildHistory('exposure-and-arrears').filter((rebuild) => rebuild.status !== 'not-run')
    const first = history[0]!
    const last = history[history.length - 1]!

    expect(last.durationMinutes).toBeGreaterThan(first.durationMinutes * 1.5)

    const dips = history.filter((rebuild, index) => index > 0 && rebuild.durationMinutes < history[index - 1]!.durationMinutes)
    expect(dips.length).toBeGreaterThan(5)
  })

  test('a rebuild that ran names what it waited for, and the two kinds are told apart', () => {
    const now = rebuildsIn('2026-06')
    const products = now.filter((rebuild) => dataProductById(rebuild.productId).kind === 'product')
    const sets = now.filter((rebuild) => dataProductById(rebuild.productId).kind === 'consumer-data-set')

    // A product waits on a delivery; a data set waits on the last product it
    // draws from. A column whose every row said the same thing would be width
    // spent on nothing.
    for (const rebuild of products) {
      const waitedFor = rebuild.waitedFor
      expect(waitedFor.kind).toBe('delivery')
      if (waitedFor.kind !== 'delivery') return
      expect(entities.some((entity) => entity.id === waitedFor.entityId)).toBe(true)
    }

    for (const rebuild of sets) {
      const waitedFor = rebuild.waitedFor
      expect(waitedFor.kind).toBe('data-product')
      if (waitedFor.kind !== 'data-product') return
      expect(dataProductById(rebuild.productId).drawsFromIds).toContain(waitedFor.productId)
    }
  })

  test('the products run before the sets drawn from them', () => {
    for (const period of ['2022-06', '2024-06', '2026-06']) {
      for (const rebuild of rebuildsIn(period)) {
        const product = dataProductById(rebuild.productId)
        if (product.kind !== 'consumer-data-set' || rebuild.ranOnDay === null) continue

        for (const inputId of product.drawsFromIds) {
          const input = rebuildFor(inputId, period)
          if (input?.ranOnDay == null) continue
          expect(input.ranOnDay).toBeLessThanOrEqual(rebuild.ranOnDay)
        }
      }
    }
  })

  test('the last rebuild as at a period is the most recent one at or before it', () => {
    expect(lastRebuild('lifetime-loss-parameters', '2024-12')).toBeNull()
    expect(lastRebuild('lifetime-loss-parameters', '2025-01')?.period).toBe('2025-01')
    expect(lastRebuild('exposure-and-arrears', '2023-04')?.period).toBe('2023-04')
  })
})
