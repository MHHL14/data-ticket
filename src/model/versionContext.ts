import { rulesAsAt } from './dqRules'
import { CURRENT_PERIOD, periodIndex, periodLabel, type Period } from './periods'

/**
 * WHICH WORLD THE FIGURES UNDERNEATH CAME FROM, ON THE COVER OF EVERY EXPORT.
 *
 * §8 puts six things on the cover beside the question and the grounds — module,
 * module version, reference date, filing date, taxonomy version, rule state —
 * and then says the part that makes them worth carrying at all:
 *
 * > The version context on the cover is not tidiness: an export of an old
 * > period is a **hybrid** — old taxonomy and old format, but current filing
 * > rules and current rule state. That is written down nowhere as one line, so
 * > it has to be in the artefact.
 *
 * A file leaves the room. It is opened by somebody who was not there, months
 * later, with no screen beside it and no period switch to look at — and the one
 * thing they cannot work out from the rows is which of the figures in front of
 * them belong to the reference date and which belong to today. Every other line
 * on the cover answers *what was asked*; these answer *as of when, against
 * what*.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * FOUR OF THE SIX SAY THIS RECORD HOLDS NOTHING, AND THAT IS THE HONEST ANSWER
 * ─────────────────────────────────────────────────────────────────────────
 *
 * This is the point at which it would have been easy to build the wrong thing.
 * A cover line reading *Taxonomy version · 3.2* costs one string and makes the
 * artefact look finished — and it would be a fabrication of exactly the kind
 * `model/inputModes.ts` already refused when it declined to ask for a
 * framework, a module and a version:
 *
 * > four dropdowns of hand-typed names would be indistinguishable on screen
 * > from real ones.
 *
 * A cover is worse than a screen for this, not better: it is the half of an
 * export that gets quoted, and a number nobody can trace back to a source is at
 * its most dangerous in a document somebody forwards. So the lines are all
 * there — the reader is told what is missing rather than left to notice — and
 * the four this record does not hold say so in their own words.
 *
 * The two that are real are real all the way down. The reference date is the
 * month everything was counted at, and it goes into the sheet as a date rather
 * than as six characters. The rule state is **counted**, off the same function
 * the front door counts *quality rules in force* with, at both months, so that
 * the reader can see for themselves how far apart the two are.
 */

/** The six, in §8's own order. Exported so the order can be pinned rather than described. */
export const VERSION_CONTEXT_LINES = [
  'Module',
  'Module version',
  'Reference date',
  'Filing date',
  'Taxonomy version',
  'Rule state',
] as const

export interface VersionLine {
  what: string
  detail: string
  /**
   * The month, where this line *is* a month.
   *
   * A workbook's whole advantage over a comma file is that a date is a date, and
   * the reference date is the one line here that has to sort, filter and
   * subtract in somebody else's model. The cover writes it as a real month when
   * this is set; `detail` carries the same thing in words for anything that can
   * only take a string.
   */
  asMonth?: Period
}

/**
 * The whole context for one month: the six, and then the sentence the six exist
 * to make sayable.
 */
export function versionContext(period: Period): readonly VersionLine[] {
  const inForce = rulesAsAt(period).length
  const now = rulesAsAt(CURRENT_PERIOD).length
  const behind = periodIndex(period) < periodIndex(CURRENT_PERIOD)

  return [
    {
      what: 'Module',
      detail:
        'None. This is one bank’s credit-risk data estate rather than a return, and nothing in it is filed under a module identifier. What this export is of is the question at the top of this cover.',
    },
    {
      what: 'Module version',
      detail:
        'This record holds none. It names no framework, no module and no version anywhere, because hand-typed names would read on a cover exactly as real ones do — and a cover is the half of an export that gets quoted.',
    },
    {
      what: 'Reference date',
      detail: periodLabel(period),
      asMonth: period,
    },
    {
      what: 'Filing date',
      detail:
        'This record holds none. A filing date is set outside the bank, and nothing in this estate is submitted to anybody.',
    },
    {
      what: 'Taxonomy version',
      detail: 'This record holds none, for the same reason it holds no module version.',
    },
    {
      what: 'Rule state',
      /*
        Counted at both months rather than at one, because the distance between
        them is the finding. A cover saying "142 rules in force" tells a reader
        nothing they can act on; one saying 142 then and 187 now tells them that
        forty-five checks in this file's own subject matter were written after
        the date it is about.
      */
      detail: behind
        ? `${inForce} quality ${inForce === 1 ? 'rule' : 'rules'} stood over the estate at ${periodLabel(period)} and ${now} stand at ${periodLabel(CURRENT_PERIOD)}, the latest close this record reaches. Where this environment counts anything through those rules, it counts through the set in force at the reference date rather than the set in force today.`
        : `${inForce} quality ${inForce === 1 ? 'rule' : 'rules'} stand over the estate at ${periodLabel(period)}, which is the latest close this record reaches.`,
    },
    {
      what: 'And what that makes this file',
      /*
        THE LINE §8 SAYS IS WRITTEN DOWN NOWHERE ELSE.

        Only at an earlier month, because a warning that is true of every file is
        a warning a reader stops seeing by the third one — and at the latest
        close there is genuinely nothing out of step. What it does not do is
        pretend the mismatch is only about rules: the wording, the eight
        situations and the agents that produced the rows are all of today
        whatever month the figures were counted at, and that is the honest
        version of §8's *old taxonomy, current filing rules*.
      */
      detail: behind
        ? `A hybrid. The figures were counted through the record as it stood at ${periodLabel(period)}; the wording they are written in, the agents that produced them and the decisions taken in this session are all of ${periodLabel(CURRENT_PERIOD)} or later. An export of an earlier month is never wholly of that month, and nothing else in this file says so.`
        : `Counted at the latest close this record reaches, so the figures, the rules over them and the words they are written in are all of one date.`,
    },
  ]
}
