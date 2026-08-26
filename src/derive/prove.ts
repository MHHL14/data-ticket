import type { DQRun } from '../model/dqRuns'
import type { LineageWalk } from './lineage'
import type { TermOverlay } from '../model/terms'
import type { AssemblyCost, EvidencePack } from '../model/evidence'
import { assemblyCostFor, packFor, runsInPack } from '../model/evidence'
import { attributeById } from '../model/attributes'
import { controlById, findControl, regimeLabel, rulesRequiredBy } from '../model/controls'
import { definitionAt, termById, terms } from '../model/terms'
import { entityById } from '../model/entities'
import { ruleById } from '../model/dqRules'
import { deviationsIn, runsForRule } from '../model/dqRuns'
import { BOOKS_CLOSE_DAY } from '../model/rebuilds'
import { CURRENT_PERIOD, periodIndex, periodLabel, recordDateLabel, type Period } from '../model/periods'
import { labelFor, whereItCameFrom } from './lineage'
import { periodRun, productsBehind, productRunFor } from './run'

/**
 * SHOW IT, AND SHOW THAT IT HOLDS.
 *
 * Four paths, and they are four different questions people are already being
 * asked and cannot answer quickly. Where did this figure come from. Show me the
 * evidence behind this control. What is not being watched at all. And —
 * the one this block is finally judged on — reproduce what you reported two
 * years ago and explain the difference.
 *
 * **The fourth is the requirement model validation actually has**, and it is
 * the path that leans hardest on what does not exist. There is no snapshot
 * store in this estate, so nothing anywhere holds the figures as they stood at
 * a close. What this file can therefore honestly do is not "recompute the
 * number" — it is to name **every reason the number would come out
 * differently**, from records the estate does hold, and to say plainly that the
 * arithmetic itself would need a store nobody has built. A screen that printed
 * two figures side by side would be inventing the one on the left, which is
 * exactly the behaviour this environment exists to argue against.
 *
 * Three causes, and no fourth, because these are the three the estate can
 * evidence: a definition that has changed since, a run the close was struck
 * without, and a check whose records were repaired the following month.
 *
 * **Nothing here recounts.** The chain is the lineage graph's walk, the pack is
 * the evidence model's arithmetic, coverage is plan 5's derivation asked rather
 * than repeated. What this file adds is the arrangement and the artefact.
 */

/* ============================================================ 1 · the origin */

export interface Origin {
  nodeId: string
  label: string
  period: Period
  walk: LineageWalk
  says: string
}

/**
 * Where a figure came from, end to end, with the breaks left in.
 *
 * The walk is the graph's own, in the direction it takes as an argument. A
 * second traversal written for this screen would eventually disagree with the
 * lineage tab, and a chain that says two things on two screens is worth less
 * than no chain at all.
 */
export function originOf(nodeId: string, period: Period): Origin {
  const walk = whereItCameFrom(nodeId, period)

  return {
    nodeId,
    label: labelFor(nodeId, period),
    period,
    walk,
    says:
      walk.steps.length === 0
        ? `Nothing in the estate as at ${periodLabel(period)} carries that name, so there is no chain behind it to show.`
        : `${walk.steps.length} steps back to the source as at ${periodLabel(period)}, ${
            walk.breaks.length === 0
              ? 'and the chain can be read end to end.'
              : `and it cannot be read end to end: ${walk.breaks.length} ${walk.breaks.length === 1 ? 'break' : 'breaks'} in it, each named below rather than reported as a percentage.`
          }`,
  }
}

/**
 * The chain as something a person can put in a folder.
 *
 * Plain text rather than a rendered document, and that is the honest shape: an
 * artefact whose whole purpose is to be filed, forwarded and read by somebody
 * two years later should not need this environment to open it.
 */
