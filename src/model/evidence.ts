import { controls, rulesRequiredBy, type Control } from './controls'
import { runsIn, type DQRun } from './dqRuns'
import { entities, deliversIn } from './entities'
import { BOOKS_CLOSE_DAY, lastRebuild } from './rebuilds'
import { inForceAsAt, periodIndex, periods, type Period } from './periods'
import { productHolding } from '../derive/build'

/**
 * THE EVIDENCE THAT MOSTLY HAS NOT BEEN ASSEMBLED.
 *
 * An evidence pack is the proof behind one control for one period: the runs
 * that happened, what they found, and the sign-off on top. In this estate it
 * is put together by hand, and everything that follows from that is the
 * finding.
 *
 * **Packs exist only where somebody made one.** Two occasions, and no third.
 * The year end, because every framework here attests annually and the calendar
 * forces it. And — for the frameworks that attest quarterly, which is the
 * supervisory one and only the supervisory one — a quarter in which the
 * control's own checks deviated at more than one entity, because somebody was
 * asked to explain and had to go and assemble the answer.
 *
 * Neither occasion is drawn from a generator. Take the deviations out of a
 * quarter and the pack disappears with them; move a framework to an annual
 * attestation and three years of its evidence go too. Every other close — most
 * of the fifty-four — has nothing behind it at all, which is what "we can
 * produce it on request" means in practice.
 *
 * **What it costs is derived from the work rather than stated.** Assembly
 * cannot start before the month has been published, so it begins on the day
 * the product holding the element was rebuilt — the same day the integration
 * block reports, not a second opinion about it. From there it is a gathering
 * job: every run has to be found, printed and explained one at a time, and how
 * many runs there are depends on how many checks the control requires and how
 * many entities delivered that month. Then it waits for a signature.
 *
 * Nothing in this file says "weeks". It says two hours a run and five days for
 * a signature, and weeks is what falls out — which means the number moves when
 * the estate does. Onboard two more entities and the same pack takes longer,
 * for exactly the reason a reader would expect.
 */

/** How long it takes to find, print and explain one run. Hours. */
const HOURS_PER_RUN = 2

/** A working day. The pack is assembled between other work, but this is the honest divisor. */
const WORKING_HOURS_PER_DAY = 7.5

/** How long the pack waits for a signature once it is complete. Working days. */
export const SIGN_OFF_DAYS = 5

/** How many entities have to deviate in a quarter before somebody is asked to explain. */
const ENTITIES_BEFORE_SOMEBODY_ASKS = 2

/** The month the annual attestation falls in. */
const YEAR_END_MONTH = 12

export interface EvidencePack {
  id: string
  controlId: string
  period: Period
  /**
   * The working day after the close on which the month was published and the
   * assembly could start. Read from the rebuild, never restated.
   */
  dataReadyOnDay: number
  /** The working day the pack was complete. */
  assembledOnDay: number
  /** The working day it was signed. */
  signedOffOnDay: number
  /** Who put it together. A role: this is manual work and the model says so. */
  assembledBy: string
  /** The role that signed it — the control's own signatory, never a second opinion. */
  signedOffBy: string
  /** Why this month was assembled and the fifty-odd others were not. */
  occasion: string
}

function monthOf(period: Period): number {
  return Number(period.split('-')[1])
}

function isQuarterEnd(period: Period): boolean {
  return monthOf(period) % 3 === 0
}

/** The three months a quarter-end period closes. */
function quarterEnding(period: Period): Period[] {
  const end = periodIndex(period)
  return periods.filter((candidate) => periodIndex(candidate) <= end && periodIndex(candidate) > end - 3)
}

/** The runs under one control in one period — computed, because a pack that stored them could go stale. */
export function runsInPack(pack: EvidencePack): DQRun[] {
  const control = controls.find((candidate) => candidate.id === pack.controlId)
  if (control === undefined) return []
  return runsUnder(control, pack.period)
}

function runsUnder(control: Control, period: Period): DQRun[] {
  const required = new Set(rulesRequiredBy(control).map((rule) => rule.id))
  return runsIn(period).filter((run) => required.has(run.ruleId))
}

/**
 * The day the month was published for this control's element: the rebuild of
 * the product that holds it. Where nothing publishes it, the close itself —
 * which is the most generous possible reading and still leaves the delay long.
 */
function dataReadyOn(control: Control, period: Period): number {
  const product = productHolding(control.attributeId)
  if (product === null) return BOOKS_CLOSE_DAY

  return lastRebuild(product.id, period)?.ranOnDay ?? BOOKS_CLOSE_DAY
}

/** The entities whose runs under this control deviated anywhere in the quarter. */
function entitiesDeviatingInQuarter(control: Control, period: Period): number {
  const deviating = new Set<string>()

  for (const month of quarterEnding(period)) {
    for (const run of runsUnder(control, month)) {
      if (run.outcome === 'deviated') deviating.add(run.entityId)
    }
  }

  return deviating.size
}

/** Why this period was assembled, or null where nobody assembled anything. */
function occasionFor(control: Control, period: Period): string | null {
  if (monthOf(period) === YEAR_END_MONTH) {
    return 'The annual attestation. The only close in the year that gets assembled whether or not anything went wrong.'
  }

  if (control.attestation !== 'quarterly') return null
  if (!isQuarterEnd(period)) return null

  const deviating = entitiesDeviatingInQuarter(control, period)
  if (deviating < ENTITIES_BEFORE_SOMEBODY_ASKS) return null

  return `The checks under this control deviated at ${deviating} entities over the quarter, and somebody was asked to show the evidence.`
}

