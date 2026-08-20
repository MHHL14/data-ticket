import type { DataProductKind } from '../model/dataProducts'
import type { Counterfactual, Proposal } from '../model/proposals'
import { DESKS, SETTLES } from '../model/proposals'
import { lineageNodeId } from '../model/nodeIds'
import type { RebuildStatus, WaitedFor } from '../model/rebuilds'
import { dataProducts, dataProductById } from '../model/dataProducts'
import { deliveryFor } from '../model/deliveries'
import { entityById, entities, deliversIn } from '../model/entities'
import { ruleById, rulesForAttributeAsAt } from '../model/dqRules'
import { BOOKS_CLOSE_DAY, deliveryLandsOn, rebuildFor, rebuildsIn } from '../model/rebuilds'
import { periodIndex, periodLabel, type Period } from '../model/periods'
import { attributeById } from '../model/attributes'
import { consumersServed, productHolding } from './build'
import { leadTimeFor, type LeadTime } from './leadTime'
import { openDeviations, qualityAsAt, qualityForEntity, standingDeviations, type Deviation, type QualitySummary } from './quality'
import { latenessPatterns, timelinessHistory, type LatenessPattern, type TimelinessRow } from './timeliness'

/**
 * HOW THE PERIOD WENT — AND THE ONE THING SOMEBODY CAN DO ABOUT IT.
 *
 * Four ways in. From the period: what arrived, what was rebuilt, what ran, what
 * went wrong. From a report: whether it could be delivered this month and on
 * what that depended. From an entity: what this supplier's history actually
 * looks like rather than a sentence about it. From a deviation: what it is, how
 * many records, since when, and who is downstream.
 *
 * **And one handling, without which none of it is worth building.** A deviation
 * gets a decision — correct it, ask for the delivery again, or accept it with a
 * reason. Every screen above ends in that decision, because a month reported
 * back at somebody with nothing to do about it is a dashboard, and a dashboard
 * is precisely what this estate already has four of.
 *
 * **Nothing is recounted here.** The pass rate is the quality block's, the
 * deviations are its deviations, the lead time is the integration block's, the
 * history is the sourcing block's. What this file adds is the arrangement: the
 * same figures assembled around a month rather than around a part of the
 * estate, so that a person who arrived asking "how did last month go" is not
 * made to visit four screens and add up. A second count of any of them would
 * eventually disagree with the screen it came from, which is the one
 * contradiction this environment cannot survive.
 *
 * **What the decision moves, and what it does not.** None of the three actions
 * makes the records stop deviating: the check failed, it failed on that many
 * records, and it will go on saying so however the month is settled. What
 * changes is that the deviation is no longer waiting on anybody — which is the
 * figure the nav carries beside Run, and the honest one to move. Reading a
 * decision as a repair would have the environment claiming that pressing a
 * button fixed a book.
 */

/* ================================================= what a month is made of */

export interface Arrival {
  entityId: string
  entityName: string
  /** The working day after the close it actually landed on. */
  landedOnDay: number
  /** The day the agreement asked for, as at this period. */
  deadlineDay: number
  daysLate: number
  /** The share of what was in scope that arrived. */
  completeness: number
  onTime: boolean
}

export interface ProductRun {
  productId: string
  productName: string
  kind: DataProductKind
  status: RebuildStatus
  /** The working day it published on, or null where it never ran. */
  ranOnDay: number | null
  note: string
  waitedFor: WaitedFor
  /** Whether it published before the books closed. A product that did not has missed the month. */
  withinClose: boolean
  /** What it waited on, said out loud. Never empty where it missed the close. */
  because: string
}

export interface PeriodRun {
  period: Period
  /** What arrived, in the order it landed. */
  arrivals: Arrival[]
  /** The ones that missed the deadline they had signed. */
  late: Arrival[]
  products: ProductRun[]
  /** The products the close was struck without. */
  missedTheClose: ProductRun[]
  quality: QualitySummary
  deviations: Deviation[]
  standing: Deviation[]
  leadTime: LeadTime | null
  says: string
}

/** What a rebuild was waiting on, in words rather than as a shape. */
function waitedForSays(waited: WaitedFor): string {
  if (waited.kind === 'delivery') return `It could not start until ${entityById(waited.entityId).name} had delivered.`
  if (waited.kind === 'data-product') return `It could not start until ${dataProductById(waited.productId).name} had published.`
  return 'Nothing upstream held it up.'
}