export function originArtefact(origin: Origin): string {
  const lines = [
    `WHERE THIS FIGURE COMES FROM`,
    ``,
    `Figure:            ${origin.label}`,
    `Reporting period:  ${periodLabel(origin.period)}`,
    `Walked:            upstream, ${origin.walk.steps.length} steps, ${origin.walk.edges.length} links`,
    `Complete:          ${origin.walk.complete ? 'yes — the walk ran out of graph rather than out of depth' : 'no — the walk was bounded'}`,
    ``,
    `THE CHAIN`,
    ...origin.walk.steps.map(
      (step) =>
        `${'  '.repeat(Math.min(step.depth, 8))}${step.depth === 0 ? '' : '↑ '}${step.node.label}${
          step.via === null ? '' : `   (${step.via.kind})`
        }`,
    ),
    ``,
    origin.walk.breaks.length === 0 ? `NO BREAKS. The chain reads end to end.` : `WHERE IT BREAKS`,
    ...origin.walk.breaks.map((gap) => `- ${gap.label}: ${gap.says}`),
    ``,
    `Counted from the estate at the moment of export, and stored nowhere.`,
    `The figures behind it as they stood at the close are not held anywhere in this bank;`,
    `this artefact shows the path, not the numbers that ran down it.`,
  ]

  return lines.join('\n')
}

/* =============================================================== 2 · the pack */

export interface PackAssembly {
  controlId: string
  controlName: string
  attributeName: string
  framework: string
  period: Period
  runs: DQRun[]
  passed: number
  deviated: number
  notRun: number
  /** The pack somebody actually put together at the time, or null for the fifty closes nobody did. */
  assembled: EvidencePack | null
  /** What assembling it costs, whether or not anybody ever did. */
  cost: AssemblyCost | null
  signedOffBy: string
  says: string
}

/**
 * ONE HANDLING WHERE TODAY THERE ARE WEEKS.
 *
 * Everything a pack contains is already in the estate — the runs, what they
 * read, what they found, the chain under them, the role that has to sign. What
 * does not exist is anybody putting it together, which is why most of the
 * fifty-four closes have nothing behind them and why the ones that do took the
 * better part of a month.
 *
 * The cost comes from the evidence model's own arithmetic rather than from a
 * number written here, so it moves when the estate does: onboard two more
 * entities and the same pack takes longer, for exactly the reason a reader
 * would expect.
 *
 * Null for a control the estate does not hold, because a control id arrives
 * from a URL.
 */
export function packAssembly(controlId: string, period: Period): PackAssembly | null {
  const control = findControl(controlId)
  if (control === null) return null

  const assembled = packFor(controlId, period)
  /*
    Where a pack exists these are exactly its contents, and where none does they
    are what one would contain. The same call answers both, which is the point:
    a screen that read an assembled pack one way and an unassembled month
    another would be showing two different things under one heading, on the
    path whose whole subject is that evidence is evidence.
  */
  const all = assembled === null ? runsUnderControl(control.id, period) : runsInPack(assembled)
  const cost = assemblyCostFor(controlId, period)

  const passed = all.filter((run) => run.outcome === 'passed').length
  const deviated = all.filter((run) => run.outcome === 'deviated').length
  const notRun = all.filter((run) => run.outcome === 'not-run').length

  return {
    controlId,
    controlName: controlName(controlId),
    attributeName: attributeById(control.attributeId).name,
    framework: regimeLabel(control.regime),
    period,
    runs: all,
    passed,
    deviated,
    notRun,
    assembled,
    cost,
    signedOffBy: control.signedBy,
    says:
      cost === null
        ? `Nothing ran under this control in ${periodLabel(period)}, so there is nothing to assemble. A pack of nothing would read as evidence, which is worse than no pack at all.`
        : assembled === null
          ? `Nobody assembled a pack for ${periodLabel(period)}. Doing it by hand is ${cost.runs} runs to find, print and explain — ${cost.gatherDays} working ${cost.gatherDays === 1 ? 'day' : 'days'} once the month had published on day ${cost.dataReadyOnDay}, and ${cost.signOffDays} more waiting for ${control.signedBy} to sign. Day ${cost.signedOffOnDay} after the close, for a month that shut on day ${BOOKS_CLOSE_DAY}.`
          : `A pack was assembled for ${periodLabel(period)} — ${assembled.occasion} It was complete on day ${assembled.assembledOnDay} and signed on day ${assembled.signedOffOnDay}.`,
  }
}

/** The month's runs under one control's required checks, for a month with no pack behind it. */
function runsUnderControl(controlId: string, period: Period): DQRun[] {
  const required = rulesRequiredBy(controlById(controlId)).map((rule) => rule.id)
  return required.flatMap((ruleId) => runsForRule(ruleId).filter((run) => run.period === period))
}

