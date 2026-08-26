import type { Attestation } from './controls'

/**
 * THE ISSUE REGISTER HAS SIX FIELDS, NOT FIVE — AND IT COVERS ISSUES *AND
 * LIMITATIONS*, WHICH ARE NOT THE SAME KIND OF THING.
 *
 * Every register of this sort in this trade has five columns: what is wrong,
 * why, how big, whose it is, and by when. The sixth is the one §6.7 insists on
 * and the one nobody keeps — **the date it was effectively remediated, with the
 * evidence for it**. The difference between the fifth and the sixth is the
 * difference between a promise and a fact, and a register carrying only the
 * fifth is a list of promises that has never once been read back.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * A LIMITATION IS NOT A SLOW ISSUE
 * ─────────────────────────────────────────────────────────────────────────
 *
 * The register covers *issues and limitations*, and a **limitation is
 * permanent**. It is never resolved, so it has no deadline, and a register that
 * gave it one would show it in red for ever — which teaches everybody who reads
 * the register to stop believing the red.
 *
 * What is permanent here is specific and worth naming. An item nobody could
 * test **at a close that has already passed** can never be tested: the month is
 * gone, the evidence was never kept, and no amount of process improvement
 * reaches backwards into it. Going forward it is fixable; for that close it is
 * carried. That is a scope limitation in the ordinary audit sense and it is the
 * honest reading of §6.7's sentence — an item you cannot test counts as a
 * deviation, and it counts as one *permanently*.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * SEVERITY DOES NOT DEPEND ON WHETHER ANYTHING WENT WRONG
 * ─────────────────────────────────────────────────────────────────────────
 *
 * §6.7 says it in as many words and it is the rule every dashboard breaks, by
 * sorting the register on the failure count. A control that has never once
 * failed and cannot be evidenced is not a low-severity finding; it is a control
 * nobody can show, and the day it does fail there will be nothing to look at.
 * So `severityOf` is handed nothing about outcomes at all — not a deviation
 * count, not a record count, not a pass rate. It is handed whether the thing
 * could be tested and what this bank rated the element, which are the two
 * judgements that were actually made.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * AND THE FOURTH FIELD, WHICH §6.7 KEYS TO MATERIALITY AND THIS ESTATE CANNOT
 * ─────────────────────────────────────────────────────────────────────────
 *
 * *Responsibilities for remediation and escalation, **by materiality***. The
 * line this bank registered is a figure in euro. The impact this estate can
 * count is a figure in **records** — a check read so many rows and so many
 * failed — and there is no amount held against a row anywhere in it. Nothing
 * converts one into the other, and a rate invented here to make them comparable
 * would put a euro impact on a screen that had counted nothing. That is the one
 * thing this environment may never do.
 *
 * So the line is **named and refused**, in the register itself, where a reader
 * can see both halves: the figure the bank set, and the reason it cannot be
 * applied to what is in front of them. What the escalation routes on instead is
 * the criticality this bank registered — §5's own field, the one it says no
 * formula produces and somebody has to defend. It is a judgement the bank has
 * already made, which is exactly what is wanted where the quantitative line
 * cannot reach.
 *
 * Nothing in this file reads the estate. It takes counts and roles and gives
 * back the six fields.
 */

/**
 * The six, in §6.7's own order. The order is what a reader scans, and it runs
 * from what it is, through what it costs and whose it is, to whether it was
 * actually put right.
 */
export const ISSUE_REGISTER_FIELDS = [
  'Severity',
  'Root cause',
  'Quantitative impact',
  'Remediation and escalation',
  'Remediation deadline',
  'Effectively remediated, with evidence',
] as const

export type EntryKind = 'issue' | 'limitation'

export type Severity = 'high' | 'medium' | 'low'

/** §5's own four, plus the honest fifth for an element nobody rated. */
export type CriticalityRating = 'critical' | 'important' | 'significant' | 'unimportant' | 'not rated'

/** The ratings this bank treats as worth somebody above the signatory hearing about. */
const ESCALATES: readonly CriticalityRating[] = ['critical', 'important']

export interface RegisterEntry {
  kind: EntryKind
  severity: Severity
  rootCause: string
  impact: string
  responsibility: string
  deadline: string
  remediated: string
}

/** The entry as the six cells of a register row, in field order. */
export function registerCells(entry: RegisterEntry): readonly string[] {
  return [
    SEVERITY_LABELS[entry.severity],
    entry.rootCause,
    entry.impact,
    entry.responsibility,
    entry.deadline,
    entry.remediated,
  ]
}

const SEVERITY_LABELS: Record<Severity, string> = { high: 'High', medium: 'Medium', low: 'Low' }

/**
 * HOW SERIOUS IT IS, FROM THE TWO JUDGEMENTS SOMEBODY ACTUALLY MADE.
 *
 * Whether it could be tested at all, and what this bank rated the element. No
 * outcome appears in the argument list, which is how §6.7's rule is kept rather
 * than remembered: a function that is never handed a failure count cannot come
 * to depend on one.
 */