/**
 * One rebuild, read as a run of the month.
 *
 * `because` carries the whole reason a product missed the close, and it is
 * assembled here rather than on the screen: the same sentence is wanted on the
 * period screen, on the report screen and inside the reproduce-and-compare
 * path, and three screens composing it from the same three fields is three
 * chances to compose it differently. Exported for the third of those.
 */
export function productRunFor(productId: string, period: Period): ProductRun {
  const product = dataProductById(productId)
  const rebuild = rebuildFor(productId, period)
  const ranOnDay = rebuild?.ranOnDay ?? null
  const withinClose = ranOnDay !== null && ranOnDay <= BOOKS_CLOSE_DAY && rebuild?.status === 'succeeded'

  const because = [
    rebuild === null
      ? `Nothing was scheduled for it in ${periodLabel(period)}.`
      : rebuild.status === 'not-run'
        ? 'It did not run at all this month, and nothing downstream noticed.'
        : rebuild.status === 'failed'
          ? rebuild.note
          : ranOnDay !== null && ranOnDay > BOOKS_CLOSE_DAY
            ? `It published on working day ${ranOnDay}, ${ranOnDay - BOOKS_CLOSE_DAY} after the books closed on day ${BOOKS_CLOSE_DAY}.`
            : '',
    rebuild === null ? '' : waitedForSays(rebuild.waitedFor),
  ]
    .filter((line) => line !== '')
    .join(' ')

  return {
    productId,
    productName: product.name,
    kind: product.kind,
    status: rebuild?.status ?? 'not-run',
    ranOnDay,
    note: rebuild?.note ?? '',
    waitedFor: rebuild?.waitedFor ?? { kind: 'nothing' },
    withinClose,
    because,
  }
}

function toArrival(entityId: string, period: Period): Arrival {
  const entity = entityById(entityId)
  const delivery = deliveryFor(entityId, period)
  const daysLate = delivery?.daysLate ?? 0
  const landedOnDay = deliveryLandsOn(entityId, period)

  return {
    entityId,
    entityName: entity.name,
    landedOnDay,
    deadlineDay: landedOnDay - daysLate,
    daysLate,
    completeness: delivery?.completeness ?? 0,
    onTime: daysLate === 0,
  }
}

/**
 * THE MONTH, ASSEMBLED.
 *
 * The order is the order it happened in — the books close, the deliveries land,
 * the products rebuild, the checks run — because a screen that led with the
 * pass rate would be reporting the last consequence first, and the whole point
 * of entering from the period is that a bad month usually has one cause several
 * steps upstream of where it is noticed.
 */
export function periodRun(period: Period): PeriodRun {
  const arrivals = entities
    .filter((entity) => deliversIn(entity, period))
    .map((entity) => toArrival(entity.id, period))
    .sort((left, right) => left.landedOnDay - right.landedOnDay)

  const products = rebuildsIn(period)
    .map((rebuild) => productRunFor(rebuild.productId, period))
    .sort((left, right) => (left.ranOnDay ?? Number.MAX_SAFE_INTEGER) - (right.ranOnDay ?? Number.MAX_SAFE_INTEGER))

  const late = arrivals.filter((arrival) => !arrival.onTime)
  const missedTheClose = products.filter((product) => !product.withinClose)
  const deviations = openDeviations(period)
  const quality = qualityAsAt(period)

  const says = [
    `${arrivals.length} ${arrivals.length === 1 ? 'entity' : 'entities'} delivered`,
    late.length === 0 ? 'all of them inside the window they signed' : `${late.length} of them late`,
    `${products.length} ${products.length === 1 ? 'run' : 'runs'} were scheduled`,
    missedTheClose.length === 0
      ? 'and every one of them published before the books closed'
      : `and ${missedTheClose.length} of them did not publish before the books closed`,
    /*
      Grouped, like every other four-figure number in the environment. It read
      "1068 checks ran" beside "8,594,466 records" on the same screen, which is
      one convention printed two ways — a small thing to read past and exactly
      the kind of small thing that makes a reader wonder which of the two counts
      was typed by hand.
    */
    `${quality.checked.toLocaleString('en-GB')} checks ran and ${deviations.length.toLocaleString('en-GB')} deviated.`,
  ].join(', ')

  return {
    period,
    arrivals,
    late,
    products,
    missedTheClose,
    quality,
    deviations,
    standing: standingDeviations(period),
    leadTime: leadTimeFor(period),
    says,
  }
}

/* ==================================================== from a report */

