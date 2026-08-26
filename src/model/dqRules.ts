import type { Attribute } from './types'
import { attributes, attributeById } from './attributes'
import { requirements } from './requirements'
import { isSourced } from './sources'
import { termById } from './terms'
import { IN_FORCE_AT_OPEN, inForceAsAt, periodIndex, periods, recordIndex, type Period, type RecordDate } from './periods'
import { createRng, int, pick, type Rng } from './rng'

/**
 * THE RULE CATALOGUE — WHAT IS CHECKED, AND WHAT IS NOT.
 *
 * A rule guards one attribute, checks one stated thing, has been in force
 * since a date, and belongs to one of five categories. That is the whole
 * object. What makes it interesting is not any rule but the shape of the
 * catalogue as a whole, and that shape is the block's finding.
 *
 * **Rules are written where consumers press, not where criticality says they
 * should be.** Three conditions have to hold before anybody writes a check.
 * Somebody has to have asked for the datum — nobody writes a check for a field
 * no consumer has ever requested. Something has to arrive — a check needs data
 * to read. And the lexicon has to have agreed what the datum means, because a
 * check on a definition nobody has approved is a check on an opinion.
 *
 * Criticality is on none of those three lists. Nothing in the estate connects
 * the critical-data-element flag to the rule catalogue, which is precisely why
 * critical elements end up unguarded — and why that count is derived here
 * rather than written down. Take the gate away, register a source, approve the
 * term, and the gap closes on its own.
 *
 * **The spine is hand-placed.** The attributes the rest of the environment
 * tells stories about carry rules written one at a time, because what a check
 * on the collateral value actually says is a statement about this trade and
 * not something a generator should be composing. Two of the seventeen carry no
 * rule at all, and both absences are load-bearing: the lexicon has not
 * approved the term behind the IFRS 9 lifetime PD, so there is nothing settled
 * to check against; and nobody ever wrote one for the SME indicator, which
 * eight consumers ask for, which arrives every month, and whose term was
 * agreed before this record opened. The first gap has an excuse. The second is
 * the finding.
 *
 * **The tail is generated from demand.** One rule per guarded attribute, a
 * second where more than five consumers depend on it, and the categories drawn
 * from what the attribute is — a derived attribute gets checked for
 * consistency and plausibility, a delivered one for completeness and validity.
 */

/**
 * WHAT A CLEAN MONTH IS NOT, IN THE WORDS THAT HAVE TO GO BESIDE IT.
 *
 * §9 of the design forbids the one sentence a monitoring screen most wants to
 * print. *Every check passed* is a fact about the checks and reads on screen as
 * a fact about the figures, and those are not the same claim: of the published
 * validation rules, some have been deactivated because they were wrong, some
 * cannot be expressed as a machine check at all, and in a handful of open
 * defects the instruction from the supervisor is to file a figure known to be
 * wrong with an explanation beside it. A close where nothing fell is a close
 * where nothing that is still switched on and can be automated found anything.
 *
 * **So the caveat travels with the claim rather than sitting a click away.**
 * The full version of it — all three grounds — is on the monitoring agent, in
 * *what it cannot do*, where `capabilities.ts` puts every one of §9's rules and
 * where a reader who wants the argument goes. What is here is the short form,
 * for the reader who is not going to open a panel: two grounds, in the same
 * breath as the all-clear, because a reassurance and its qualification on two
 * different surfaces is a reassurance.
 *
 * It is a constant rather than two sentences because there are two places that
 * can say everything passed — the close where the agent found nothing, and the
 * empty block that follows from it — and two hand-written caveats are one
 * caveat and one that quietly stopped matching it.
 */
export const PASSING_IS_NOT_PROOF =
  'Passing is not proof the figures are right: some published checks have been deactivated as wrong, and some cannot be made into a machine check at all.'

export type RuleCategory = 'completeness' | 'validity' | 'consistency' | 'timeliness' | 'plausibility'

export const RULE_CATEGORIES: readonly RuleCategory[] = [
  'completeness',
  'validity',
  'consistency',
  'timeliness',
  'plausibility',
]

