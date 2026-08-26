import type { FieldOption } from '../model/actions'
import { attributeById, attributes } from '../model/attributes'
import { controls, regimeLabel } from '../model/controls'
import { entities } from '../model/entities'
import { PORTFOLIOS } from '../model/demand'
import { library } from '../model/policyLibrary'
import { terms } from '../model/terms'
import { transformations } from '../model/transformations'
import { domains, domainLabel } from '../model/domains'
import { periods } from '../model/periods'
import { useCases } from '../model/useCases'

/**
 * WHAT AN ACTION OFFERS A PERSON TO CHOOSE FROM.
 *
 * Every one of these reads a catalogue the environment already holds rather
 * than listing anything of its own. A declaration that wrote out its own list
 * of entities would have two lists of entities by the end of the quarter, and
 * the second one would be the one somebody demonstrated from.
 */

/**
 * THE CLAUSES THAT ARE ABOUT SOMETHING, AS ONE ENGLISH LIST.
 *
 * A summary line is a handful of counts, and the ones that come back at nought
 * are counts of nothing: *"1 of these are usable tomorrow, 5 need a decision,
 * and 0 need a delivery agreement"* spends a reader's attention on a clause
 * that turns out to be about no rows at all, and the third time that happens
 * they stop reading the line. So a caller writes each clause and passes `null`
 * where there is nothing to say, and what comes back is only what is left —
 * joined the way somebody would say it out loud, with an *and* before the last.
 *
 * Empty is empty rather than a sentence about emptiness: a line with no clauses
 * left in it has nothing to print, and the caller decides what stands in its
 * place, because *nothing was asked about* and *everything came back clean* are
 * different findings and only the caller knows which one it is holding.
 */
export function listOf(clauses: readonly (string | null | undefined)[]): string {
  const said = clauses.filter((clause): clause is string => clause !== null && clause !== undefined && clause !== '')
  if (said.length <= 1) return said[0] ?? ''
  return `${said.slice(0, -1).join(', ')} and ${said[said.length - 1]}`
}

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

/** The four domains, out of the one table five screens already read. */
export function domainOptions(): FieldOption[] {
  return domains.map((domain) => ({ value: domain, label: domainLabel(domain) }))
}

/**
 * HOW MUCH HISTORY A REPORT NEEDS, AND WHY SIXTY IS ON THE LIST.
 *
 * Four lengths, and the last of them is deliberately longer than this record
 * is. Fifty-four months is the whole of what the estate holds, so a report that
 * genuinely needs five years of history cannot be answered by anybody — and the
 * environment saying that plainly is worth more than a list that stops at what
 * it happens to be able to satisfy.
 */
const HISTORY_LENGTHS: readonly number[] = [12, 24, 36, 60]

/**
 * WHETHER THIS RECORD IS SHORTER THAN THE SERIES SOMEBODY IS ASKING FOR.
 *
 * One predicate, exported, because two screens say something about it — the
 * option's own line and the answer that comes back under it — and they were
 * written with two different comparisons. An entity that has been delivering
 * for exactly as long as the record runs *can* answer for a requirement of that
 * length; only a requirement longer than the record cannot be met by anybody.
 */
export function longerThanTheRecord(months: number): boolean {
  return months > periods.length
}

export function historyOptions(): FieldOption[] {
  return HISTORY_LENGTHS.map((months) => ({
    value: String(months),
    label: `${months} months`,
    detail: longerThanTheRecord(months)
      ? 'Longer than this record runs, so nothing can answer for all of it.'
      : undefined,
  }))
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
/**
 * The consumers of this estate, as a list to choose one from.
 *
 * Two situations ask *which report* and a list written out in each of them is
 * two lists that will come to disagree the first time a consumer is added — the
 * failure this file exists to prevent, and the reason every other register here
 * is offered from one place.
 */
export function reportOptions(): FieldOption[] {
  return useCases.map((useCase) => ({
    value: useCase.id,
    label: useCase.name,
    detail: `${useCase.cadence} · ${useCase.granularity}`,
  }))
}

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