export interface ReportRun {
  useCaseId: string
  useCaseName: string
  /** The deliveries the close waited on. Every live entity, because the close waits on all of them. */
  restsOn: Arrival[]
  /** The products holding its data, and the consumer data set built for it where there is one. */
  products: ProductRun[]
  /** The checks standing over its attributes at this period. */
  checks: number
  deviations: Deviation[]
  /** Whether every product behind it published, and published in time. */
  delivered: boolean
  /** What that answer rests on, one line per thing it depended on. */
  because: string[]
}

/**
 * The products behind one report: the ones holding its data, and the consumer
 * data set built to serve it where anybody built one.
 *
 * A report the visitor raised gets the first group and not the second, and the
 * screen says so rather than inventing a set for it — step nine of the intake
 * proposes one and nobody has built it, so claiming otherwise here would be the
 * one place an eleventh consumer was flattered against the ten that shipped.
 */
export function productsBehind(useCaseId: string, attributeIds: readonly string[], period: Period): string[] {
  const holding = attributeIds
    .map((attributeId) => productHolding(attributeId))
    .filter((product): product is NonNullable<typeof product> => product !== null)
    .map((product) => product.id)

  const sets = dataProducts
    .filter((product) => product.kind === 'consumer-data-set' && consumersServed(product.id, period).includes(useCaseId))
    .map((product) => product.id)

  return [...new Set([...holding, ...sets])]
}

/**
 * IS MY REPORT ALL RIGHT THIS MONTH?
 *
 * The attributes are handed in rather than looked up, for the reason
 * `deltaFor` takes them that way: this file may not read the session, and a
 * path that worked on the ten that shipped and not on the one somebody made
 * five minutes ago would be the eleventh consumer visibly not being one of the
 * others — on the screen where a person would most notice.
 */
export function reportRun(
  useCaseId: string,
  useCaseName: string,
  attributeIds: readonly string[],
  period: Period,
): ReportRun {
  const products = productsBehind(useCaseId, attributeIds, period).map((productId) => productRunFor(productId, period))
  const restsOn = entities.filter((entity) => deliversIn(entity, period)).map((entity) => toArrival(entity.id, period))

  const checks = attributeIds.reduce((total, attributeId) => total + rulesForAttributeAsAt(attributeId, period).length, 0)
  const deviations = openDeviations(period).filter((deviation) => attributeIds.includes(deviation.attributeId))
  const missed = products.filter((product) => !product.withinClose)
  const late = restsOn.filter((arrival) => !arrival.onTime)

  const because = [
    products.length === 0
      ? 'Nothing in the estate publishes what this report asks for, so there is no run behind it to have gone right or wrong.'
      : `${products.length} ${products.length === 1 ? 'run stands' : 'runs stand'} behind it, of which ${products.length - missed.length} published before the books closed.`,
    ...missed.map((product) => `${product.productName} did not make the close. ${product.because}`),
    late.length === 0
      ? `Every delivery it rests on arrived inside the window as at ${periodLabel(period)}.`
      : `It rests on ${late.length} ${late.length === 1 ? 'delivery' : 'deliveries'} that arrived late — ${late
          .map((arrival) => `${arrival.entityName}, ${arrival.daysLate} working ${arrival.daysLate === 1 ? 'day' : 'days'} past the deadline`)
          .join('; ')}.`,
    deviations.length === 0
      ? 'No check standing over its data deviated this month.'
      : `${deviations.length} ${deviations.length === 1 ? 'check' : 'checks'} over its data deviated, and every one of them is still waiting on somebody to decide what happens next.`,
    products.some((product) => product.kind === 'consumer-data-set')
      ? ''
      : 'Nothing has been built to serve this report a data set of its own, so whatever it receives it receives as an extract that nothing here models.',
  ].filter((line) => line !== '')

  return {
    useCaseId,
    useCaseName,
    restsOn,
    products,
    checks,
    deviations,
    delivered: products.length > 0 && missed.length === 0,
    because,
  }
}

/* ==================================================== from an entity */

export interface EntityRun {
  entityId: string
  entityName: string
  history: TimelinessRow[]
  patterns: LatenessPattern[]
  quality: QualitySummary
  deviations: Deviation[]
  says: string
}

/**
 * One supplier over the whole record. Not a verdict on the month — the month is
 * the period screen's job — but the shape of the relationship, which is the
 * only thing that makes a late January worth a conversation rather than an
 * apology.
 */
