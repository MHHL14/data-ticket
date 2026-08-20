import { attributes, attributeById } from '../model/attributes'
import {
  controls,
  controlsAsAt,
  controlsForAttribute,
  missingChecks,
  regimeLabel,
  rulesRequiredBy,
  whyNoControl,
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
       * The reason is the model's, and at earlier periods it is the reason as
       * the estate finally settled it — an element whose control stood up in
       * 2024 was uncovered in 2022 because nothing had been written yet, which
       * is the same story one chapter earlier.
       */
      const reason = whyNoControl(attribute.id) ?? 'nothing-checks-it'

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

export function duplicatedControls(): DuplicatedControl[] {
  return attributes
    .filter((attribute) => controlsForAttribute(attribute.id).length > 1)
    .map((attribute) => {
      const over = controlsForAttribute(attribute.id)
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
export function controlPriority(): PriorityRow[] {
  const uncovered: PriorityRow[] = uncoveredCriticalElements().map((row) => ({
    attributeId: row.attributeId,
    name: row.name,
    kind: 'no-control',
    says: row.says,
    whatItWouldTake: row.whatItWouldTake,
    consumers: row.consumers,
    exposure: row.consumers.length,
  }))

  const duplicated: PriorityRow[] = duplicatedControls().map((row) => {
    const consumers = useCasesForAttribute(row.attributeId, CURRENT_PERIOD)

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
export function coverageOfControlsSummary(): CoverageOfControlsSummary {
  const critical = attributes.filter((attribute) => attribute.cde)

  return {
    criticalElements: critical.length,
    uncovered: critical.filter((attribute) => controlsForAttribute(attribute.id).length === 0).length,
    singlyCovered: critical.filter((attribute) => controlsForAttribute(attribute.id).length === 1).length,
    stacked: critical.filter((attribute) => controlsForAttribute(attribute.id).length > 1).length,
    controls: controls.length,
    controlsShortOfACheck: controls.filter((control) => missingChecks(control).length > 0).length,
    packs: evidencePacks.length,
    monthsWithNoEvidence: monthsWithNoEvidence().length,
  }
}

/** What a critical element is called, for callers holding only an id. */
export function criticalElementName(attributeId: string): string {
  return attributeById(attributeId).name
}

/** Whether anything at all checks this element — the question behind most of the above. */
export function isChecked(attributeId: string): boolean {
  return rulesForAttribute(attributeId).length > 0
}
