import type { Attribute } from './types'
import { attributes, attributeById } from './attributes'
import { rulesForAttribute, rulesForAttributeAsAt, type DQRule, type RuleCategory } from './dqRules'
import { useCasesForAttribute } from './requirements'
import { useCases } from './useCases'
import { CURRENT_PERIOD, IN_FORCE_AT_OPEN, inForceAsAt, periods, recordIndex, type Period, type RecordDate } from './periods'

/**
 * A CONTROL IS NOT A CHECK. IT IS SOMEBODY'S ANSWER TO "PROVE IT".
 *
 * A rule says what is true of the data. A control says what has to run, what
 * counts as proof, and whose name is on it — which is why controls exist over
 * critical data elements and nowhere else, and why they are written one
 * regime at a time by people who never compare notes.
 *
 * **Which regime claims a datum is read from who asks for it.** Three control
 * frameworks cover this estate: the one over the supervisory and statistical
 * returns, the one over the accounts, and the one over the models. A critical
 * element requested by a consumer inside a framework falls under that
 * framework's control. Nothing is assigned here by hand.
 *
 * **Three of the ten consumers sit under no framework at all.** The internal
 * management reporting, the scenario work and the investor loan tape are
 * nobody's control, which is not an oversight in this model — it is the
 * ordinary state of a bank. The model can therefore express a critical element
 * that is checked, published, consumed and signed for by nobody. Whether this
 * estate holds one is a question for `whyNoControl` to answer by counting, not
 * for this comment to claim.
 *
 * **A control with nothing running under it does not exist.** Where the rule
 * catalogue guards nothing, nobody set a control up, because there would be
 * nothing to evidence it with. That is why the uncovered count in this file is
 * the rule catalogue's gap seen from the other end rather than a second list
 * that could quietly disagree with it.
 *
 * **And where two frameworks both claim a datum, two controls stand over it.**
 * Different signatories, overlapping evidence, neither aware of the other.
 * Nobody decided that either.
 */

export type ControlRegime = 'regulatory-reporting' | 'financial-reporting' | 'model-risk'

/**
 * How often the framework insists on a signed pack. It matters because
 * assembling one is manual: a framework that attests annually is evidenced
 * four times in this record, and one that attests quarterly is the only reason
 * any evidence exists between the year ends at all.
 */
export type Attestation = 'annual' | 'quarterly'

export const CONTROL_REGIMES: readonly ControlRegime[] = [
  'regulatory-reporting',
  'financial-reporting',
  'model-risk',
]

export interface Control {
  id: string
  /** The critical data element it stands over. */
  attributeId: string
  regime: ControlRegime
  /** The categories of check that have to run before this control is satisfied. */
  requires: RuleCategory[]
  /** What counts as proof, in one sentence. */
  proof: string
  /** The role that signs it off. A role and never a person: people move, accountability does not. */
  signedBy: string
  /**
   * When a signed pack is actually due. The prose in `cadence` is this same
   * fact for a reader; nothing reads the prose and nothing decides on it.
   */
  attestation: Attestation
  /** How often the checks run and the sign-off is due, in the framework's own words. */
  cadence: string
  /** From when the control has stood. */
  since: RecordDate
}

interface RegimeDefinition {
  regime: ControlRegime
  name: string
  /** The consumers whose demand puts a datum inside this framework. */
  useCaseIds: string[]
  requires: RuleCategory[]
  proof: string
  signedBy: string
  attestation: Attestation
  cadence: string
}

/**
 * The three frameworks, and what each of them insists on. The differences are
 * the point: a supervisory return is signed on whether the population is
 * complete and well formed, the accounts on whether the figures hang together
 * and move believably, and a model on whether its inputs are current and
 * consistent across the observation window. Same estate, three different
 * definitions of proof.
 */
