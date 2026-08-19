import type { Period } from '../model/periods'
import { BOOKS_CLOSE_DAY, deliveryWindow, rebuildsIn, type Rebuild } from '../model/rebuilds'

/**
 * HOW LONG A CLOSE TAKES, AND WHERE THE TIME ACTUALLY GOES.
 *
 * One number for lead time is worse than none. It is the number everybody
 * quotes and the number nobody can act on, because the two halves of it are
 * paid for by different people and fixed by different things.
 *
 * **Waiting** is the gap between the first delivery of the period landing and
 * the last one. It is created by the delivery agreements — six of them, with
 * deadlines from five to ten working days after the close, and amendments that
 * have moved them — and by whether an entity met the deadline it signed. It is
 * a conversation with a supplier and a change to a contract. Sourcing owns it,
 * an initiative covers it, and it has a name against it.
 *
 * **Computing** is what the build itself costs once everything has arrived. It
 * is created here, in the block no initiative covers, and it has grown by
 * roughly two thirds across this record because the book grew and four more
 * entities onboarded into it. Nothing in the investment agenda makes it
 * shorter — every capability in the catalogue helps somebody *know* or
 * *decide* something, and not one of them makes a rebuild run faster.
 *
 * That asymmetry is the block's contribution to the lead-time argument, and it
 * only exists if the two are separated. Added together they are a single
 * figure that gets attributed to whichever half the room was already talking
 * about.
 *
 * Everything below is read from the deliveries and the rebuilds at the period.
 * Nothing here is recorded, so a month where a delivery slipped reports a
 * longer wait without anybody writing one down.
 */

export interface LeadTime {
  period: Period
  /** Working day after the close the first delivery landed. */
  firstDeliveryDay: number
  /** The day the last one landed, which is when the build could start. */
  lastDeliveryDay: number
  /** The day the last product of the period published. */
  lastPublishedDay: number
  /** Days between the first delivery and the last. */
  waitingDays: number
  /** Days between the last delivery and the last product published. */
  computingDays: number
  /** The two added. Never stored, and never anything else. */
  totalDays: number
  firstEntityId: string
  lastEntityId: string
  /** Whether the period published before the books closed. */
  withinClose: boolean
}

/**
 * The lead time of a period, or null before any entity had onboarded — which
 * this record never actually is, and answering null rather than zero is what
 * keeps "nothing was delivered" and "it took no time" from reading alike.
 */
export function leadTimeFor(period: Period): LeadTime | null {
  const window = deliveryWindow(period)
  if (window === null) return null

  const days = rebuildsIn(period)
    .map((rebuild) => rebuild.ranOnDay)
    .filter((day): day is number => day !== null)
  if (days.length === 0) return null

  const lastPublishedDay = Math.max(...days)
  const waitingDays = window.lastDay - window.firstDay
  const computingDays = lastPublishedDay - window.lastDay

  return {
    period,
    firstDeliveryDay: window.firstDay,
    lastDeliveryDay: window.lastDay,
    lastPublishedDay,
    waitingDays,
    computingDays,
    totalDays: waitingDays + computingDays,
    firstEntityId: window.firstEntityId,
    lastEntityId: window.lastEntityId,
    withinClose: lastPublishedDay <= BOOKS_CLOSE_DAY,
  }
}

/**
 * The runs of a period that finished after the books closed.
 *
 * One function, two blocks. The integration screen counts these in its
 * findings and the entity drawer says how many a late delivery pushed over the
 * line — and both were computing it inline, from the same comparison, in two
 * files. Two expressions for one quantity is the failure this environment
 * cannot survive, and it does not become acceptable because the expressions
 * were written on the same afternoon by the same hand.
 */
export function runsAfterTheClose(period: Period): Rebuild[] {
  return rebuildsIn(period).filter((rebuild) => (rebuild.ranOnDay ?? 0) > BOOKS_CLOSE_DAY)
}