export interface DQRule {
  id: string
  /** The attribute it guards. Never an orphan: nothing checks what nothing defines. */
  attributeId: string
  /** What it checks, in the form it is actually checked. One sentence. */
  checks: string
  category: RuleCategory
  /**
   * From when it has been in force — a record date, because a check on the
   * gross carrying amount was running long before this record opened and
   * dating it to January 2022 would be the model inventing a birthday.
   */
  inForceFrom: RecordDate
  /**
   * The share of records that has to carry a value before a completeness
   * check reports. Null for every other category, which is not a threshold
   * question at all.
   */
  threshold: number | null
}

interface SpineRule {
  attributeId: string
  checks: string
  category: RuleCategory
  threshold?: number
  /**
   * Only where the rule was written for a reason the estate can date — the
   * March 2023 tightening, the January 2025 recalibration. Everything else
   * takes the date its attribute's demand and its term's approval give it.
   */
  from?: RecordDate
}

/**
 * The rules on the attributes the environment already tells stories about.
 * The three that carry a date carry it because something happened: the
 * unlikely-to-pay trigger list was tightened in March 2023, and the IFRS 9
 * model was recalibrated in January 2025. Both are scars the rest of the
 * estate already holds, and a rule written in response to one is the ordinary
 * way a catalogue grows.
 */
