import type { UseCase, UseCaseKind } from './types'
import { entities } from './entities'
import { isPeriod, type Period } from './periods'
import { readBasis, type BasisSelection } from './policyLibrary'

/**
 * WHAT THE PERSON SUPPLIED, AND NOTHING THE AGENT WORKED OUT.
 *
 * This is the whole of what a raised demand stores: the request in somebody's
 * own words, the basis they selected, the report they chose to inherit from,
 * the scope they drew, and whatever list they already had in a spreadsheet.
 * Everything downstream of it — the requirements, which pile each falls in,
 * the conflicts it creates, the seven-degree answer per row, the gaps, the
 * control regime, the data product it would land in — is *derived* at the
 * period it is asked for, exactly like every other figure in this environment.
 *
 * That split is the design, not tidiness. The screens must show the person
 * supplying first and the agent working inside what they gave it, because that
 * is what makes the intake governable rather than magical. A model that stored
 * the agent's output beside the person's input would make the two
 * indistinguishable a week later, and the first time a derivation changed, the
 * stored copy would quietly disagree with the recomputed one — on the screen
 * whose entire subject is that the same figure counted twice must agree.
 */

/**
 * The portfolios a demand can be drawn around.
 *
 * They live here rather than in a dropdown in the view because the URL has to
 * validate one and a stored session has to be read back against them, and a
 * scope naming a portfolio nothing recognises would be the screen claiming a
 * boundary the environment cannot draw.
 */
export interface Portfolio {
  id: string
  label: string
  /** What sits in it, so a person picking one is not guessing at a label. */
  holds: string
}

export const PORTFOLIOS: readonly Portfolio[] = [
  { id: 'commercial-real-estate', label: 'Commercial real estate', holds: 'Income-producing property and development lending, secured on the asset.' },
  { id: 'corporate-lending', label: 'Corporate lending', holds: 'Term loans, revolving facilities and guarantees to corporate counterparties.' },
  { id: 'sme-lending', label: 'SME lending', holds: 'Lending to counterparties below the small and medium-sized enterprise thresholds.' },
  { id: 'retail-mortgages', label: 'Retail mortgages', holds: 'Residential mortgage lending to private individuals.' },
  { id: 'consumer-credit', label: 'Consumer credit', holds: 'Unsecured personal lending, revolving credit and card balances.' },
]

export function findPortfolio(id: string): Portfolio | null {
  return PORTFOLIOS.find((portfolio) => portfolio.id === id) ?? null
}

export interface DemandScope {
  entityIds: string[]
  portfolioIds: string[]
  /** The first reporting period the demand asks to be served from. */
  fromPeriod: Period
}

/**
 * THE LIST SOMEBODY ALREADY HAD, AND WHY IT CARRIES ITS LINES.
 *
 * This used to be a file name and a count of rows, and the derivation behind it
 * resolved three quarters of whatever number was typed. That was a plausible
 * figure standing in for work nobody had done: the rows it credited were the
 * estate's most-asked-for attributes rather than anything on the person's
 * spreadsheet, and the residue it reported was arithmetic rather than a finding.
 *
 * §4's mode B is the opposite claim — matched line by line against the lexicon
 * and the model, **inventing nothing**, reporting what it does not recognise —
 * and none of that can be said about a number. So the list arrives as its
 * lines, and how many there are is counted off them wherever it is asked.
 */
export interface ImportedList {
  fileName: string
  /** The lines as they were written, in the order they arrived. */
  lines: readonly string[]
}

export interface RaisedDemand {
  id: string
  name: string
  kind: UseCaseKind
  cadence: string
  granularity: string
  /** What it is for, in one line. */
  purpose: string
  /** The free text field the agent actually reads: *describe your data need in your own words*. */
  wording: string
  basis: BasisSelection[]
  /** The report whose definitions this one follows, or null where it follows none. */
  inheritsFrom: string | null
  scope: DemandScope
  imported: ImportedList | null
  /**
   * Attributes a person added by hand.
   *
   * Counted separately from the agent's, everywhere, because the screen must
   * never claim an agent produced something a human wrote. That is the same
   * rule the citation carrier follows one level up.
   */
  added: string[]
  raisedAt: Period
}

/**
 * The prefix that keeps a visitor's consumer apart from the ten that shipped.
 *
 * It is not a label — it is how `useCaseById` knows to look in the session
 * rather than in the record, and how every id that arrives from a URL is
 * routed to the right catalogue without trying one and falling back to the
 * other.
 */
const DEMAND_PREFIX = 'user-'

export function isDemandId(id: string): boolean {
  return id.startsWith(DEMAND_PREFIX)
}

/** The next id, minted from what is already raised rather than from a clock. */
export function demandId(existing: readonly RaisedDemand[]): string {
  let next = existing.length + 1
  while (existing.some((demand) => demand.id === `${DEMAND_PREFIX}${next}`)) next += 1
  return `${DEMAND_PREFIX}${next}`
}

export const USE_CASE_KINDS: readonly UseCaseKind[] = [
  'statistical',
  'supervisory',
  'capital',
  'investor',
  'accounting',
  'model',
  'model-governance',
  'internal',
  'scenario',
]

/**
 * The demand as a consumer.
 *
 * The requirement count is passed in rather than held, because it is the count
 * of rows the visitor actually took — which moves every time they decide one,
 * and is therefore exactly the kind of figure this environment counts at the
 * moment it is shown rather than stores.
 *
 * `provenance` is 'assumed' and says so like every other consumer. A use case
 * somebody invented five minutes ago is the least established thing on the
 * screen, and leaving the tier off would make it the one row a reader cannot
 * place among ten that carry one.
 */
