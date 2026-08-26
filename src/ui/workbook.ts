import type { Period } from '../model/periods'
/*
  Type-only for the same reason the estate is: the version context counts the
  rules in force at two months, and one expression of what a line of it looks
  like is better than two that can drift.
*/
import type { VersionLine } from '../model/versionContext'
/*
  Type-only, and it has to stay that way — the same rule `model/actions.ts`
  follows. A value imported from the session layer here would make this module a
  place that counts, and the one thing it must never do is count.
*/
import type { Estate } from '../derive/withSession'

/**
 * WHAT A CSV CANNOT CARRY.
 *
 * A comma file is the rows and nothing else. What it loses is everything that
 * made the rows worth anything: which question was asked, what the person
 * supplied, which clause it rested on, which agent said what, where each of
 * them was unsure, what would have changed its mind, what was decided, what
 * that moved — and that the whole estate is synthetic. Every one of those is a
 * thing somebody in a meeting will ask within a minute of the file being opened.
 *
 * So the end products of this environment leave as a workbook as well: a cover
 * that says what was asked and on what grounds, a tab per agent, a tab of
 * decisions, and a tab of what moved. That is an artefact somebody takes into a
 * room. A CSV is a paste into a model.
 *
 * **This module is the shape and nothing else.** It knows about sheets, columns
 * and four kinds of cell; it does not know what a zip is and it does not know
 * what an agent is. `xlsx.ts` turns it into a file, and the screens fill it in —
 * which is what keeps the writer testable against real XML rather than against
 * the environment's own vocabulary.
 */

/**
 * A REPORTING MONTH, AS A DATE RATHER THAN AS SIX CHARACTERS.
 *
 * The point of a workbook over a comma file is that a figure is a figure and a
 * date is a date — sortable, filterable, subtractable. A period written as text
 * sorts as text, which puts October before February and is exactly the kind of
 * error that is discovered in a board pack.
 */
export interface Month {
  month: Period
}

export function month(period: Period): Month {
  return { month: period }
}

export function isMonth(value: unknown): value is Month {
  return typeof value === 'object' && value !== null && typeof (value as Month).month === 'string'
}

/**
 * A share, held as the fraction it is and shown as the percentage it reads as.
 *
 * "71%" as text is a string nobody can average. 71 as a number is the same
 * quantity said in a different unit from the one on screen, which is how a
 * figure comes to be a hundred times too large in somebody's model. The
 * fraction with a percentage format over it is the only reading of this that is
 * both a number and the same number.
 */
export interface Share {
  share: number
}

export function share(fraction: number): Share {
  return { share: fraction }
}

export function isShare(value: unknown): value is Share {
  return typeof value === 'object' && value !== null && typeof (value as Share).share === 'number'
}

/**
 * One cell.
 *
 * Null is a blank rather than a nought, and the two are not interchangeable
 * here: *nothing arrived* and *nobody has established whether anything arrived*
 * are opposite findings in this estate, and a writer that turned the second
 * into the first would put a defensible-looking zero into a column somebody
 * sums.
 */
export type Cell = string | number | null | Month | Share | Date

export interface Sheet {
  /** The tab name. Cut to what a spreadsheet accepts in `xlsx.ts`, not here. */
  name: string
  columns: readonly string[]
  rows: readonly (readonly Cell[])[]
  /**
   * Why a sheet came back with nothing, where it did. An empty tab is the one
   * thing a workbook may never hold — the same rule the agent result blocks
   * follow on screen.
   */
  emptyBecause?: string
}

export interface Workbook {
  sheets: readonly Sheet[]
}

/**
 * THE COVER, WHICH IS THE HALF A CSV HAS NEVER HAD.
 *
 * Everything needed to read the rest of the file two years later without this
 * environment open: the question in the words it was asked in, what the person
 * supplied, the grounds down to the clause, which world the figures were
 * counted in, who ran it and when — and, last and unconditionally, that all of
 * it is synthetic.
 *
 * The synthetic line is not a disclaimer bolted on. This estate is invented,
 * every figure in it is invented, and a workbook that left the building without
 * saying so could be quoted in a paper by somebody who never saw the screen it
 * came from. It goes on every cover, which is why it is composed here and not
 * passed in.
 */
export interface Cover {
  /** The question, in the words a person would have asked it in. */
  question: string
  /** What the person supplied, and the grounds under it. Each a line on the cover. */
  supplied: readonly { what: string; detail: string }[]
  /**
   * WHICH WORLD THE FIGURES CAME FROM — §8'S SIX LINES, PLUS THE ONE THEY EXIST
   * TO MAKE SAYABLE.
   *
   * Required rather than optional, and that is the whole of the defence. A
   * cover is composed at exactly one place in this environment and the reason
   * the synthetic line is built here rather than passed in is that no caller may
   * be able to forget it. The version context cannot be built here — it counts
   * the rules in force at two months, and this module must never count — so the
   * next best thing is a field the type system will not let a caller leave out.
   *
   * See `model/versionContext.ts` for why four of the six say this record holds
   * nothing and why that is the honest answer rather than a gap.
   */
  version: readonly VersionLine[]
  /** Who ran it. A role in this environment, because there is no account behind it. */
  ranBy: string
  /** When it was taken away. The one clock in this environment, and it is about the file. */
  ranAt: Date
}

