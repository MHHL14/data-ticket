import type { FieldOption } from '../model/actions'
import type { Attribute } from '../model/types'
import { attributeById, attributes } from '../model/attributes'
import { controls, regimeLabel } from '../model/controls'
import { entities } from '../model/entities'
import { PORTFOLIOS } from '../model/demand'
import { library } from '../model/policyLibrary'
import { termById, terms } from '../model/terms'
import { transformations } from '../model/transformations'
import { periods } from '../model/periods'

/**
 * WHAT AN ACTION OFFERS A PERSON TO CHOOSE FROM.
 *
 * Every one of these reads a catalogue the environment already holds rather
 * than listing anything of its own. A declaration that wrote out its own list
 * of entities would have two lists of entities by the end of the quarter, and
 * the second one would be the one somebody demonstrated from.
 */

/** Every article in the library, grouped by the document it sits in. */
export function articleOptions(): FieldOption[] {
  return library.flatMap((document) =>
    document.articles.map((article) => ({
      value: article.id,
      label: `${article.ref} — ${article.title}`,
      group: `${document.kind === 'policy' ? 'Internal policy' : 'Regulation'} · ${document.name}`,
    })),
  )
}

export function entityOptions(): FieldOption[] {
  return entities.map((entity) => ({ value: entity.id, label: entity.name }))
}

export function portfolioOptions(): FieldOption[] {
  return PORTFOLIOS.map((portfolio) => ({ value: portfolio.id, label: portfolio.label }))
}

/**
 * The data the estate holds, offered as one list.
 *
 * The orphans are in it, deliberately. A datum in the store that no term names
 * is the sixth of the seven degrees and the most dangerous of them, and leaving
 * it out of the picker would make the one case nobody can see today the one
 * case this environment cannot be asked about either.
 */
export function attributeOptions(): FieldOption[] {
  return [...attributes]
    .sort((left, right) => left.name.localeCompare(right.name))
    .map((attribute) => ({
      value: attribute.id,
      label: attribute.name,
      group: attribute.orphan ? 'In the store, named by no term' : 'Named by a lexicon term',
    }))
}

/**
 * The lexicon, offered as one list. Grouped by whether the bank is bound by the
 * wording yet, because *which definition held* and *nobody has agreed one* are
 * different questions and the picker should not flatten them.
 */
export function termOptions(): FieldOption[] {
  return [...terms]
    .sort((left, right) => left.name.localeCompare(right.name))
    .map((term) => ({
      value: term.id,
      label: term.name,
      group: term.approvedAt === null ? 'Requested, never approved' : 'Approved at some point in the record',
    }))
}

/**
 * Every step that builds something, grouped by whether anybody wrote down what
 * it does. The undocumented ones are in the list and marked, because they are
 * the whole reason the question is worth asking.
 */
export function transformationOptions(): FieldOption[] {
  return transformations.map((step) => ({
    value: step.id,
    label: step.name,
    group: step.documented ? 'Somebody wrote down what it does' : 'Runs every month, described nowhere',
  }))
}

/** The controls, named the way the environment names them everywhere else. */
export function controlOptions(): FieldOption[] {
  return controls.map((control) => ({
    value: control.id,
    label: `${regimeLabel(control.regime)} over ${attributeById(control.attributeId).name}`,
    group: regimeLabel(control.regime),
  }))
}

/** The reports whose definitions are worth following, because others already follow them. */
export const INHERITABLE: readonly { id: string; label: string }[] = [
  { id: 'corep-credit', label: 'COREP C 07 / C 08' },
  { id: 'anacredit', label: 'AnaCredit' },
  { id: 'finrep-f18', label: 'FINREP F 18.00' },
  { id: 'ifrs9-ecl', label: 'IFRS 9 ECL' },
  { id: 'credit-risk-mi', label: 'Credit risk MI' },
]

export function inheritableOptions(): FieldOption[] {
  return INHERITABLE.map((entry) => ({ value: entry.id, label: entry.label }))
}

/** The latest close, as the default first reporting period of anything raised now. */
export const LAST_PERIOD = periods[periods.length - 1]!

/* ---------------------------------------------------------- reading answers */

export function one(answers: Readonly<Record<string, string | string[]>>, id: string): string {
  const value = answers[id]
  if (value === undefined) return ''
  return Array.isArray(value) ? (value[0] ?? '') : value.trim()
}

export function many(answers: Readonly<Record<string, string | string[]>>, id: string): string[] {
  const value = answers[id]
  if (value === undefined) return []
  return Array.isArray(value) ? value : value.trim() === '' ? [] : [value.trim()]
}

/* ------------------------------------------------- drafting quality checks */

/**
 * THE CHECKS THAT FOLLOW FROM A DEFINITION AND A CRITICALITY.
 *
 * Spec §5.4's Change action in one function, and the requirements block's
 * quality agent reads the same one — because *which quality demands follow from
 * this* is one question, and two implementations of it would eventually give a
 * requirement two different regimes depending on which screen somebody asked
 * from.
 *
 * Nothing here is invented from prose. A check is proposed because of something
 * the record says about the datum: that it is derived, that it is critical,
 * that a term is defined for it at all, that something already arrives for it.
 * An agent that read the sentence of a definition and produced a rule would be
 * claiming a language model this environment does not have.
 */
export interface DraftCheck {
  category: 'completeness' | 'validity' | 'consistency' | 'timeliness' | 'plausibility'
  checks: string
  /** What in the record put this check on the list. */
  because: string
}

export function draftChecks(attribute: Attribute, alreadyChecked: readonly string[]): DraftCheck[] {
  const drafted: DraftCheck[] = []
  const term = attribute.orphan ? null : termById(attribute.termId)

  drafted.push({
    category: 'completeness',
    checks: `Every instrument in scope carries a value for ${attribute.name.toLowerCase()} at the reporting reference date.`,
    because:
      'Completeness follows from the requirement itself rather than from the definition: a datum asked for at a reference date either arrived for every row or it did not, and that is checkable before anybody has agreed what it means.',
  })

  if (term !== null) {
    drafted.push({
      category: 'validity',
      checks: `Every value falls inside what “${term.name}” admits, on the wording in force at the reporting date.`,
      because: `The lexicon settles ${term.name.toLowerCase()}, so a value outside that reading is wrong against a definition somebody signed rather than against a convention somebody assumed.`,
    })
  }

  if (attribute.derived) {
    drafted.push({
      category: 'consistency',
      checks: `Recomputing ${attribute.name.toLowerCase()} from its inputs reproduces the delivered value, within the tolerance the calculation owner sets.`,
      because:
        'It is a computed value, so it is never better than what it is computed from — and a change at the source moves the inputs without moving the derivation, which is the failure that surfaces as a reconciliation break months later.',
    })
  }

  if (attribute.cde) {
    drafted.push({
      category: 'timeliness',
      checks: `It arrives before the close it is reported at, for every entity in scope, and a late arrival is reported as late rather than absorbed.`,
      because:
        'It is a critical data element, so it inherits the attestation cycle of the returns that read it — and an attestation over a figure that arrived after the close was struck attests to the wrong month.',
    })
  }

  if (term === null) {
    drafted.push({
      category: 'plausibility',
      checks: `Values move within the range the previous twelve closes established, and a step outside it is reported rather than smoothed.`,
      because:
        'No lexicon term names this, so nothing can be validated against a definition. What is left is the shape of the data over time, which is the only check available where the meaning has never been settled — and saying so is better than proposing a validity rule against nothing.',
    })
  }

  return drafted.filter((check) => !alreadyChecked.includes(check.category))
}