export function severityOf(seen: { untestable: boolean; rating: CriticalityRating }): Severity {
  const weighs = ESCALATES.includes(seen.rating)
  if (seen.untestable) return weighs ? 'high' : 'medium'
  return weighs ? 'medium' : 'low'
}

/** The three ways a control comes up short here. */
export type ShortcomingKind = 'design' | 'deviation' | 'untestable'

export interface Shortcoming {
  kind: ShortcomingKind
  /** What is wrong, in one clause, in the words of the work. */
  what: string
  /** Records that failed against records read — the only quantities this estate holds. */
  records: { failing: number; read: number } | null
  /** Items that could not be tested at all. */
  untestable: number
  /** The close a later run evidences it was put right in, and how. Null where nothing does. */
  remediatedIn: { period: string; evidence: string } | null
}

export interface RegisterContext {
  /**
   * The role that signs for this control. A role and never a person — and null
   * where no framework stands over the element at all, because naming a
   * plausible one would put a job title against work nobody has been given.
   */
  signatory: string | null
  rating: CriticalityRating
  /** What this bank registered as its materiality, or null where it registered none. */
  materiality: number | null
  unit: string
  /** How often the framework insists on a signed pack, which is what gives an issue its deadline. */
  attestation: Attestation
}

export function entryFor(shortcoming: Shortcoming, context: RegisterContext): RegisterEntry {
  const untestable = shortcoming.kind === 'untestable'
  const routed = remediationAndEscalation(context)

  return {
    /*
      An item nobody could test at a close that has passed is a limitation
      rather than an issue, because the close cannot be reopened. See the head
      of this file: this is the distinction the whole sixth field rests on.
    */
    kind: untestable ? 'limitation' : 'issue',
    severity: severityOf({ untestable, rating: context.rating }),
    rootCause: shortcoming.what,
    impact: impactOf(shortcoming),
    responsibility: routed.says,
    deadline: untestable
      ? 'None. A limitation is permanent and is not remediated.'
      : `The next ${context.attestation} attestation of this framework.`,
    remediated: untestable
      ? 'Never. The close has passed and cannot be reopened; it is carried rather than closed.'
      : shortcoming.remediatedIn === null
        ? 'Not evidenced. Nothing in the record shows this one closed.'
        : `${shortcoming.remediatedIn.period} — ${shortcoming.remediatedIn.evidence}.`,
  }
}

/**
 * WHAT IT IS WORTH, COUNTED IN THE UNIT THIS ESTATE ACTUALLY HOLDS.
 *
 * Records, and it says so, because the moment this cell reads as a bare number
 * somebody will read it against the euro line two columns to its right.
 */
function impactOf(shortcoming: Shortcoming): string {
  if (shortcoming.kind === 'untestable') {
    return `${shortcoming.untestable} ${shortcoming.untestable === 1 ? 'item' : 'items'} that could not be tested, counted as deviations. In items, not in euro.`
  }

  if (shortcoming.records === null) {
    return 'Not sized. Nothing in the record puts a quantity against this one.'
  }

  return `${shortcoming.records.failing.toLocaleString('en-GB')} of ${shortcoming.records.read.toLocaleString('en-GB')} records. In records, not in euro.`
}

export interface Routing {
  /** The cell: whose it is, and whether it goes above them. */
  says: string
  /** Why it is routed the way it is, including the line that could not be applied. */
  detail: string
  escalates: boolean
}

/**
 * WHOSE IT IS, AND WHETHER ANYBODY ABOVE THEM HEARS ABOUT IT.
 *
 * See the head of this file for why the registered line is named and refused
 * rather than applied.
 */
export function remediationAndEscalation(context: RegisterContext): Routing {
  const escalates = ESCALATES.includes(context.rating)

  const owner = context.signatory ?? 'nobody'

  const line =
    context.materiality === null
      ? 'This bank has registered no materiality line at all, so there is not even a figure to fail to apply — and a default one supplied here would be a boundary nobody drew.'
      : `The line this bank registered is ${context.materiality.toLocaleString('en-GB')} ${context.unit}.`

  return {
    escalates,
    says:
      context.signatory === null
        ? 'Nobody. No framework stands over it, so nobody owns putting it right.'
        : escalates
          ? `${context.signatory}, and above them`
          : `${context.signatory}, and no further`,
    detail: `Remediation sits with ${owner}. §6.7 keys the escalation to materiality, and it cannot be keyed to it here. ${line} What this estate can count of an impact is records — a check read so many rows and so many failed — and nothing in it converts records into euro: no amount is held against a row anywhere. A rate invented to make the two comparable would put a euro figure on a screen that had counted none, so the escalation is routed on the criticality this bank registered instead, which is ${context.rating === 'not rated' ? 'nothing at all for this element' : `“${context.rating}”`} — a judgement it has already made and can defend.`,
  }
}
