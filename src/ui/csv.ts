/**
 * A TABLE ON THE SCREEN, AS A FILE IN SOMEBODY'S WEEK.
 *
 * Export is not a nicety here and it is worth being blunt about why. The people
 * this environment is built for spend their working day in spreadsheets. A
 * finding they cannot take away is a finding that lasted as long as the
 * meeting; a finding they can paste into the model they were already building
 * is a finding that outlives the room. That is the whole of the argument, and
 * it is why the export is held to the same standard as the screen rather than
 * bolted on behind a menu.
 *
 * **It is read from the rendered table, and that is the design rather than a
 * shortcut.** The obvious alternative is for every screen to hand over a
 * function that turns one of its rows into fields — and every one of those is
 * a second rendering of the same row, which will agree with the first on the
 * day it is written and drift the first time a column is added to one of them.
 * In an environment whose entire claim is that the same figure counted twice
 * agrees, a file that quietly disagrees with the screen it came from is the
 * worst thing in this file's power to produce.
 *
 * Reading the DOM makes that impossible by construction. What is exported is
 * what is drawn: the same columns, the same rows, the same filter, the same
 * period, the same rounding. There is nothing to keep in step.
 */

/**
 * THE SEPARATOR THIS AUDIENCE'S OWN MACHINE USES.
 *
 * Excel takes the field separator from the machine's regional settings rather
 * than from the file, and under Dutch settings that is a semicolon — the comma
 * is the decimal mark there and cannot be the separator as well. So a
 * comma-separated file opens as a **single column** for exactly the people this
 * environment is built for, and it fails silently: the file opens, it looks
 * like a spreadsheet, and every row is one cell wide. That is what shipped
 * here, and it is repaired rather than argued about.
 *
 * A semicolon alone would only move the failure to the other machine. What
 * stops that is the line below.
 */
const SEPARATOR = ';'

/**
 * The separator, stated in the file instead of left to be guessed.
 *
 * Excel honours a first line of `sep=;` whatever the machine's regional
 * settings say, which is what makes one file open as columns on a Dutch laptop
 * and on an English one. Anything else that reads CSV — a script, a notebook,
 * a web spreadsheet — either honours it too or shows one extra row at the top,
 * which is a visible, harmless cost against a silent, damaging one.
 */
const DECLARATION = `sep=${SEPARATOR}`

/**
 * One field, quoted only where it has to be.
 *
 * RFC 4180: a field carrying the separator, a quote or a newline is wrapped,
 * and a quote inside it is doubled rather than escaped with a backslash. All
 * three are silent when wrong — the file still opens, and one row somewhere in
 * the middle is shifted a column to the right, which is the kind of error that
 * gets found in a board pack rather than in a review.
 *
 * A comma is ordinary text now and is deliberately not quoted: it is a decimal
 * mark to half this audience, and quoting every figure that carries one would
 * make a column of numbers a column of text.
 */
function field(value: string): string {
  if (!new RegExp(`["${SEPARATOR}\\n\\r]`).test(value)) return value
  return `"${value.replaceAll('"', '""')}"`
}

/**
 * Rows to a file, under the declaration.
 *
 * CRLF between rows, because that is what the standard says and what Excel on
 * a Windows machine expects; a lone newline is read correctly by most things
 * and by not quite all of them, and this file is going to somebody else's
 * laptop.
 *
 * An empty table is an empty file rather than a declaration standing over
 * nothing: a file holding one line that says how its absent columns would have
 * been separated is a file that opens as one stray cell.
 */
export function toCsv(rows: readonly (readonly string[])[]): string {
  if (rows.length === 0) return ''
  return [DECLARATION, ...rows.map((row) => row.map(field).join(SEPARATOR))].join('\r\n')
}

/**
 * The parts of a cell the stylesheet draws on their own line.
 *
 * Named rather than inferred, because inferring it would mean asking for a
 * computed style — and there is no layout in a test, so the rule would be right
 * in a browser and wrong everywhere it is checked. These three are `display:
 * block` in `app.css`; everything else inside a cell is inline, and inline text
 * is one value.
 */
const OWN_LINE = '.table__name, .table__sub, .table__hint'

