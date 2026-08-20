import { attributes, attributeById } from '../model/attributes'
import {
  controls,
  controlsAsAt,
  controlsForAttribute,
  missingChecks,
  regimeLabel,
  rulesRequiredBy,
  whyNoControlAsAt,
  type ControlRegime,
  type NoControlReason,
} from '../model/controls'
import { rulesForAttribute } from '../model/dqRules'
import { useCasesForAttribute } from '../model/requirements'
import { evidencePacks, packsAssembledIn } from '../model/evidence'
import { CURRENT_PERIOD, periods, type Period } from '../model/periods'

/**
 * WHAT NOTHING IS WATCHING, AND WHAT TWO PEOPLE ARE WATCHING AT ONCE.
 *
 * Both populations belong to the control model and are composed here rather
 * than recounted. A second count of the uncovered critical elements — one in
 * the model and one behind the screen — is precisely the failure this project
 * has already found five times, and the two would disagree the first time
 * anybody changed a rule.
 *
 * What this file adds is the part a count cannot carry: why each one is
 * uncovered, what it would take to fix, who is exposed while it is not, and
 * the order to take them in.
 *
 * **The order contains exactly one judgement, and it is stated rather than
 * scored.** An element nothing is watching comes before an element two
 * frameworks are both watching, because the first is a risk and the second is
 * a cost. Inside each of those two groups the order is the number of consumers
 * that asked for the datum — counted, not weighted. There is no severity score
 * here and there should not be: a severity is a decision, and the environment
 * inventing one would be taking it away from the person whose job it is.
 */

export type PriorityKind = 'no-control' | 'duplicated-control'

export interface UncoveredElement {
  attributeId: string
  name: string
  reason: NoControlReason
  /** The reason as a sentence, because the identifier is for the model and not for a reader. */
  says: string
  whatItWouldTake: string
  /** The consumers that asked for it and have nothing signing for it. */
  consumers: string[]
}

const REASON_SAYS: Record<NoControlReason, string> = {
  'nothing-checks-it':
    'No quality rule guards it at all, so there is nothing a control could require and nothing an evidence pack could contain.',
  'no-framework-claims-it':
    'It is checked, but every consumer that asks for it sits outside all three control frameworks — so nobody has ever had to sign for it.',
  'the-checks-it-has-are-not-the-ones-asked-for':
    'A framework does claim it, and the checks written for it are not the ones that framework asks to be shown.',
}

/**
 * WHY NOTHING STANDS OVER IT, IN WORDS.
 *
 * Exported because two other screens had the identifier itself and printed it:
 * *No control framework claims it — nothing-checks-it* went out on the quality
 * action, in front of a reader, as a model key with hyphens in it. The sentence
 * already existed here and the fix is to ask for it rather than to write a
 * second one — a label map copied into a second file is exactly how two screens
 * come to explain one fact two ways.
 */
export function saysWhyNoControl(reason: NoControlReason): string {
  return REASON_SAYS[reason]
}

const REASON_COSTS: Record<NoControlReason, string> = {
  'nothing-checks-it':
    'Write the checks first. A control over an element nothing checks would be a signature over an empty pack.',
  'no-framework-claims-it':
    'A decision rather than a build: somebody has to say whether the consumers asking for this warrant a control framework at all.',
  'the-checks-it-has-are-not-the-ones-asked-for':
    'The cheapest of the three. The checks exist and run; what is missing is one in the category the framework asks about.',
}

/**
 * The critical elements nothing stands over, as at the period.
 *
 * Period-aware because controls came into force as the checks behind them did:
 * read as at January 2022 the estate is thinner, and a coverage figure that
 * did not move with the period switch would be the one number in this block a
 * visitor could catch out.
 */