const REGIMES: RegimeDefinition[] = [
  {
    regime: 'regulatory-reporting',
    name: 'the supervisory and statistical returns',
    useCaseIds: ['anacredit', 'finrep-f18', 'corep-credit'],
    requires: ['completeness', 'validity', 'consistency'],
    proof: 'The month’s checks, their outcomes, and a written explanation for every deviation, retained for the supervisory file.',
    signedBy: 'the head of regulatory reporting',
    attestation: 'quarterly',
    cadence: 'Monthly, with a quarterly attestation',
  },
  {
    regime: 'financial-reporting',
    name: 'the accounts',
    useCaseIds: ['ifrs9-ecl'],
    requires: ['completeness', 'consistency', 'plausibility'],
    proof: 'The checks behind the figure, the movement against the prior close, and the reconciliation to the ledger.',
    signedBy: 'the group financial controller',
    attestation: 'annual',
    cadence: 'Monthly, with an annual attestation',
  },
  {
    regime: 'model-risk',
    name: 'the model framework',
    useCaseIds: ['pd-model', 'lgd-ead-model', 'model-validation'],
    requires: ['consistency', 'plausibility', 'timeliness'],
    proof: 'The checks over the observation window, with the input data as it stood when the model last ran.',
    signedBy: 'the head of model risk',
    attestation: 'annual',
    cadence: 'Quarterly checks, with an annual attestation and a review at every model change',
  },
]

/**
 * The consumers no control framework covers — counted from the consumers and
 * the frameworks rather than listed a second time, so that adding a consumer
 * puts it here on its own until somebody decides who signs for it.
 */
export const CONSUMERS_UNDER_NO_FRAMEWORK: readonly string[] = (() => {
  const claimed = new Set(REGIMES.flatMap((regime) => regime.useCaseIds))
  return useCases.filter((useCase) => !claimed.has(useCase.id)).map((useCase) => useCase.id)
})()

/**
 * When the control started standing: not before the first check it requires
 * came into force, because a control is the regime over something that runs.
 * A control whose checks were all running before this record opened has been
 * standing since before it too — the edge of the record is not a start date.
 */
function since(rules: DQRule[]): RecordDate {
  const earliest = Math.min(...rules.map((rule) => recordIndex(rule.inForceFrom)))
  return earliest === 0 ? IN_FORCE_AT_OPEN : periods[earliest]!
}

function build(): Control[] {
  const result: Control[] = []

  for (const attribute of attributes) {
    if (!attribute.cde) continue

    const rules = rulesForAttribute(attribute.id)
    if (rules.length === 0) continue

    /**
     * Demand as at the last period, because a control framework claims a
     * datum on the strength of who asks for it and the register of who asks
     * only grows. The period-aware question — which controls stood in June
     * 2023 — is answered by `controlsAsAt` from the dates instead.
     */
    const asked = new Set(useCasesForAttribute(attribute.id, CURRENT_PERIOD))

    for (const regime of REGIMES) {
      if (!regime.useCaseIds.some((useCaseId) => asked.has(useCaseId))) continue

      const running = rules.filter((rule) => regime.requires.includes(rule.category))
      // Nothing this framework asks for actually runs on this datum, so
      // nobody stood a control up over it. It is the gap in the catalogue
      // arriving one layer higher, and it stays counted as a gap.
      if (running.length === 0) continue

      result.push({
        id: `${attribute.id}:${regime.regime}`,
        attributeId: attribute.id,
        regime: regime.regime,
        requires: regime.requires,
        proof: regime.proof,
        signedBy: regime.signedBy,
        attestation: regime.attestation,
        cadence: regime.cadence,
        since: since(running),
      })
    }
  }

  return result
}

export const controls: readonly Control[] = build()

const BY_ID: ReadonlyMap<string, Control> = new Map(controls.map((control) => [control.id, control]))

const BY_ATTRIBUTE: ReadonlyMap<string, Control[]> = (() => {
  const byAttribute = new Map<string, Control[]>()
  for (const control of controls) {
    const existing = byAttribute.get(control.attributeId)
    if (existing) existing.push(control)
    else byAttribute.set(control.attributeId, [control])
  }
  return byAttribute
})()

export function controlById(id: string): Control {
  const control = BY_ID.get(id)
  if (!control) throw new Error(`Unknown control: ${id}`)
  return control
}

/** The same lookup for an id arriving from a URL, which needs a null it can render around. */
export function findControl(id: string): Control | null {
  return BY_ID.get(id) ?? null
}

export function controlsForAttribute(attributeId: string): Control[] {
  return BY_ATTRIBUTE.get(attributeId) ?? []
}

export function controlsAsAt(period: Period): Control[] {
  return controls.filter((control) => inForceAsAt(control.since, period))
}

/** The rules that actually run under this control: its attribute's, in the categories it requires. */
export function rulesRequiredBy(control: Control): DQRule[] {
  return rulesForAttribute(control.attributeId).filter((rule) => control.requires.includes(rule.category))
}

