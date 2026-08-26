import { attributeById, attributes } from '../model/attributes'
import { recordsInScope } from '../model/dqRuns'
import { deliversIn, entityById } from '../model/entities'
import { periodIndex, periodLabel, periods, type Period } from '../model/periods'
import { termById } from '../model/terms'
import { useCaseById } from '../model/useCases'
import {
  AXES,
  axisById,
  bridgeOf,
  type Bridge,
  type Driver,
  type Tolerance,
} from '../model/bridge'
import type { Estate } from './withSession'

/**
 * THE BRIDGE, BUILT OUT OF WHAT THE REGISTERS ACTUALLY HOLD.
 *
 * `model/bridge.ts` is the arithmetic and the spine of causes; this is where
 * the two figures come from and where the causes somebody expected are turned
 * into amounts. It is a derivation rather than part of the declaration because
 * a figure that a screen computes is a figure that will eventually disagree
 * with the screen next to it, and because a test that has to press a button to
 * check an addition is a test nobody trusts.
 *
 * **Nothing here is a second answer to a question already answered.**
 * `derive/reconciliation.ts` says *where* two consumers of a term part company
 * — at the meaning, at the demand, or in the chain — and it is read unchanged
 * by the same situation. What is new here is *what it is worth*, which is a
 * different question and one nothing in this environment answered before.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * WHAT THE TWO FIGURES ARE, AND WHY THEY ARE COUNTED IN RECORDS
 * ─────────────────────────────────────────────────────────────────────────
 *
 * Each report's figure is **the population it is entitled to count for this
 * term at its own close**: for every datum of the term that it asks for, over
 * every entity inside the registered perimeter that was delivering at that
 * close, the records the book holds multiplied by the share of them that
 * actually carry a value.
 *
 * In records and not in euro, and that is the whole of the honesty of it. This
 * estate holds how large each book is and how much of each datum arrives; it
 * holds no reported amount for any return, and inventing one so that a bridge
 * could be denominated in money would be the environment printing a figure it
 * had not counted, on the screen whose entire argument is that it counts what
 * it prints.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * AND THE CLOSE IS THE REPORT'S OWN, NOT THE ONE SOMEBODY TYPED
 * ─────────────────────────────────────────────────────────────────────────
 *
 * A monthly return and an annual one asked about at the same reference date are
 * not struck on the same close, and that single fact is the commonest
 * reconciliation difference in the trade. So a report's close is read off its
 * cadence — the latest close at or before the reference date that the report
 * actually files on — and where the two differ the bridge can put a figure on
 * the gap.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * THE RESIDUAL IS WHAT YOUR EXPECTATION DOES NOT ACCOUNT FOR
 * ─────────────────────────────────────────────────────────────────────────
 *
 * This is the part worth reading twice, because the tempting shape is wrong.
 * The design asks the person for the causes they **expect**, and those are the
 * causes the bridge is built out of — not every cause the registers could
 * reach. A bridge assembled out of everything the environment happens to know
 * would close to nothing every time, because both figures were counted here out
 * of one estate: three causes decompose that difference exactly, and a residual
 * that is structurally nil is a residual that says nothing.
 *
 * A bridge is an argument, and the argument is somebody's. You say what you
 * believe is at work, the registers size what they can of it, and the residual
 * is the distance between your explanation and the facts. Expect nothing and
 * nothing is named. Expect a cause the registers cannot measure and it stands
 * in the bridge with no figure against it, leaving the residual exactly where
 * it was — which is the answer, not a shortfall in it.
 */

/** One report as this bridge reads it: its own cadence, and the close that follows from it. */
export interface ReportAt {
  useCaseId: string
  useCaseName: string
  cadence: string
  close: Period
  /** The entities inside the perimeter that were delivering at that close. */
  entityIds: readonly string[]
  /** The data of this term it asks for at that close. */
  attributeIds: readonly string[]
  /** Its population for the term, in records. */
  counted: number
}

export interface TermBridge {
  termId: string
  termName: string
  left: ReportAt
  right: ReportAt
  bridge: Bridge
  /** True where the two are struck on the same month, which is the ordinary case. */
  sameClose: boolean
  /**
   * WHETHER EITHER OF THEM ASKED FOR THIS TERM AT ITS OWN CLOSE.
   *
   * The two share a term when both ask for it **at the reference date** — and
   * each is then struck on its own close, which for a quarterly or an annual
   * return is an earlier month. A requirement raised between that close and the
   * reference date is therefore shared and, at the months the two are actually
   * compared at, asked for by neither.
   *
   * Both figures come back nought, which reads as two reports that agree.
   * They do not agree; there is nothing to compare, and the two are not the
   * same finding at all — it is the same distinction the quality situation
   * draws between a check that passed and a check that did not run.
   */
  asked: boolean
}

/* ======================================================================== */
/*  WHICH CLOSE EACH REPORT IS STRUCK ON                                    */
/* ======================================================================== */