export function uncoveredAsAt(period: Period): UncoveredElement[] {
  const standing = new Set(controlsAsAt(period).map((control) => control.attributeId))

  return attributes
    .filter((attribute) => attribute.cde && !standing.has(attribute.id))
    .map((attribute) => {
      /**
       * The reason as at the period, not as the estate finally settled it. Read
       * at the last period and printed on a screen drawn as at 2022, it put "no
       * quality rule guards it at all" in one column of a row whose next column
       * named two frameworks standing over it.
       */
      const reason = whyNoControlAsAt(attribute.id, period) ?? 'nothing-checks-it'

      return {
        attributeId: attribute.id,
        name: attribute.name,
        reason,
        says: REASON_SAYS[reason],
        whatItWouldTake: REASON_COSTS[reason],
        consumers: useCasesForAttribute(attribute.id, period),
      }
    })
}

/** The same as at the last period the record holds — the estate's standing answer. */
export function uncoveredCriticalElements(): UncoveredElement[] {
  return uncoveredAsAt(CURRENT_PERIOD)
}

export interface DuplicatedControl {
  attributeId: string
  name: string
  regimes: ControlRegime[]
  /** What each framework calls itself, for a reader. */
  frameworks: string[]
  /** The roles signing, one per framework. Never the same person twice. */
  signatories: string[]
  /**
   * How many of the checks on this element more than one framework asks to be
   * shown — the evidence that gets assembled twice, by two people, from the
   * same runs.
   */
  checksAskedForTwice: number
}

/**
 * Period-aware for the same reason `uncoveredAsAt` is: controls came into force
 * as the checks behind them did, so an element two frameworks stand over today
 * was under one, or none, in 2022. A stacked count that did not move with the
 * period would be the one figure on this screen a visitor could catch out.
 */
export function duplicatedControlsAsAt(period: Period): DuplicatedControl[] {
  const standing = new Set(controlsAsAt(period).map((control) => control.id))
  const overAsAt = (attributeId: string) =>
    controlsForAttribute(attributeId).filter((control) => standing.has(control.id))

  return attributes
    .filter((attribute) => overAsAt(attribute.id).length > 1)
    .map((attribute) => {
      const over = overAsAt(attribute.id)
      const asked = new Map<string, number>()

      for (const control of over) {
        for (const rule of rulesRequiredBy(control)) {
          asked.set(rule.id, (asked.get(rule.id) ?? 0) + 1)
        }
      }

      return {
        attributeId: attribute.id,
        name: attribute.name,
        regimes: over.map((control) => control.regime),
        frameworks: over.map((control) => regimeLabel(control.regime)),
        signatories: over.map((control) => control.signedBy),
        checksAskedForTwice: [...asked.values()].filter((count) => count > 1).length,
      }
    })
}

export interface PriorityRow {
  attributeId: string
  name: string
  kind: PriorityKind
  /** What is wrong, in one sentence. */
  says: string
  whatItWouldTake: string
  /** The consumers that asked for the datum. The ranking inside a kind, and counted. */
  consumers: string[]
  exposure: number
}

/**
 * The order to take them in. Risk before cost, and inside each the number of
 * consumers exposed — which is a count from the requirement register rather
 * than a score invented here.
 */
export function controlPriorityAsAt(period: Period): PriorityRow[] {
  const uncovered: PriorityRow[] = uncoveredAsAt(period).map((row) => ({
    attributeId: row.attributeId,
    name: row.name,
    kind: 'no-control',
    says: row.says,
    whatItWouldTake: row.whatItWouldTake,
    consumers: row.consumers,
    exposure: row.consumers.length,
  }))

  const duplicated: PriorityRow[] = duplicatedControlsAsAt(period).map((row) => {
    const consumers = useCasesForAttribute(row.attributeId, period)

    return {
      attributeId: row.attributeId,
      name: row.name,
      kind: 'duplicated-control',
      says: `${row.frameworks.length} frameworks stand over it — ${row.frameworks.join(' and ')} — and ${row.checksAskedForTwice} of its checks are evidenced twice, by two signatories, from the same runs.`,
      whatItWouldTake:
        'Nothing has to be built. Two frameworks have to agree which of them the evidence is assembled for, which is a conversation rather than a change.',
      consumers,
      exposure: consumers.length,
    }
  })

  const rank: Record<PriorityKind, number> = { 'no-control': 0, 'duplicated-control': 1 }

  return [...uncovered, ...duplicated].sort((left, right) => {
    if (rank[left.kind] !== rank[right.kind]) return rank[left.kind] - rank[right.kind]
    if (left.exposure !== right.exposure) return right.exposure - left.exposure
    return left.name.localeCompare(right.name)
  })
}