/**
 * The checks a control asks for that nothing on its attribute provides. Not a
 * failure of the control and not a failure of the catalogue — it is the space
 * between the two, and it is invisible today because the two are held in
 * different places by different people.
 */
export function missingChecks(control: Control): RuleCategory[] {
  const present = new Set(rulesForAttribute(control.attributeId).map((rule) => rule.category))
  return control.requires.filter((category) => !present.has(category))
}

/**
 * THE COVERAGE FINDING, ONE LAYER UP.
 *
 * Critical data elements with no control over them at all. Counted from the
 * controls that exist, so it moves the moment a rule is written or a framework
 * takes an interest — and it holds every element the rule catalogue leaves
 * unguarded, because a control needs something to run.
 */
export function criticalElementsWithoutControl(): Attribute[] {
  return attributes.filter((attribute) => attribute.cde && controlsForAttribute(attribute.id).length === 0)
}

/**
 * WHY NOTHING STANDS OVER IT — AND THERE ARE THREE ANSWERS, NOT ONE.
 *
 * A single count of uncovered critical elements is a number a management team
 * can do nothing with, because the three causes behind it take three
 * completely different decisions. Nothing checks the datum at all: write a
 * rule. Every consumer that asks for it sits outside every framework: decide
 * whether the internal reporting is worth a control regime. Or a framework
 * does claim it and asks for checks that were never written for it: the
 * cheapest of the three, and the one nobody can see today because the rule
 * catalogue and the control framework are held apart.
 */
export type NoControlReason =
  | 'nothing-checks-it'
  | 'no-framework-claims-it'
  | 'the-checks-it-has-are-not-the-ones-asked-for'

export function frameworksClaimingAsAt(attributeId: string, period: Period): ControlRegime[] {
  const asked = new Set(useCasesForAttribute(attributeId, period))
  return REGIMES.filter((regime) => regime.useCaseIds.some((useCaseId) => asked.has(useCaseId))).map(
    (regime) => regime.regime,
  )
}

export function frameworksClaiming(attributeId: string): ControlRegime[] {
  return frameworksClaimingAsAt(attributeId, CURRENT_PERIOD)
}

/**
 * Null where a control does stand over it, as at the period.
 *
 * PERIOD-AWARE, AND IT HAD TO BECOME SO. Read at the last period and printed
 * on a screen drawn as at 2022, this put "no quality rule guards it at all"
 * in one column of a row whose next column named two frameworks standing over
 * it — one row contradicting itself, which is the failure this environment can
 * least afford. All three answers depend on the month: what was checked, who
 * had asked for it, and what stood over it.
 */
export function whyNoControlAsAt(attributeId: string, period: Period): NoControlReason | null {
  const standing = new Set(controlsAsAt(period).map((control) => control.id))
  if (controlsForAttribute(attributeId).some((control) => standing.has(control.id))) return null
  if (rulesForAttributeAsAt(attributeId, period).length === 0) return 'nothing-checks-it'
  if (frameworksClaimingAsAt(attributeId, period).length === 0) return 'no-framework-claims-it'
  return 'the-checks-it-has-are-not-the-ones-asked-for'
}

/** The same, as at the last period the record holds. */
export function whyNoControl(attributeId: string): NoControlReason | null {
  return whyNoControlAsAt(attributeId, CURRENT_PERIOD)
}

/** The elements two or more frameworks both stand over, each signed by somebody different. */
export function elementsWithStackedControls(): Attribute[] {
  return attributes.filter((attribute) => controlsForAttribute(attribute.id).length > 1)
}

/**
 * The critical elements that are checked and still carry no control. A
 * different problem from an element nothing checks at all, and a much cheaper
 * one to fix: the checks exist, they are simply not the ones anybody asked to
 * be shown.
 */
export function checkedButUncovered(): Attribute[] {
  return criticalElementsWithoutControl().filter((attribute) => rulesForAttribute(attribute.id).length > 0)
}

/** What a regime is called on screen. */
export function regimeLabel(regime: ControlRegime): string {
  return REGIMES.find((candidate) => candidate.regime === regime)!.name
}

/** Which attribute a control stands over, by name, for callers that hold only the control. */
export function attributeOf(control: Control): Attribute {
  return attributeById(control.attributeId)
}