/**
 * Whether a month is a close this cadence files on.
 *
 * Read off the cadence the record already holds against each consumer rather
 * than off a second table of frequencies, so a report whose cadence changes
 * changes what it is compared at in the same breath. A cadence the record does
 * not recognise — *continuous* is the real one — files at every month, which is
 * what continuous means.
 */
function filesAt(cadence: string, period: Period): boolean {
  const month = Number(period.split('-')[1])

  switch (cadence.toLowerCase()) {
    case 'quarterly':
      return month % 3 === 0
    case 'annual':
      return month === 12
    default:
      return true
  }
}

/**
 * THE LATEST CLOSE AT OR BEFORE THE REFERENCE DATE THAT THIS REPORT FILES ON.
 *
 * Clamped to the record rather than reaching behind it: an annual return asked
 * about in June 2022 would be struck on December 2021, which this record does
 * not hold, and a figure counted over a month that does not exist would be
 * nought presented as a population. Where there is no earlier close the record
 * holds, the earliest month it does hold is used and `sameClose` tells the
 * reader the two are not as far apart as their cadences imply.
 */
export function closeOf(useCaseId: string, period: Period): Period {
  const { cadence } = useCaseById(useCaseId)
  const upTo = periodIndex(period)

  for (let at = upTo; at >= 0; at -= 1) {
    const candidate = periods[at]!
    if (filesAt(cadence, candidate)) return candidate
  }

  return periods[0]!
}

/* ======================================================================== */
/*  WHAT ONE REPORT COUNTS                                                  */
/* ======================================================================== */

/** The data in the store carrying one term. */
function attributesOfTerm(termId: string): string[] {
  return attributes
    .filter((attribute) => !attribute.orphan && attribute.termId === termId)
    .map((attribute) => attribute.id)
}

/**
 * THE RECORDS ONE DATUM IS ACTUALLY CARRIED ON, AT ONE ENTITY, AT ONE CLOSE.
 *
 * The book multiplied by the share of it that carries a value. Both halves are
 * the estate's own: `recordsInScope` is how large the book was that month, and
 * the coverage row is what the delivery agreement and the arrival actually
 * produced. A population counted on the book alone would claim every record
 * carried the datum, which is the thing coverage exists to say is not true.
 */
type Coverage = (attributeId: string, period: Period) => Map<string, number>

function carriedOn(coverage: Coverage, attributeId: string, entityId: string, close: Period): number {
  const fraction = coverage(attributeId, close).get(entityId) ?? 0
  return Math.round(recordsInScope(entityId, close) * fraction)
}

/** One report's population for one term, over a set of entities and a set of its data. */
function population(
  coverage: Coverage,
  entityIds: readonly string[],
  attributeIds: readonly string[],
  close: Period,
): number {
  let total = 0
  for (const attributeId of attributeIds) {
    for (const entityId of entityIds) total += carriedOn(coverage, attributeId, entityId, close)
  }
  return total
}

/* ======================================================================== */
/*  THE BRIDGE                                                              */
/* ======================================================================== */

export interface BridgeAsked {
  left: string
  right: string
  termId: string
  period: Period
  /** The perimeter the whole run works inside — §5's own, never widened here. */
  perimeter: readonly string[]
  /** The axes somebody expects to be at work. The bridge is built out of these. */
  expected: readonly string[]
  /** The cause somebody named themselves, where they named one. */
  own: { label: string; amount: number | null } | null
  tolerance: Tolerance
}

/**
 * ONE TERM'S BRIDGE, FROM REPORT A'S POPULATION TO REPORT B'S.
 *
 * The three axes with a figure behind them are worked out as three independent
 * questions rather than as a decomposition, because that is what they are: what
 * the gap between the two closes is worth over the books both had; what the
 * books only one of them had are worth; and what the data only one of them asks
 * for are worth. Together they happen to account for the whole difference,
 * which is a property of both figures having been counted here — and precisely
 * why only the ones somebody expected enter the bridge.
 */