export function entityRun(entityId: string, period: Period): EntityRun {
  const entity = entityById(entityId)
  const history = deliversIn(entity, period) ? timelinessHistory(entityId, period) : []
  const patterns = latenessPatterns(entityId, period)
  const quality = qualityForEntity(entityId, period)
  const deviations = openDeviations(period).filter((deviation) => deviation.entityId === entityId)

  const late = history.filter((row) => row.daysLate > 0).length
  const short = history.filter((row) => !row.meetsStandard).length

  const says =
    history.length === 0
      ? `${entity.name} was not delivering as at ${periodLabel(period)}. It onboarded in ${periodLabel(entity.onboardedAt)}, and a book that was not there did not arrive late.`
      : `${history.length} deliveries as at ${periodLabel(period)}: ${late} arrived past the deadline and ${short} fell short of the completeness the agreement asks for. ${
          patterns.length === 0
            ? 'Nothing in that history recurs.'
            : patterns.length === 1
              ? 'One of those late deliveries is a pattern rather than an accident.'
              : `${patterns.length} of those late deliveries are patterns rather than accidents.`
        }`

  return { entityId, entityName: entity.name, history, patterns, quality, deviations, says }
}

/* ==================================================== from a deviation */

/**
 * A deviation named so that a decision can be taken on exactly one of them.
 *
 * The rule id carries a colon of its own — `days-past-due:r4` — so the id is
 * read from the end rather than split from the front. An entity id and a period
 * never contain one, which is what makes reading backwards safe and is the
 * reason it is written down here rather than assumed by the next reader.
 */
export function deviationId(deviation: { ruleId: string; entityId: string; period: Period }): string {
  return `deviation:${deviation.ruleId}:${deviation.entityId}:${deviation.period}`
}

export function parseDeviationId(id: string): { ruleId: string; entityId: string; period: Period } | null {
  const parts = id.split(':')
  if (parts.length < 4 || parts[0] !== 'deviation') return null

  const period = parts[parts.length - 1]!
  const entityId = parts[parts.length - 2]!
  const ruleId = parts.slice(1, parts.length - 2).join(':')
  if (ruleId === '' || entityId === '' || period === '') return null

  return { ruleId, entityId, period }
}

/** How many months this deviation has been going on for, as at the period it is read at. */
function standingFor(deviation: Deviation): number {
  return periodIndex(deviation.period) - periodIndex(deviation.deviatingSince)
}

/** After this many months a deviation is not a break somebody is fixing. */
const LIVED_WITH_AFTER = 12

/**
 * WHAT THIS BREAK'S PROPOSAL TURNED ON.
 *
 * How long it has been failing, and nothing else. Under a year it is an
 * incident and correcting it at the source is the ordinary, cheapest answer;
 * past a year the same correction proposes what has already not happened a
 * dozen times, and the honest proposal is to record the decision the bank has
 * evidently already taken.
 *
 * Built from the same figure the confidence is built from, which is the whole
 * argument for it living here: a sentence written on a screen would go on
 * saying *first month* long after the record had moved on.
 */
function counterfactualFor(deviation: Deviation, months: number): Counterfactual {
  const rule = ruleById(deviation.ruleId)
  const entity = entityById(deviation.entityId)

  if (months >= LIVED_WITH_AFTER) {
    return {
      hinges: `“${rule.checks}” has failed at ${entity.name} in every month since ${periodLabel(deviation.deviatingSince)} — ${months} of them.`,
      otherwise: `Had it started failing this month, this would have been a correction to make at the source and the cheapest answer on offer. After ${months} months it is a state somebody has been living with, and what is actually being proposed is that the bank writes down the decision it has already taken.`,
      turnsOn: lineageNodeId('rule', rule.id),
    }
  }

  return {
    hinges:
      months === 0
        ? `“${rule.checks}” failed at ${entity.name} for the first time in ${periodLabel(deviation.period)}.`
        : `“${rule.checks}” has failed at ${entity.name} for ${months} ${months === 1 ? 'month' : 'months'}, since ${periodLabel(deviation.deviatingSince)}.`,
    otherwise: `Had it been failing unbroken since before ${periodLabel(deviation.period)} by a year or more, this would have come back as a decision to record rather than a correction to make — because correcting a break that has survived twelve closes proposes what has already not happened twelve times.`,
    turnsOn: lineageNodeId('rule', rule.id),
  }
}