export const SYNTHETIC =
  'Every figure, name and date in this workbook is synthetic. The estate behind it is invented to be the shape of a real one — it names no system, no identifier and no person — so nothing here may be quoted as a fact about the bank. What can be taken from it is the shape of the question and the shape of the answer.'

export function coverSheet(cover: Cover): Sheet {
  return {
    name: 'Cover',
    columns: ['What', 'Detail'],
    rows: [
      ['The question asked', cover.question],
      ...cover.supplied.map((line): Cell[] => [line.what, line.detail]),
      /*
        The version context sits between what was supplied and who took the file
        away, which is where a reader looks for it: the lines above are the
        question, the lines below are the provenance of the file itself, and this
        is the provenance of the figures. The reference date is written as a real
        month rather than as six characters, so that two files in a folder sort
        by the close they are about and not by the alphabet.
      */
      ...cover.version.map((line): Cell[] => [
        line.what,
        line.asMonth === undefined ? line.detail : month(line.asMonth),
      ]),
      ['Run by', cover.ranBy],
      /*
        A real date rather than a formatted string, so that two files in a
        folder sort into the order they were taken in — which is the first thing
        anybody does with two versions of the same export.
      */
      ['Taken away on', cover.ranAt],
      ['Everything here is synthetic', SYNTHETIC],
    ] as Cell[][],
  }
}

/* ==================================================== a table, as a sheet */

/**
 * WHAT IS DRAWN, TYPED.
 *
 * The rows come from the rendered table for the reason the CSV's do: what is
 * exported is what is on screen, filter and all, and there is nothing to keep
 * in step. What the workbook adds is the type — a figure that arrives as a
 * figure, a month that sorts as a month, a share that averages — because that
 * is the whole of what a workbook is for over a comma file.
 *
 * **Conservatively, and by pattern rather than by column.** A cell is converted
 * only where its entire text is unmistakably one of the three; anything with a
 * word in it stays exactly the text the screen showed. The failure to avoid is
 * not an unconverted number, which a person fixes in a second — it is a
 * converted cell that quietly means something else, such as "0 asked for by
 * nobody" arriving as a nought.
 */
const A_NUMBER = /^-?\d{1,3}(,\d{3})*(\.\d+)?$/
const A_SHARE = /^-?\d+(\.\d+)?%$/
const A_MONTH = /^\d{4}-(0[1-9]|1[0-2])$/

export function typed(text: string): Cell {
  const value = text.trim()
  if (value === '') return null
  if (A_MONTH.test(value)) return month(value)
  if (A_NUMBER.test(value)) return Number(value.replaceAll(',', ''))
  if (A_SHARE.test(value)) return share(Number(value.slice(0, -1)) / 100)
  return text
}

/** One rendered table as one sheet, headers and all, in the order they are drawn. */
export function sheetFromRows(name: string, rows: readonly (readonly string[])[], emptyBecause: string): Sheet {
  const [headers = [], ...body] = rows

  return {
    name,
    columns: headers,
    rows: body.map((line) => line.map(typed)),
    emptyBecause,
  }
}

/* ================================ the two sheets every end product carries */

/**
 * WHAT THE PERSON HOLDING THE FILE DECIDED, AND WHAT IT MOVED.
 *
 * On every workbook, not only on the ones that came out of an action. A list
 * table exported halfway through a session was counted through those decisions
 * — that is the whole claim of the session layer — so a file of that table with
 * no record of them in it would be a set of figures nobody could reproduce,
 * including the person who exported it an hour earlier.
 *
 * The estate arrives as an argument and is imported as a type only, so this
 * file counts nothing of its own. Same rule the action declarations follow, for
 * the same reason: a second count behind the session layer's back is how two
 * screens come to disagree.
 */
export function decisionsSheet(estate: Estate, period: Period): Sheet {
  const decided = estate.whatYouDecided(period)

  return {
    name: 'Decisions',
    columns: ['What was decided about', 'What you did', 'On what grounds', 'As at', 'Taken in'],
    rows: decided.acts.map((act): Cell[] => [
      act.what,
      act.said,
      /*
        Blank where nothing was recorded rather than a sentence standing in for
        one. An acceptance with nothing typed against it has no stated grounds,
        and a file that filled the gap would be cited later for something nobody
        said.
      */
      act.detail === '' ? null : act.detail,
      month(act.period),
      act.where,
    ]),
    emptyBecause:
      'Nothing has been decided in this session. Every figure in this workbook is the record exactly as it shipped, which is worth stating rather than leaving as an empty tab.',
  }
}

export function changedSheet(estate: Estate, period: Period): Sheet {
  const decided = estate.whatYouDecided(period)

  return {
    name: 'What changed',
    columns: ['Figure', 'Was', 'Now', 'Why it moved'],
    /*
      Both readings, as numbers. Counted twice over the same period rather than
      remembered — once from the record as it shipped and once through what was
      decided — which is exactly what the screen shows, and here it can be
      subtracted.
    */
    rows: decided.moved.map((row): Cell[] => [row.what, row.from, row.to, row.because]),
    emptyBecause:
      'No figure in the estate has moved. Either nothing was decided, or what was decided moves nothing — declining a proposal is a decision that changes no number, which is the one reading of it this environment refuses to blur.',
  }
}