export function bridgeFor(estate: Estate, asked: BridgeAsked): TermBridge {
  const coverage = coverageReader(estate)
  const term = termById(asked.termId)
  const carried = attributesOfTerm(asked.termId)

  const at = (useCaseId: string): ReportAt => {
    const useCase = useCaseById(useCaseId)
    const close = closeOf(useCaseId, asked.period)
    const asksFor = new Set(
      estate.requirementsForUseCase(useCaseId, close).map((requirement) => requirement.attributeId),
    )
    const attributeIds = carried.filter((attributeId) => asksFor.has(attributeId))
    /*
      The perimeter and the books that were actually there, intersected. An
      entity inside the perimeter that was not delivering at that close
      contributes nothing and is not in the population — which is the same rule
      the quality situation applies to a check that could not run, and for the
      same reason: a book that was not there did not report nought, it did not
      report.
    */
    const entityIds = asked.perimeter.filter((entityId) => deliversIn(entityById(entityId), close))

    return {
      useCaseId,
      useCaseName: useCase.name,
      cadence: useCase.cadence,
      close,
      entityIds,
      attributeIds,
      counted: population(coverage, entityIds, attributeIds, close),
    }
  }

  const left = at(asked.left)
  const right = at(asked.right)

  const shared = left.entityIds.filter((entityId) => right.entityIds.includes(entityId))
  const onlyLeft = left.entityIds.filter((entityId) => !right.entityIds.includes(entityId))
  const onlyRight = right.entityIds.filter((entityId) => !left.entityIds.includes(entityId))

  /** What each of the three axes the registers reach is worth, asked independently. */
  const worth: Record<string, number> = {
    'reference-date':
      population(coverage, shared, left.attributeIds, left.close) -
      population(coverage, shared, left.attributeIds, right.close),
    'reporting-unit':
      population(coverage, onlyLeft, left.attributeIds, left.close) -
      population(coverage, onlyRight, left.attributeIds, right.close),
    population:
      population(coverage, right.entityIds, left.attributeIds, right.close) -
      population(coverage, right.entityIds, right.attributeIds, right.close),
  }

  const says: Record<string, string> = {
    'reference-date':
      left.close === right.close
        ? `Both are struck on ${periodLabel(left.close)}, so the close accounts for nothing.`
        : `${left.useCaseName} is ${left.cadence.toLowerCase()} and strikes on ${periodLabel(left.close)}; ${right.useCaseName} is ${right.cadence.toLowerCase()} and strikes on ${periodLabel(right.close)}. This is what the book did between the two.`,
    'reporting-unit':
      onlyLeft.length === 0 && onlyRight.length === 0
        ? 'The same entities were delivering at both closes, so the reporting unit accounts for nothing.'
        : `${onlyLeft.length + onlyRight.length} ${onlyLeft.length + onlyRight.length === 1 ? 'entity was' : 'entities were'} delivering at one of the two closes and not the other.`,
    population:
      left.attributeIds.length === right.attributeIds.length
        ? 'The two ask for the same data of this term, so the population accounts for nothing.'
        : `${left.useCaseName} asks for ${left.attributeIds.length} of this term's data and ${right.useCaseName} asks for ${right.attributeIds.length}.`,
  }

  /*
    In the spine's own order rather than in the order somebody happened to tick
    them, so that two bridges of the same pair read the same way down the page.
  */
  const drivers: Driver[] = AXES.filter((axis) => asked.expected.includes(axis.id)).map((axis) => ({
    axisId: axis.id,
    label: axis.label,
    amount: axis.uncounted === null ? (worth[axis.id] ?? 0) : null,
    says: axis.uncounted ?? says[axis.id] ?? '',
  }))

  /*
    AND THE CAUSE SOMEBODY NAMED THEMSELVES, LAST AND ON EQUAL TERMS.

    The supervisor's own template says the row headings are illustrative and
    should be adapted by the bank, so this is the expected path rather than the
    exception — and it is the only thing a person supplies that can move the
    residual, which is exactly right: the spine is what the registers reach, and
    closing what the registers cannot reach is the bank's own work.
  */
  if (asked.own !== null && asked.own.label.trim() !== '') {
    drivers.push({
      axisId: 'named-by-you',
      label: asked.own.label.trim(),
      amount: asked.own.amount,
      says:
        asked.own.amount === null
          ? 'Named by you, with no figure against it. Nothing here can size a cause it has never heard of.'
          : 'Named by you, and quantified by you. The spine reaches what the registers hold; this is the part that is yours.',
      named: true,
    })
  }

  return {
    termId: asked.termId,
    termName: term.name,
    left,
    right,
    bridge: bridgeOf(left.counted, right.counted, drivers, asked.tolerance),
    sameClose: left.close === right.close,
    asked: left.attributeIds.length > 0 || right.attributeIds.length > 0,
  }
}

/** An axis id somebody may have ticked, kept only where the spine still holds it. */
export function knownAxes(expected: readonly string[]): string[] {
  return expected.filter((id) => axisById(id) !== null)
}

/**
 * COVERAGE, READ ONCE PER DATUM PER MONTH.
 *
 * A pair of reports over sixty shared terms asks this the better part of a
 * thousand times, and every call walks the deliveries. The cache is per bridge
 * run rather than module-wide, because the estate a visitor has left is not the
 * estate the next one will, and a cache that outlived the run would hand one
 * session's coverage to another.
 */
function coverageReader(estate: Estate): Coverage {
  const held = new Map<string, Map<string, number>>()

  return (attributeId, period) => {
    const key = `${attributeId}|${period}`
    const already = held.get(key)
    if (already !== undefined) return already

    const rows = attributeId === '' ? [] : estate.coverageForAttribute(attributeId, period)
    const fresh = new Map(rows.map((row) => [row.entityId, row.fraction]))
    held.set(key, fresh)
    return fresh
  }
}

/** The name of one datum, for the note that lists what each report asks for. */
export function attributeName(attributeId: string): string {
  return attributeById(attributeId).name
}