const SPINE: SpineRule[] = [
  {
    attributeId: 'days-past-due',
    checks: 'Every exposure outstanding at the close carries a days-past-due count.',
    category: 'completeness',
    threshold: 0.86,
  },
  {
    attributeId: 'days-past-due',
    checks: 'The count is a whole number of days, never negative, and never longer than the exposure has existed.',
    category: 'validity',
  },
  {
    attributeId: 'days-past-due',
    checks: 'An exposure more than ninety days past due carries the default status the trigger list requires.',
    category: 'consistency',
    from: '2023-03',
  },
  {
    attributeId: 'days-past-due',
    checks: 'The arrears position is the one as at the reporting close rather than the last nightly refresh of a copy.',
    category: 'timeliness',
  },
  {
    attributeId: 'default-status',
    checks: 'The status is one of the values the agreed trigger list allows.',
    category: 'validity',
  },
  {
    /**
     * THE ORDERING RULE. An exposure cannot enter default before it first
     * went past due, and where a migrated book arrives with dates assembled
     * from two different systems it does exactly that. The entity this bites
     * is not named here: it falls out of which entity is delivering less than
     * it agreed to, one file down.
     */
    attributeId: 'default-status',
    checks: 'The date an exposure entered default is not earlier than the date it first went past due.',
    category: 'consistency',
  },
  {
    attributeId: 'default-status',
    checks: 'An exposure in default at the close was either in default at the previous close or has a trigger dated in between.',
    category: 'consistency',
  },
  {
    attributeId: 'default-status',
    checks: 'The share of exposures entering default in the month sits inside the band the last two years set.',
    category: 'plausibility',
  },
  {
    attributeId: 'unlikely-to-pay',
    checks: 'Every unlikely-to-pay flag names the trigger from the agreed list that raised it.',
    category: 'validity',
    from: '2023-03',
  },
  {
    attributeId: 'unlikely-to-pay',
    checks: 'An exposure carrying the flag carries the default status that follows from it.',
    category: 'consistency',
  },
  {
    attributeId: 'unlikely-to-pay',
    checks: 'Every exposure assessed in the month carries an assessment outcome, flagged or not.',
    category: 'completeness',
    threshold: 0.78,
  },
  {
    attributeId: 'forbearance-status',
    checks: 'Every exposure in the workout population carries a forbearance status.',
    category: 'completeness',
    threshold: 0.80,
  },
  {
    attributeId: 'forbearance-status',
    checks: 'The concession recorded is one of the types the policy allows, and carries the date it was granted.',
    category: 'validity',
  },
  {
    attributeId: 'forbearance-status',
    checks: 'An exposure marked forborne is inside the probation window the policy sets, or has been exited from it.',
    category: 'consistency',
  },
  {
    attributeId: 'gross-carrying-amount',
    checks: 'Every exposure at the close carries a gross carrying amount.',
    category: 'completeness',
    threshold: 0.88,
  },
  {
    attributeId: 'gross-carrying-amount',
    checks: 'The amount is stated in the reporting currency and is never negative.',
    category: 'validity',
  },
  {
    attributeId: 'gross-carrying-amount',
    checks: 'The amounts delivered sum to the ledger control total for the entity at the close.',
    category: 'consistency',
  },
  {
    attributeId: 'gross-carrying-amount',
    checks: 'The book does not move by more than a fifth between two closes without an explanation attached.',
    category: 'plausibility',
  },
  {
    attributeId: 'collateral-value',
    checks: 'Every secured exposure carries a collateral value as at the reporting date.',
    category: 'completeness',
    threshold: 0.79,
  },
  {
    attributeId: 'collateral-value',
    checks: 'The appraisal date is not later than the reporting date and not older than the revaluation cycle allows.',
    category: 'validity',
  },
  {
    /**
     * THE REVALUATION RULE. What it checks is ordinary; when it reports is
     * not. The year-end revaluation moves appraised values across the whole
     * book at once, which is the same event that holds one entity's feed at
     * every fourth quarter — and this check sees it from the other side.
     */
    attributeId: 'collateral-value',
    checks: 'The appraised value does not move by more than a quarter between two closes.',
    category: 'plausibility',
  },
  {
    attributeId: 'collateral-value',
    checks: 'The value allocated across the exposures a security covers does not exceed the appraised value of the security.',
    category: 'consistency',
  },
  {
    attributeId: 'exposure-at-default',
    checks: 'Every exposure in the capital population carries an exposure at default.',
    category: 'completeness',
    threshold: 0.76,
  },
  {
    attributeId: 'exposure-at-default',
    checks: 'The exposure at default is not lower than the drawn balance at the close.',
    category: 'plausibility',
  },
  {
    attributeId: 'exposure-at-default',
    checks: 'The conversion factor applied is the one in force for the facility type at the close.',
    category: 'consistency',
  },
  {
    attributeId: 'pd-regulatory',
    checks: 'The probability is between zero and one, and never zero for an obligor that is not in default.',
    category: 'validity',
  },
  {
    attributeId: 'pd-regulatory',
    checks: 'The probability is the one the grade maps to under the model version in force at the close.',
    category: 'consistency',
  },
  {
    attributeId: 'pd-regulatory',
    checks: 'No more obligors migrate by two grades or more in a month than the last two years would suggest.',
    category: 'plausibility',
  },
  {
    attributeId: 'lgd-downturn',
    checks: 'The loss given default is between zero and one.',
    category: 'validity',
  },
  {
    attributeId: 'lgd-downturn',
    checks: 'The downturn estimate is not lower than the through-the-cycle estimate for the same segment.',
    category: 'plausibility',
  },
  {
    attributeId: 'lgd-downturn',
    checks: 'Every exposure in the capital population carries a downturn loss given default.',
    category: 'completeness',
    threshold: 0.76,
  },
  {
    attributeId: 'ifrs9-stage',
    checks: 'The stage is one, two or three, and nothing else.',
    category: 'validity',
  },
  {
    attributeId: 'ifrs9-stage',
    checks: 'An exposure in stage three carries the default status, and one in default is not in stage one.',
    category: 'consistency',
    from: '2025-01',
  },
  {
    attributeId: 'ifrs9-stage',
    checks: 'The volume transferring between stages in the month sits inside the band the last two years set.',
    category: 'plausibility',
  },
  {
    attributeId: 'obligor-rating-grade',
    checks: 'Every obligor in the rated population carries a grade at the close.',
    category: 'completeness',
    threshold: 0.84,
  },
  {
    attributeId: 'obligor-rating-grade',
    checks: 'The grade is on the approved scale for the model the obligor is rated under.',
    category: 'validity',
  },
  {
    attributeId: 'obligor-rating-grade',
    checks: 'The grade is the one in force at the close rather than the one a nightly copy last held.',
    category: 'timeliness',
  },
  {
    attributeId: 'counterparty-sector',
    checks: 'Every counterparty carries an economic activity classification.',
    category: 'completeness',
    threshold: 0.83,
  },
  {
    attributeId: 'counterparty-sector',
    checks: 'The classification is a code on the published statistical list, at the level the return asks for.',
    category: 'validity',
  },
  {
    attributeId: 'non-performing-exposure',
    checks: 'The non-performing flag agrees with the default status and the forbearance status at the same close.',
    category: 'consistency',
  },
  {
    attributeId: 'non-performing-exposure',
    checks: 'Every exposure the supervisory return covers carries a performing or non-performing classification.',
    category: 'completeness',
    threshold: 0.77,
  },
  {
    attributeId: 'group-structure',
    checks: 'Every counterparty above the reporting threshold is attached to a group or explicitly stated to stand alone.',
    category: 'completeness',
    threshold: 0.80,
  },
  {
    attributeId: 'group-structure',
    checks: 'No chain of control links closes back on itself.',
    category: 'consistency',
  },
  {
    attributeId: 'country-of-risk',
    checks: 'The country is a code on the published international standard list.',
    category: 'validity',
  },
  {
    attributeId: 'country-of-risk',
    checks: 'Every counterparty carries a country whose conditions primarily drive repayment.',
    category: 'completeness',
    threshold: 0.83,
  },
  {
    /**
     * THE RULE THAT HAS NEVER RUN.
     *
     * Three consumers ask for the subordination level as it stands at the
     * close, the lexicon agreed what it means, and a check was written for
     * it — and no register was ever registered to deliver it. So the rule sits
     * in the catalogue, in force, guarding an attribute nothing feeds. It is
     * the only one, and it is written by hand because the gate below refuses
     * to generate rules on attributes with no source: this one exists because
     * somebody wrote it before anybody checked whether the data arrived, which
     * is exactly how a catalogue ends up with a check nothing has ever run.
     */
    attributeId: 'subordination-level-adjusted',
    checks: 'Every exposure carries the subordination level that applies to it at the close.',
    category: 'completeness',
    threshold: 0.80,
  },
]