export interface CoverageOfControlsSummary {
  criticalElements: number
  /** Critical elements nothing stands over. */
  uncovered: number
  /** Critical elements exactly one framework stands over, which is the intended shape. */
  singlyCovered: number
  /** Critical elements two or more frameworks stand over. */
  stacked: number
  controls: number
  /** Controls asking for a check that was never written for their element. */
  controlsShortOfACheck: number
  /** Every pack anybody has ever assembled, across the whole record. */
  packs: number
  /**
   * The months in which not one pack was assembled under any control at all.
   * The other half of the coverage finding, and the one a reader feels: an
   * estate can be fully controlled on paper and still have nothing behind
   * forty-odd of its fifty-four closes.
   */
  monthsWithNoEvidence: number
}

/**
 * The months nobody assembled anything for. Counted from the packs rather than
 * from the controls, so it is the same population the evidence model holds and
 * cannot come apart from it.
 */
export function monthsWithNoEvidence(): Period[] {
  return periods.filter((period) => packsAssembledIn(period).length === 0)
}

/**
 * The whole picture in one object, and the three populations partition the
 * critical elements exactly — so a screen can print all three without any of
 * them having to be trusted.
 */
export function coverageOfControlsAsAt(period: Period): CoverageOfControlsSummary {
  const critical = attributes.filter((attribute) => attribute.cde)
  const standing = controlsAsAt(period)
  const standingIds = new Set(standing.map((control) => control.id))
  const over = (attributeId: string) =>
    controlsForAttribute(attributeId).filter((control) => standingIds.has(control.id)).length

  return {
    criticalElements: critical.length,
    // The same population `uncoveredAsAt` lists, counted by asking it rather
    // than by writing the predicate out a second time.
    uncovered: uncoveredAsAt(period).length,
    singlyCovered: critical.filter((attribute) => over(attribute.id) === 1).length,
    stacked: critical.filter((attribute) => over(attribute.id) > 1).length,
    controls: standing.length,
    controlsShortOfACheck: standing.filter((control) => missingChecks(control).length > 0).length,
    /*
      The two evidence figures are statements about the whole record rather than
      about a month — "36 of the 54 closes have nothing behind them" is the same
      sentence whichever close you are standing on — so they do not move, and
      the screen says "in this record" where it prints them.
    */
    packs: evidencePacks.length,
    monthsWithNoEvidence: monthsWithNoEvidence().length,
  }
}

/** The estate's standing answer, which is the same read as at the last period. */
export function coverageOfControlsSummary(): CoverageOfControlsSummary {
  return coverageOfControlsAsAt(CURRENT_PERIOD)
}

/** The same, as at the last period the record holds. */
export function controlPriority(): PriorityRow[] {
  return controlPriorityAsAt(CURRENT_PERIOD)
}

/** The elements two frameworks stand over today. */
export function duplicatedControls(): DuplicatedControl[] {
  return duplicatedControlsAsAt(CURRENT_PERIOD)
}

/** What a critical element is called, for callers holding only an id. */
export function criticalElementName(attributeId: string): string {
  return attributeById(attributeId).name
}

/** Whether anything at all checks this element — the question behind most of the above. */
export function isChecked(attributeId: string): boolean {
  return rulesForAttribute(attributeId).length > 0
}