export function packArtefact(assembly: PackAssembly): string {
  return [
    `CONTROL EVIDENCE PACK`,
    ``,
    `Control:           ${assembly.controlName}`,
    `Framework:         ${assembly.framework}`,
    `Element:           ${assembly.attributeName}`,
    `Reporting period:  ${periodLabel(assembly.period)}`,
    `Signed by:         ${assembly.signedOffBy}`,
    `Assembled:         ${
      assembly.assembled === null
        ? 'never — this month has no pack behind it in the record'
        : `${assembly.assembled.assembledBy}, complete on working day ${assembly.assembled.assembledOnDay}`
    }`,
    ``,
    `WHAT RAN`,
    `${assembly.runs.length} runs — ${assembly.passed} passed, ${assembly.deviated} deviated, ${assembly.notRun} could not run.`,
    ``,
    ...assembly.runs.map(
      (run) =>
        `- ${ruleById(run.ruleId).checks}\n  at ${entityById(run.entityId).name}: ${run.outcome}, ${run.recordsDeviating.toLocaleString('en-GB')} of ${run.recordsChecked.toLocaleString('en-GB')} records${run.note === '' ? '' : ` — ${run.note}`}`,
    ),
    ``,
    `SIGN-OFF`,
    /* The boundary rather than the signature state; see the panel's own comment in `ProveView`. */
    `${assembly.signedOffBy} signs it, and nothing in this environment can do that on their`,
    `behalf — which is the whole reason a pack is worth anything.`,
  ].join('\n')
}

/* ========================================================== 4 · reproducing */

/**
 * The three reasons a period would come out differently if it were recomputed
 * today. Three and no fourth, because these are the three the estate can
 * evidence — anything else would be a guess dressed as a cause.
 */
export type DifferenceCause = 'definition-changed' | 'missed-the-close' | 'deviation-corrected'

export interface Difference {
  cause: DifferenceCause
  /** The thing that differs — a term, a run, a check. */
  what: string
  /** How it stood when the period was reported. */
  asReported: string
  /** How the same question answers now. */
  asRecomputed: string
  /** Why it moved. Never empty: a difference without a cause is a discrepancy. */
  because: string
  /** When it moved. */
  since: Period
}

export interface Reproduction {
  useCaseId: string
  useCaseName: string
  period: Period
  differences: Difference[]
  identical: boolean
  says: string
  /** What is being reproduced, and — as plainly — what is not. */
  reproduces: string
}

const CAUSE_LABELS: Record<DifferenceCause, string> = {
  'definition-changed': 'A definition changed',
  'missed-the-close': 'The close was struck without it',
  'deviation-corrected': 'The records were repaired afterwards',
}

export function causeLabel(cause: DifferenceCause): string {
  return CAUSE_LABELS[cause]
}

/** The first wording that took effect after the period, and why it did. */
function changedAfter(termId: string, period: Period) {
  return termById(termId)
    .versions.filter((version) => version.from !== 'in-force-at-open' && version.from > period)
    .sort((left, right) => periodIndex(left.from as Period) - periodIndex(right.from as Period))[0]
}

/**
 * REPRODUCE THE PERIOD, AND EXPLAIN WHAT MOVED.
 *
 * The three causes are gathered in the order a reader can act on them: what the
 * words meant, what had arrived, and what has been repaired since. Each carries
 * how it stood then, how it stands now, and why — because a difference without
 * a cause is a discrepancy, and a discrepancy in a model validation is a
 * finding against the bank rather than an explanation from it.
 *
 * The attributes are handed in for the reason every other path here takes them
 * that way: a report the visitor raised five minutes ago has to reproduce
 * exactly like the ten that shipped.
 */
