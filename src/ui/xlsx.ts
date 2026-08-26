import { strToU8, zipSync } from 'fflate'
import { isMonth, isShare, type Cell, type Sheet, type Workbook } from './workbook'

/**
 * A WORKBOOK, WRITTEN OUT AS THE ZIP OF XML IT ACTUALLY IS.
 *
 * **Why this is hand-written.** The sheets this environment produces are flat
 * tables with a header row. A spreadsheet library that can do pivot tables,
 * charts, formulas and conditional formatting is several hundred kilobytes of
 * bundle and a large surface in an audit, in exchange for exactly none of the
 * things it is good at. What is genuinely wanted from the format is narrow and
 * short: typed numbers, real dates, a bold header row, and a file every
 * spreadsheet on every machine opens. That is this file.
 *
 * The one dependency is a zip, because an OOXML package is a zip and writing a
 * deflate stream is not the sort of thing to hand-roll. `fflate` is the minimal
 * one — no dependencies of its own — and only `zipSync` and `strToU8` are
 * reached for, so what ships is the deflate path and nothing else.
 *
 * **Inline strings rather than a shared-string table.** A shared table is the
 * space optimisation for a sheet with a hundred thousand repeated values; these
 * sheets carry a few hundred rows of prose that repeats hardly at all, and the
 * table would buy nothing while adding a second part that has to stay in step
 * with every sheet. One less thing that can be inconsistent.
 */

/* ============================================================ the small parts */

/**
 * Control characters are not legal in XML at all, and one arriving from a
 * pasted value would make the whole workbook refuse to open rather than make
 * one cell look odd. Dropped, because there is nothing a spreadsheet could do
 * with them either.
 */
const NOT_XML = /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g

function escaped(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll(NOT_XML, '')
}

/** A1, B1 … Z1, AA1. Written out rather than assumed, because a sheet can exceed twenty-six columns. */
function columnLetter(index: number): string {
  let letter = ''
  let remaining = index

  do {
    letter = String.fromCharCode(65 + (remaining % 26)) + letter
    remaining = Math.floor(remaining / 26) - 1
  } while (remaining >= 0)

  return letter
}

/**
 * THE DAY EXCEL COUNTS FROM.
 *
 * The 1900 date system counts 1 January 1900 as day 1 and carries a famous
 * off-by-one: it believes 1900 was a leap year. Counting from 30 December 1899
 * absorbs that, which is why every implementation of this uses that date — and
 * why it is written down here rather than left standing as a magic number.
 */
const EPOCH = Date.UTC(1899, 11, 30)
const A_DAY = 86_400_000

function serialOf(date: Date): number {
  /* Whole days for a month, a fraction of a day for a moment. To the second. */
  return Math.round(((date.getTime() - EPOCH) / A_DAY) * A_DAY) / A_DAY
}

/** A reporting month as the first of that month, which is what makes one month sort after another. */
function monthSerial(period: string): number {
  const [year = '1970', month = '01'] = period.split('-')
  return serialOf(new Date(Date.UTC(Number(year), Number(month) - 1, 1)))
}

/* ------------------------------------------------------------------- styles */

/** The four the sheets use. Nothing beyond a bold header row and readable numbers. */
const HEADER_STYLE = 1
const MONTH_STYLE = 2
const MOMENT_STYLE = 3
const SHARE_STYLE = 4

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="mmm yyyy"/><numFmt numFmtId="165" formatCode="yyyy-mm-dd hh:mm"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="9" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`

/* -------------------------------------------------------------- a sheet's XML */

function cellXml(reference: string, value: Cell, header: boolean): string {
  const style = header ? ` s="${HEADER_STYLE}"` : ''

  if (value === null || value === '') return `<c r="${reference}"${style}/>`
  if (typeof value === 'number') return `<c r="${reference}"${style}><v>${value}</v></c>`
  if (isMonth(value)) return `<c r="${reference}" s="${MONTH_STYLE}"><v>${monthSerial(value.month)}</v></c>`
  if (isShare(value)) return `<c r="${reference}" s="${SHARE_STYLE}"><v>${value.share}</v></c>`
  if (value instanceof Date) return `<c r="${reference}" s="${MOMENT_STYLE}"><v>${serialOf(value)}</v></c>`

  return `<c r="${reference}"${style} t="inlineStr"><is><t>${escaped(value)}</t></is></c>`
}

function rowXml(cells: readonly Cell[], line: number, header: boolean): string {
  const written = cells.map((value, column) => cellXml(`${columnLetter(column)}${line}`, value, header)).join('')
  return `<row r="${line}">${written}</row>`
}

function sheetXml(sheet: Sheet): string {
  /*
    A sheet with nothing in it says why in its first row rather than opening as
    an empty tab. An empty tab in a file somebody has taken into a meeting reads
    as a bug in the export — which is the one thing it must never look like when
    what it actually means is that the estate had nothing to report.
  */
  const body: readonly (readonly Cell[])[] =
    sheet.rows.length === 0 && sheet.emptyBecause !== undefined ? [[sheet.emptyBecause]] : sheet.rows

  const lines = [rowXml(sheet.columns, 1, true), ...body.map((cells, index) => rowXml(cells, index + 2, false))]

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${lines.join('')}</sheetData></worksheet>`
}