/** The attributes the spine speaks for. The generator never touches these. */
const SPINE_ATTRIBUTE_IDS = new Set([
  'days-past-due',
  'default-status',
  'unlikely-to-pay',
  'forbearance-status',
  'gross-carrying-amount',
  'collateral-value',
  'exposure-at-default',
  'pd-regulatory',
  'pd-ifrs9-lifetime',
  'lgd-downturn',
  'ifrs9-stage',
  'obligor-rating-grade',
  'sme-indicator',
  'counterparty-sector',
  'non-performing-exposure',
  'group-structure',
  'country-of-risk',
  'subordination-level-adjusted',
])

/** More consumers than this depend on it, and somebody wrote a second check. */
const SECOND_RULE_DEMAND = 5

/**
 * THE BAR IS SET WHERE THE FEED IS, NOT WHERE THE POLICY IS.
 *
 * Every completeness bar in this catalogue, hand-placed or drawn, sits in the
 * seventies and eighties — below what a data policy would ask for and roughly
 * at what the feeds actually deliver. That is not a modelling convenience; it
 * is what happens when checks are written by the people who have to answer for
 * them. A bar set at the policy would report every month as a failure, so the
 * bar gets set at what arrives, and the catalogue then reports a comfortable
 * pass rate over an estate whose coverage nobody would defend out loud.
 *
 * It has a consequence worth clicking through to: a check passing is a
 * statement about the bar, not about the datum. The coverage figure the
 * sourcing block shows for the same attribute is the one to read beside it.
 */
const COMPLETENESS_BAR = { floor: 0.68, ceiling: 0.82 }

/** How often each requirement register names the attribute — demand, counted once. */
const DEMAND: ReadonlyMap<string, number> = (() => {
  const demand = new Map<string, number>()
  for (const requirement of requirements) {
    demand.set(requirement.attributeId, (demand.get(requirement.attributeId) ?? 0) + 1)
  }
  return demand
})()

/** The period the first consumer asked for it, or null where nobody has. */
function firstAskedFor(attributeId: string): Period | null {
  let earliest: Period | null = null

  for (const requirement of requirements) {
    if (requirement.attributeId !== attributeId) continue
    if (earliest === null || periodIndex(requirement.raisedAt) < periodIndex(earliest)) earliest = requirement.raisedAt
  }

  return earliest
}