export function reproduce(
  useCaseId: string,
  useCaseName: string,
  attributeIds: readonly string[],
  period: Period,
  overlay?: TermOverlay,
): Reproduction {
  const scope = new Set(attributeIds)
  const differences: Difference[] = []

  /* ------------------------------------------------ a definition that changed */
  const termIds = new Set(
    [...scope].map((attributeId) => attributeById(attributeId).termId).filter((termId) => termId !== ''),
  )

  for (const term of terms) {
    if (!termIds.has(term.id)) continue

    const then = definitionAt(term, period, overlay)
    const now = definitionAt(term, CURRENT_PERIOD, overlay)
    if (then === null || now === null || then === now) continue

    const version = changedAfter(term.id, period)

    differences.push({
      cause: 'definition-changed',
      what: term.name,
      asReported: then,
      asRecomputed: now,
      because:
        version === undefined
          ? `The wording in force now is not the wording that was in force at ${periodLabel(period)}, so a recomputation counts a different population than the return filed at the time.`
          : `The wording changed in ${recordDateLabel(version.from)}. ${version.reason} Recomputing with today's words counts a different population than the return filed at the time did.`,
      since: version === undefined ? CURRENT_PERIOD : (version.from as Period),
    })
  }

  /* --------------------------------------- a run the close was struck without */
  const month = periodRun(period)
  const late = month.late

  for (const productId of productsBehind(useCaseId, attributeIds, period)) {
    const product = productRunFor(productId, period)
    if (product.withinClose) continue

    differences.push({
      cause: 'missed-the-close',
      what: product.productName,
      asReported: `Not in the figure struck on working day ${BOOKS_CLOSE_DAY}. ${
        product.ranOnDay === null ? 'It never ran this month.' : `It ${product.status === 'failed' ? 'failed' : 'published'} on day ${product.ranOnDay}.`
      }`,
      asRecomputed: 'Present. A recomputation reads it whichever day it eventually landed on.',
      because: `${product.because}${
        late.length === 0
          ? ''
          : ` ${late.map((arrival) => `${arrival.entityName} delivered ${arrival.daysLate} working ${arrival.daysLate === 1 ? 'day' : 'days'} past the deadline`).join('; ')}, which is what pushed the close out.`
      }`,
      since: period,
    })
  }

  /* ------------------------------------- a deviation somebody repaired later */
  for (const run of deviationsIn(period)) {
    const rule = ruleById(run.ruleId)
    if (!scope.has(rule.attributeId)) continue

    const later = runsForRule(run.ruleId)
      .filter((candidate) => candidate.entityId === run.entityId && periodIndex(candidate.period) > periodIndex(period))
      .sort((left, right) => periodIndex(left.period) - periodIndex(right.period))[0]

    if (later === undefined || later.outcome !== 'passed') continue

    differences.push({
      cause: 'deviation-corrected',
      what: `${attributeById(rule.attributeId).name} at ${entityById(run.entityId).name}`,
      asReported: `${run.recordsDeviating.toLocaleString('en-GB')} of ${run.recordsChecked.toLocaleString('en-GB')} records failed this check. ${run.note}`,
      asRecomputed: `The same check passed at the same book in ${periodLabel(later.period)}, so whatever was wrong with those records was put right after the period was reported.`,
      because: `${rule.checks} — repaired at the source in ${periodLabel(later.period)}, which means a recomputation today reads different records than the return filed at the time did.`,
      since: later.period,
    })
  }

  const counted = (cause: DifferenceCause) => differences.filter((difference) => difference.cause === cause).length

  return {
    useCaseId,
    useCaseName,
    period,
    differences,
    identical: differences.length === 0,
    says:
      differences.length === 0
        ? `Recomputing ${useCaseName} for ${periodLabel(period)} reproduces exactly what was reported at the time. Nothing behind it has moved since: no definition it rests on has been reworded, every run behind it published before the books closed, and no check over its data was repaired afterwards. That is a plain answer and not an empty screen.`
        : `Recomputing ${useCaseName} for ${periodLabel(period)} would differ from what was reported at the time in ${differences.length} ${differences.length === 1 ? 'place' : 'places'}: ${counted('definition-changed')} ${counted('definition-changed') === 1 ? 'definition that has' : 'definitions that have'} since been reworded, ${counted('missed-the-close')} ${counted('missed-the-close') === 1 ? 'run the close was' : 'runs the close was'} struck without, and ${counted('deviation-corrected')} ${counted('deviation-corrected') === 1 ? 'check whose records were' : 'checks whose records were'} repaired afterwards.`,
    reproduces:
      'What is reproduced here is every reason the figure would come out differently, each one evidenced from the record. What is not reproduced is the figure itself: no snapshot of a close is held anywhere in this bank, so nothing — here or in any system it reads — can put the number as it stood beside the number as it would stand. Printing two figures would mean inventing the one on the left.',
  }
}

/**
 * What a control is called, composed rather than stored.
 *
 * A control in this estate has no name of its own: it is a framework standing
 * over an element, and those two are what a reader recognises it by. Composed
 * in one place so that the screen, the artefact and the coverage list cannot
 * each compose it differently.
 */
export function controlName(controlId: string): string {
  const control = controlById(controlId)
  return `${regimeLabel(control.regime)} over ${attributeById(control.attributeId).name}`
}