/**
 * WHAT ASSEMBLING ONE WOULD COST, WHETHER OR NOT ANYBODY EVER DID.
 *
 * The same arithmetic the packs themselves are built from, exposed so that the
 * Prove trigger can answer the question a control owner actually asks — *how
 * long would it take to produce the evidence for this month* — for the fifty
 * closes that have nothing behind them as readily as for the four that do.
 *
 * One function rather than two, and the packs below are built out of it. A
 * second expression of "two hours a run and five days for a signature" would
 * have the environment quoting two costs for one job, and the whole force of
 * the figure is that it is derived from the work rather than asserted.
 *
 * Null where there is nothing to assemble: a control that was not in force, or
 * a month in which not one of its checks ran. A pack of nothing is worse than
 * no pack, because it would read as evidence.
 */
export interface AssemblyCost {
  /** How many runs would have to be found, printed and explained. */
  runs: number
  /** The working day the month published for this control's element and assembly could start. */
  dataReadyOnDay: number
  /** Working days of gathering, at two hours a run. */
  gatherDays: number
  /** The day it would be complete. */
  assembledOnDay: number
  /** Working days it then waits for a signature. */
  signOffDays: number
  /** The day it would be signed, which is the whole cost from the close. */
  signedOffOnDay: number
}

export function assemblyCostFor(controlId: string, period: Period): AssemblyCost | null {
  const control = controls.find((candidate) => candidate.id === controlId)
  if (control === undefined) return null
  if (!inForceAsAt(control.since, period)) return null

  const runs = runsUnder(control, period).length
  if (runs === 0) return null

  const dataReadyOnDay = dataReadyOn(control, period)
  const gatherDays = Math.ceil((runs * HOURS_PER_RUN) / WORKING_HOURS_PER_DAY)
  const assembledOnDay = dataReadyOnDay + gatherDays

  return {
    runs,
    dataReadyOnDay,
    gatherDays,
    assembledOnDay,
    signOffDays: SIGN_OFF_DAYS,
    signedOffOnDay: assembledOnDay + SIGN_OFF_DAYS,
  }
}

function build(): EvidencePack[] {
  const result: EvidencePack[] = []

  for (const control of controls) {
    for (const period of periods) {
      const occasion = occasionFor(control, period)
      if (occasion === null) continue

      /*
        The cost function carries the two refusals that used to sit here — a
        control not yet in force, and a month in which nothing ran — so that
        the packs and the Prove trigger cannot come apart on which months are
        assemblable.
      */
      const cost = assemblyCostFor(control.id, period)
      if (cost === null) continue

      result.push({
        id: `${control.id}:${period}`,
        controlId: control.id,
        period,
        dataReadyOnDay: cost.dataReadyOnDay,
        assembledOnDay: cost.assembledOnDay,
        signedOffOnDay: cost.signedOffOnDay,
        assembledBy: 'assembled by hand, in the reporting team, from the run records of the month',
        signedOffBy: control.signedBy,
        occasion,
      })
    }
  }

  return result
}

export const evidencePacks: readonly EvidencePack[] = build()

const BY_CONTROL: ReadonlyMap<string, EvidencePack[]> = (() => {
  const byControl = new Map<string, EvidencePack[]>()
  for (const pack of evidencePacks) {
    const existing = byControl.get(pack.controlId)
    if (existing) existing.push(pack)
    else byControl.set(pack.controlId, [pack])
  }
  return byControl
})()

export function packsForControl(controlId: string): EvidencePack[] {
  return BY_CONTROL.get(controlId) ?? []
}

export function packFor(controlId: string, period: Period): EvidencePack | null {
  return packsForControl(controlId).find((pack) => pack.period === period) ?? null
}

export function packsAssembledIn(period: Period): EvidencePack[] {
  return evidencePacks.filter((pack) => pack.period === period)
}

/**
 * The months this control has no evidence for. Every one of them is a month
 * somebody would have to reconstruct from scratch if it were asked about, and
 * counting them is the only way to say how much of that work is outstanding.
 */
export function periodsWithoutEvidence(controlId: string): Period[] {
  const covered = new Set(packsForControl(controlId).map((pack) => pack.period))
  return periods.filter((period) => !covered.has(period))
}

/** Working days from the close to the signature. Derived on the pack, restated nowhere. */
export function daysToEvidence(pack: EvidencePack): number {
  return pack.signedOffOnDay
}

/**
 * What a pack typically costs, across everything ever assembled. The median
 * rather than the mean, because a handful of the largest controls in the
 * busiest months would otherwise decide the figure on their own.
 */
export function medianDaysToEvidence(): number {
  const days = evidencePacks.map(daysToEvidence).sort((left, right) => left - right)
  if (days.length === 0) return 0
  return days[Math.floor(days.length / 2)]!
}

/**
 * How many entity-months a pack would have to cover in this period. Exposed
 * because the cost of assembly is the number of runs, and the number of runs
 * is the number of entities delivering — which is the sentence that explains
 * why proving a month got harder as the estate grew.
 */
export function entitiesDeliveringIn(period: Period): number {
  return entities.filter((entity) => deliversIn(entity, period)).length
}
