import type { FieldOption } from '../model/actions'
import { attributeById, attributes } from '../model/attributes'
import { controls, regimeLabel } from '../model/controls'
import { entities } from '../model/entities'
import { PORTFOLIOS } from '../model/demand'
import { library } from '../model/policyLibrary'
import { terms } from '../model/terms'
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

/*
  THE DRAFTED CHECKS MOVED OUT OF HERE, TO `derive/dqRequirements.ts`.

  They were a derivation living in the actions' shared file, which was harmless
  until the drafts had to carry proposals: a proposal has to be built out of the
  same branch that produced the check it is about, or it goes on saying *no
  lexicon term names this* months after somebody approved one. Written down here
  because the next reader will look for `draftChecks` in this file, and because
  a derivation that lives beside the declarations is a derivation a declaration
  will eventually be tempted to reimplement.
*/