function proposalFor(deviation: Deviation): Proposal {
  const rule = ruleById(deviation.ruleId)
  const attribute = attributeById(deviation.attributeId)
  const entity = entityById(deviation.entityId)
  const months = standingFor(deviation)
  const share = deviation.recordsChecked === 0 ? 0 : deviation.recordsDeviating / deviation.recordsChecked

  return {
    id: deviationId(deviation),
    proposes: `Correct the ${deviation.recordsDeviating.toLocaleString('en-GB')} records of ${attribute.name} failing this check at ${entity.name}, and restate ${periodLabel(deviation.period)}.`,
    basis: [
      { what: 'The check', detail: `${rule.checks} — a ${rule.category} check, in force as at ${periodLabel(deviation.period)}.` },
      {
        what: 'What it found',
        detail: `${deviation.recordsDeviating.toLocaleString('en-GB')} of ${deviation.recordsChecked.toLocaleString('en-GB')} records read, ${(share * 100).toFixed(1)}% of the book. ${deviation.note}`,
      },
      {
        what: 'Deviating since',
        detail:
          months === 0
            ? `${periodLabel(deviation.period)} — the first month it has failed at this book.`
            : `${periodLabel(deviation.deviatingSince)} — ${months} unbroken ${months === 1 ? 'month' : 'months'} as at ${periodLabel(deviation.period)}.`,
      },
      {
        what: 'Who is downstream',
        detail:
          deviation.consumers.length === 0 && deviation.takingAnExtract.length === 0
            ? `Nothing built carries this datum to anybody, and no consumer asks for it as at ${periodLabel(deviation.period)}.`
            : `${deviation.consumers.length} ${deviation.consumers.length === 1 ? 'consumer receives' : 'consumers receive'} it through a data set somebody built, and ${deviation.takingAnExtract.length} more asked for it and take an extract nothing here models — those are the ones nobody thinks to tell.`,
      },
    ],
    confidence:
      months >= LIVED_WITH_AFTER
        ? {
            level: 'low',
            because: `It has failed every month since ${periodLabel(deviation.deviatingSince)}. ${months} months of one failure is not an incident to correct, it is a state somebody has been living with — and proposing the correction again proposes what has already not happened ${months} times.`,
          }
        : months === 0
          ? {
              level: 'high',
              because:
                'First month this check has failed at this book, and the records behind it are this month’s. Correcting at the source is the ordinary answer to a new break, and the cheapest one on offer.',
            }
          : {
              level: 'medium',
              because: `It has failed for ${months} ${months === 1 ? 'month' : 'months'}. Long enough that the records are not going to right themselves, and short enough that nobody has yet decided to live with it.`,
            },
    openQuestion:
      'Whether the records are wrong or the check is. Nothing in this estate records what the delivering entity meant by these values, so a check that has failed every month may be reading a book that is perfectly correct under a definition nobody wrote down here.',
    wouldChange: counterfactualFor(deviation, months),
    settles: { question: SETTLES.deviation, desk: DESKS.data },
    effect: {
      kind: 'decide-deviation',
      ruleId: deviation.ruleId,
      entityId: deviation.entityId,
      period: deviation.period,
    },
    /*
      The deviation's own three verbs. They are the same three acts the card
      always offers — take the proposal, take it on different terms, decline it
      and say why — and calling the third one "Reject" over a button that means
      "we are going to live with this" would have a visitor misreading their own
      trail for the rest of the session.
    */
    wording: {
      accept: 'Correct it',
      adjust: 'Re-request the delivery',
      reject: 'Accept it, with a reason',
      askAdjust: 'What is being re-requested, and from whom?',
      askReject: 'Why is this being accepted rather than corrected?',
      decided: {
        accept: 'You sent this back to be corrected',
        adjust: 'You re-requested the delivery',
        reject: 'You accepted this deviation',
      },
    },
  }
}

/**
 * One proposal per deviation the month's checks found, worst first.
 *
 * Ordered by the records behind them rather than by a severity, because nothing
 * in this estate assigns severities and inventing one here would be the
 * environment taking a judgement away from the person whose job it is.
 */
export function deviationProposals(period: Period): Proposal[] {
  return openDeviations(period)
    .sort((left, right) => right.recordsDeviating - left.recordsDeviating)
    .map(proposalFor)
}

/**
 * The proposal an id names, or null where the month's checks did not find it.
 *
 * Null rather than a throw for the reason `proposalById` answers null: ids
 * arrive from a stored session and from a URL, and a deviation that has since
 * been corrected in a later month is not a crash, it is a break that is not
 * open here.
 */
export function deviationProposalById(id: string, period: Period): Proposal | null {
  const parsed = parseDeviationId(id)
  if (parsed === null) return null

  const found = openDeviations(period).find(
    (deviation) =>
      deviation.ruleId === parsed.ruleId &&
      deviation.entityId === parsed.entityId &&
      deviation.period === parsed.period,
  )

  return found === undefined ? null : proposalFor(found)
}