/**
 * When a rule on this attribute could first have been written: not before the
 * lexicon approved the term, and not before somebody asked for the datum.
 *
 * A date that lands on the first period of the record answers with the marker
 * instead. Nothing here knows that a check on the gross carrying amount was
 * invented in January 2022, and it was not — the record simply starts there.
 */
function earliestPossible(attributeId: string): RecordDate {
  const attribute = attributeById(attributeId)
  const approved = termById(attribute.termId).approvedAt
  const asked = firstAskedFor(attributeId)

  const index = Math.max(approved === null ? 0 : recordIndex(approved), asked === null ? 0 : periodIndex(asked))
  return index === 0 ? IN_FORCE_AT_OPEN : periods[index]!
}

/**
 * Whether anybody would have written a check for this attribute at all.
 *
 * The three conditions are the whole coverage finding, and criticality is not
 * one of them.
 */
function guardable(attribute: Attribute): boolean {
  if (attribute.orphan) return false
  if ((DEMAND.get(attribute.id) ?? 0) === 0) return false
  if (!isSourced(attribute.id)) return false
  return termById(attribute.termId).approvedAt !== null
}

/**
 * What a generated check says, by category. Composed from the attribute's own
 * name so the sentence reads as a check rather than as a label, and kept
 * deliberately plain: a rule nobody can read is a rule nobody can challenge.
 */
function sentence(category: RuleCategory, attribute: Attribute, threshold: number | null): string {
  const name = attribute.name.toLowerCase()

  switch (category) {
    case 'completeness':
      return `At least ${Math.round((threshold ?? 0) * 100)} per cent of the records in scope carry a value for ${name}.`
    case 'validity':
      return `The value delivered for ${name} is one the agreed domain allows, in the form the standard feed defines.`
    case 'consistency':
      return `The value delivered for ${name} agrees with the fields it is derived from at the same close.`
    case 'timeliness':
      return `The value delivered for ${name} is the one in force at the reporting close rather than at the last refresh.`
    case 'plausibility':
      return `The value delivered for ${name} does not move between two closes by more than the last two years would suggest.`
  }
}

/**
 * Which check somebody would have written. A derived attribute is checked for
 * whether it hangs together and whether it moves believably; a delivered one
 * for whether it arrived and whether it is well formed.
 *
 * The two questions a catalogue is always thinnest on — is this value current,
 * and did it move believably — appear once each and so come out smallest,
 * which is what a real catalogue looks like. Nearly everybody writes a check
 * that a field is populated. Far fewer write one that it is the value in force
 * at the close rather than the one a nightly copy last held.
 */
function categoryFor(rng: Rng, attribute: Attribute, second: boolean): RuleCategory {
  const derived: RuleCategory[] = ['consistency', 'plausibility', 'consistency', 'validity', 'timeliness']
  const delivered: RuleCategory[] = ['completeness', 'validity', 'completeness', 'consistency', 'timeliness']
  const pool = attribute.derived ? derived : delivered

  return second ? pick(rng, pool.slice().reverse()) : pick(rng, pool)
}

function build(): DQRule[] {
  const categoryRng = createRng('dq-rule-category')
  const barRng = createRng('dq-rule-bar')

  const result: DQRule[] = []
  const sequence = new Map<string, number>()

  const idFor = (attributeId: string): string => {
    const next = (sequence.get(attributeId) ?? 0) + 1
    sequence.set(attributeId, next)
    return `${attributeId}:r${next}`
  }

  for (const rule of SPINE) {
    result.push({
      id: idFor(rule.attributeId),
      attributeId: rule.attributeId,
      checks: rule.checks,
      category: rule.category,
      inForceFrom: rule.from ?? earliestPossible(rule.attributeId),
      threshold: rule.threshold ?? null,
    })
  }

  for (const attribute of attributes) {
    if (SPINE_ATTRIBUTE_IDS.has(attribute.id)) continue
    if (!guardable(attribute)) continue

    const count = (DEMAND.get(attribute.id) ?? 0) > SECOND_RULE_DEMAND ? 2 : 1

    for (let index = 0; index < count; index += 1) {
      const category = categoryFor(categoryRng, attribute, index === 1)
      const threshold =
        category === 'completeness'
          ? COMPLETENESS_BAR.floor +
            (int(barRng, 15) / 14) * (COMPLETENESS_BAR.ceiling - COMPLETENESS_BAR.floor)
          : null

      result.push({
        id: idFor(attribute.id),
        attributeId: attribute.id,
        checks: sentence(category, attribute, threshold),
        category,
        inForceFrom: earliestPossible(attribute.id),
        threshold: threshold === null ? null : Math.round(threshold * 1000) / 1000,
      })
    }
  }

  return result
}