/** The text of one cell, as a reader sees it. */
function cellText(cell: Element): string {
  const copy = cell.cloneNode(true) as HTMLElement

  /*
    Text drawn only for a screen reader comes out. It exists to say in words
    what a colour or a shape says in a picture — see the delivery strip in
    `views/EntityDrawer.tsx` — and in a spreadsheet, beside the thing it is
    describing, it would be the same fact twice.
  */
  for (const hidden of copy.querySelectorAll('.shell__sr-only')) hidden.remove()

  /*
    A cell with a name and a sub-line under it keeps the break. Run together,
    "Days past dueCredits · critical" is not a value anybody can sort, filter or
    look up; on two lines inside one cell it is exactly what the screen shows.

    The break goes where the *screen* breaks, which is the three classes the
    stylesheet draws as their own line — not at every child. A rule that split
    at every child turned `{Math.round(fraction * 100)}%` into "62" and "%" on
    two lines, because that renders as two text nodes: a column of text where a
    reader expected a number, in a file whose purpose is to be summed. Found in
    a browser, on the first export anybody would actually take.
  */
  const parts: string[] = []
  let inline = ''

  const flush = (): void => {
    const text = inline.trim().replace(/\s+/g, ' ')
    if (text !== '') parts.push(text)
    inline = ''
  }

  for (const node of copy.childNodes) {
    if (node instanceof Element && node.matches(OWN_LINE)) {
      flush()
      const text = (node.textContent ?? '').trim().replace(/\s+/g, ' ')
      if (text !== '') parts.push(text)
      continue
    }

    inline += node.textContent ?? ''
  }

  flush()
  return parts.join('\n')
}

/**
 * Every row of a rendered table, headers first, exactly as drawn.
 *
 * Named apart from the CSV because the workbook reads the same rows — and it
 * has to be the same reading, not a second one. Two functions walking one table
 * would agree on the day they were written and disagree the first time a column
 * grew a sub-line, and the two files a visitor took away from one screen would
 * then say different things.
 */
export function rowsFromTable(table: HTMLTableElement): string[][] {
  const rows: string[][] = []

  for (const line of table.querySelectorAll('thead tr, tbody tr')) {
    rows.push([...line.children].map(cellText))
  }

  return rows
}

export function csvFromTable(table: HTMLTableElement): string {
  return toCsv(rowsFromTable(table))
}

/**
 * A NAME THAT SAYS WHAT IT IS AND AS AT WHEN.
 *
 * Four files called `export.csv` in a downloads folder is four files nobody can
 * use a week later — and *as at when* is not decoration in this environment, it
 * is half the meaning: the same table at March 2023 and at June 2026 are
 * different tables, and a file that does not say which one it is is a figure
 * without a date on it.
 *
 * The filter goes in too, for the same reason. Somebody who narrowed to twelve
 * rows and sent the file on has sent a subset, and the person opening it has to
 * be able to see that from the name rather than by counting.
 */
export function asAtFilename(what: string, period: string, query?: string): string {
  return asAtFilenameOf(what, period, 'csv', query)
}

/**
 * The same rule for the artefacts that are not tables.
 *
 * The origin chain and the evidence pack leave as plain text rather than as
 * CSV, and that is right: they are documents somebody files and reads two years
 * later, not columns somebody sorts. What they must not have is a different
 * naming convention — a folder holding `origin-attribute-gross-carrying-amount-
 * 2026-06.txt` beside `attributes-in-the-estate-as-at-2026-06.csv` is two
 * products' worth of habits in one download folder.
 */
export function asAtFilenameOf(what: string, period: string, extension: string, query?: string): string {
  const slug = (text: string): string =>
    text
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')

  const filtered = query !== undefined && query.trim() !== '' ? `-matching-${slug(query).slice(0, 40)}` : ''
  return `${slug(what)}${filtered}-as-at-${period}.${extension}`.replace(/-+/g, '-')
}

/**
 * The file as a link's href.
 *
 * A data URL rather than an object URL, for the reason the session export
 * already gives: there is nothing to create and nothing to forget to revoke,
 * and a reader who wonders what would be downloaded can look at the href. The
 * tables here are hundreds of rows rather than hundreds of thousands, which is
 * well inside what a data URL carries comfortably.
 */
export function asDownload(csv: string): string {
  /*
    A byte-order mark, and it is not superstition. Excel on Windows reads a CSV
    as the system code page unless one is present, so every "·" in a sub-line,
    every "—" in a note and every accented counterparty name arrives as mojibake
    — in a file whose whole purpose is to be opened in Excel on Windows.
  */
  return `data:text/csv;charset=utf-8,${encodeURIComponent(`﻿${csv}`)}`
}