/* ------------------------------------------------------------- the tab names */

/** What a spreadsheet refuses in a tab name — and it refuses the whole file for it. */
const ILLEGAL = /[[\]:*?/\\]/g
const LONGEST = 31

/**
 * A NAME THE FILE WILL ACTUALLY OPEN UNDER.
 *
 * A sheet named after an agent's own title is going to run past thirty-one
 * characters and may well carry a slash. Excel does not truncate it and it does
 * not warn: it declines to open the workbook. So the cut happens here, in one
 * place — and duplicates that fall out of the cut are numbered, because two
 * agents whose titles share their first thirty-one characters would otherwise
 * collapse into one tab and silently lose a whole agent's answer.
 *
 * Exported so a declaration can be held to what this does to it. A table that
 * names the population it belongs to becomes a tab under that name, and a name
 * this cuts arrives in the file chopped mid-word — which on the three artefacts
 * is the name of the artefact itself. `situations.test.ts` asks this function
 * rather than restating the rule, because a second statement of what a
 * spreadsheet accepts is a second thing to keep right.
 */
export function tabNames(sheets: readonly Sheet[]): string[] {
  const taken = new Set<string>()

  return sheets.map((sheet) => {
    const cut = sheet.name.replaceAll(ILLEGAL, ' ').trim().slice(0, LONGEST).trim() || 'Sheet'
    if (!taken.has(cut)) {
      taken.add(cut)
      return cut
    }

    let next = 2
    while (taken.has(`${cut.slice(0, LONGEST - 3)} ${next}`)) next += 1

    const numbered = `${cut.slice(0, LONGEST - 3)} ${next}`
    taken.add(numbered)
    return numbered
  })
}

/* =================================================================== the file */

export function toXlsx(workbook: Workbook): Uint8Array {
  const sheets = workbook.sheets
  const names = tabNames(sheets)

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets
    .map(
      (_sheet, index) =>
        `<Override PartName="/xl/worksheets/sheet${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
    )
    .join('')}</Types>`

  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`

  const book = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${names
    .map((name, index) => `<sheet name="${escaped(name)}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`)
    .join('')}</sheets></workbook>`

  const bookRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets
    .map(
      (_sheet, index) =>
        `<Relationship Id="rId${index + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${index + 1}.xml"/>`,
    )
    .join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`

  const parts: Record<string, Uint8Array> = {
    '[Content_Types].xml': strToU8(contentTypes),
    '_rels/.rels': strToU8(rootRels),
    'xl/workbook.xml': strToU8(book),
    'xl/_rels/workbook.xml.rels': strToU8(bookRels),
    'xl/styles.xml': strToU8(STYLES),
  }

  sheets.forEach((sheet, index) => {
    parts[`xl/worksheets/sheet${index + 1}.xml`] = strToU8(sheetXml(sheet))
  })

  /*
    One fixed timestamp on every entry rather than the clock. A zip that
    differed byte for byte between two exports of one answer would make the
    property this environment cares most about — ask it twice and get the same
    answer — untestable at the one place a person actually takes the answer
    away. The date itself carries no meaning and could not: the zip format holds
    entry times in a DOS field that only reaches from 1980, so this is its floor
    rather than a claim about when anything happened. When the file was taken
    away is on the cover, where a reader can see it.
  */
  return zipSync(parts, { level: 6, mtime: Date.UTC(1980, 0, 1) })
}

/**
 * The workbook as a link's href.
 *
 * A data URL, for the reason the CSV export already gives: there is nothing to
 * create and nothing to forget to revoke. Encoded in chunks, because spreading
 * a few hundred kilobytes into `String.fromCharCode` as arguments overflows the
 * call stack — on a large export, in a browser, which is exactly where it would
 * not be caught.
 */
export function asXlsxDownload(bytes: Uint8Array): string {
  const CHUNK = 8192
  let binary = ''

  for (let at = 0; at < bytes.length; at += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(at, at + CHUNK))
  }

  return `data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64,${btoa(binary)}`
}