export const dqRules: readonly DQRule[] = build()

const BY_ID: ReadonlyMap<string, DQRule> = new Map(dqRules.map((rule) => [rule.id, rule]))

const BY_ATTRIBUTE: ReadonlyMap<string, DQRule[]> = (() => {
  const byAttribute = new Map<string, DQRule[]>()
  for (const rule of dqRules) {
    const existing = byAttribute.get(rule.attributeId)
    if (existing) existing.push(rule)
    else byAttribute.set(rule.attributeId, [rule])
  }
  return byAttribute
})()

export function ruleById(id: string): DQRule {
  const rule = BY_ID.get(id)
  if (!rule) throw new Error(`Unknown quality rule: ${id}`)
  return rule
}

/** The same lookup for callers handed an id from a URL, which needs a null it can render around. */
export function findRule(id: string): DQRule | null {
  return BY_ID.get(id) ?? null
}

export function rulesForAttribute(attributeId: string): DQRule[] {
  return BY_ATTRIBUTE.get(attributeId) ?? []
}

/** The rules in force as at the period. Fewer early, which is what a growing catalogue looks like. */
export function rulesAsAt(period: Period): DQRule[] {
  return dqRules.filter((rule) => inForceAsAt(rule.inForceFrom, period))
}

export function rulesForAttributeAsAt(attributeId: string, period: Period): DQRule[] {
  return rulesForAttribute(attributeId).filter((rule) => inForceAsAt(rule.inForceFrom, period))
}

/**
 * Whether anything at all checks this attribute as at the period.
 *
 * One predicate, several readers: the catalogue screen counts how many of the
 * estate's attributes carry a check, and the fourth section of four drawers
 * counts how many of *its* attributes do. Two spellings of one question would
 * agree until somebody wrote a rule dated mid-record, at which point one screen
 * would count it and the other would not.
 */
export function isGuardedAsAt(attributeId: string, period: Period): boolean {
  return rulesForAttributeAsAt(attributeId, period).length > 0
}

/** The attributes something checks as at the period. */
export function attributesGuardedAsAt(period: Period): Attribute[] {
  return attributes.filter((attribute) => isGuardedAsAt(attribute.id, period))
}

export function ruleCountByCategory(): Record<RuleCategory, number> {
  const counts: Record<RuleCategory, number> = {
    completeness: 0,
    validity: 0,
    consistency: 0,
    timeliness: 0,
    plausibility: 0,
  }

  for (const rule of dqRules) counts[rule.category] += 1
  return counts
}

/**
 * The attributes nothing checks. Counted from the catalogue rather than marked
 * anywhere, so writing one rule moves it.
 */
export function attributesWithoutRule(): Attribute[] {
  return attributes.filter((attribute) => rulesForAttribute(attribute.id).length === 0)
}

/**
 * THE FINDING THIS BLOCK TURNS ON.
 *
 * Critical data elements with nothing checking them. Not a number anybody
 * wrote down: it is what is left when rules follow demand, delivery and the
 * lexicon, and criticality follows none of the three.
 */
export function criticalElementsWithoutRule(): Attribute[] {
  return attributesWithoutRule().filter((attribute) => attribute.cde)
}

/**
 * Rules guarding an attribute no register delivers. In force, agreed, and with
 * nothing to read — which is why the runs one file down report not-run for
 * every one of the fifty-four months rather than reporting a pass.
 */
export function guardsNothingThatArrives(): DQRule[] {
  return dqRules.filter((rule) => !isSourced(rule.attributeId))
}