export function demandAsUseCase(demand: RaisedDemand, requirementCount: number): UseCase {
  return {
    id: demand.id,
    name: demand.name,
    kind: demand.kind,
    cadence: demand.cadence,
    granularity: demand.granularity,
    requirementCount,
    provenance: 'assumed',
    userCreated: true,
  }
}

/* -------------------------------------------------------- reading it back */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function stringsIn(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : []
}

function readScope(value: unknown): DemandScope | null {
  if (!isRecord(value)) return null
  if (typeof value.fromPeriod !== 'string' || !isPeriod(value.fromPeriod)) return null

  return {
    /*
      An entity or a portfolio the environment does not hold is dropped rather
      than carried. A scope naming something nothing recognises would have the
      flow report coverage for a supplier that does not exist — a figure
      counted over nothing, printed as though it were counted over something.
    */
    entityIds: stringsIn(value.entityIds).filter((id) => entities.some((entity) => entity.id === id)),
    portfolioIds: stringsIn(value.portfolioIds).filter((id) => findPortfolio(id) !== null),
    fromPeriod: value.fromPeriod,
  }
}

function readImported(value: unknown): ImportedList | null {
  if (!isRecord(value)) return null
  if (typeof value.fileName !== 'string' || value.fileName === '') return null
  /*
    A stored list of no lines is no list. It reaches here from a session written
    before the lines were kept, where all there was to store was a count — and
    restoring that as an empty list would put a file name on the screen with
    nothing behind it and a residue of nought, which reads as *every line of
    your list was recognised*.
  */
  const lines = stringsIn(value.lines).filter((line) => line.trim() !== '')
  if (lines.length === 0) return null
  return { fileName: value.fileName, lines }
}

/**
 * One demand, checked against the same rules the flow enforces when it is
 * raised. A file somebody hand-edited is the same input as a browser two
 * versions old, and a demand with no name or a period the record does not
 * contain is one the screens cannot draw.
 */
export function readDemand(value: unknown): RaisedDemand | null {
  if (!isRecord(value)) return null
  if (typeof value.id !== 'string' || !isDemandId(value.id)) return null
  if (typeof value.name !== 'string' || value.name.trim() === '') return null
  if (typeof value.kind !== 'string' || !USE_CASE_KINDS.includes(value.kind as UseCaseKind)) return null
  if (typeof value.cadence !== 'string' || value.cadence === '') return null
  if (typeof value.granularity !== 'string' || value.granularity === '') return null
  if (typeof value.raisedAt !== 'string' || !isPeriod(value.raisedAt)) return null

  const scope = readScope(value.scope)
  if (scope === null) return null

  return {
    id: value.id,
    name: value.name,
    kind: value.kind as UseCaseKind,
    cadence: value.cadence,
    granularity: value.granularity,
    purpose: typeof value.purpose === 'string' ? value.purpose : '',
    wording: typeof value.wording === 'string' ? value.wording : '',
    /* One unreadable basis is dropped on its own; the rest is still what the person selected. */
    basis: (Array.isArray(value.basis) ? value.basis : [])
      .map(readBasis)
      .filter((basis): basis is BasisSelection => basis !== null),
    inheritsFrom: typeof value.inheritsFrom === 'string' && value.inheritsFrom !== '' ? value.inheritsFrom : null,
    scope,
    imported: readImported(value.imported),
    added: stringsIn(value.added),
    raisedAt: value.raisedAt,
  }
}

/* ------------------------------------- the vocabulary a derived row uses */

/** Where a derived requirement lands. The three the design names, and no fourth. */
export type RequirementPile = 'term-exists' | 'needs-derivation' | 'new-term'

export const PILE_LABELS: Record<RequirementPile, string> = {
  'term-exists': 'The term exists',
  'needs-derivation': 'Asks for a derivation',
  'new-term': 'A new term',
}

export const PILE_MEANS: Record<RequirementPile, string> = {
  'term-exists': 'Agreed, in the lexicon as at this period, and applied by other reports already. Taking it costs a line in a data set.',
  'needs-derivation': 'Agreed, and computed from other data rather than delivered — so what it costs depends on whether the inputs are here.',
  'new-term': 'Nobody has settled what this means as at this period. This is where the months go, and it is the answer people get six weeks too late.',
}

/**
 * Which of the person's own inputs put this row on the list.
 *
 * `added-by-hand` is not a variety of derivation and is never counted as one.
 * The screen may not claim an agent produced something a person wrote, which is
 * the same rule the citation carrier follows one level up.
 */
export type RequirementOrigin = 'basis' | 'inherited' | 'wording' | 'import' | 'added-by-hand'

export const ORIGIN_LABELS: Record<RequirementOrigin, string> = {
  basis: 'From the basis you selected',
  inherited: 'From the report you are inheriting definitions from',
  wording: 'From what you wrote in your own words',
  import: 'From the list you brought with you',
  'added-by-hand': 'You added this yourself',
}

/**
 * New terms first: the pile where the months go is the pile somebody has to
 * look at. The order lives beside the piles rather than in the derivation,
 * because the screens sort by it too and two orderings of one list is the
 * failure this environment cannot survive wearing a very small hat.
 */
export const PILE_ORDER: Record<RequirementPile, number> = {
  'new-term': 0,
  'needs-derivation': 1,
  'term-exists': 2,
}

/**
 * A count as the word a person would say. "The fourth definition of default
 * status" is a sentence somebody repeats in a meeting; "definition 4" is a
 * field, and this whole path turns on the first of those being what a visitor
 * reads.
 */
const ORDINALS = ['zeroth', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth']

export function ordinalWord(n: number): string {
  return ORDINALS[n] ?? `${n}th`
}
