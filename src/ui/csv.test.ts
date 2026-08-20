import { asAtFilename, csvFromTable, toCsv } from './csv'

/**
 * EXPORT IS HOW THIS MATERIAL GETS INTO SOMEBODY'S WEEK.
 *
 * These are people who live in spreadsheets. A finding they cannot take away
 * is a finding that lasted as long as the meeting — and the difference between
 * an environment somebody remembers and one somebody *uses* is whether the
 * table on the screen can become a column in a model they were already
 * building.
 *
 * So the export is held to three things, and each of them is a way it has
 * failed elsewhere:
 *
 * **It is what is on screen, filters and all.** An export that quietly returns
 * the unfiltered set hands somebody two hundred rows when they asked for the
 * twelve they had narrowed to, and they will not notice until the number in
 * their model is wrong. This one is read from the rendered table, so it cannot
 * disagree with the screen — there is nothing to keep in step.
 *
 * **It is readable by the thing that will open it.** Excel, on a Dutch or a UK
 * machine. That means CRLF between rows, quoted fields, and a quote doubled
 * rather than escaped with a backslash — the three places a hand-rolled CSV
 * writer goes wrong, and all three are silent: the file opens, and one row in
 * nine hundred is shifted a column to the right.
 *
 * **The filename says what it is and as at when.** A folder of four files
 * called export.csv is a folder nobody can use a week later.
 */

/** A table built from cells rather than from a string of markup. */
function tableOf(headers: string[], rows: (string | Node)[][]): HTMLTableElement {
  const table = document.createElement('table')

  const head = table.createTHead().insertRow()
  for (const header of headers) {
    const cell = document.createElement('th')
    cell.scope = 'col'
    cell.textContent = header
    head.append(cell)
  }

  const body = table.createTBody()
  for (const row of rows) {
    const line = body.insertRow()
    for (const value of row) {
      const cell = line.insertCell()
      if (typeof value === 'string') cell.textContent = value
      else cell.append(value)
    }
  }

  return table
}

/** One element with text in it, for the cells that hold more than a string. */
function span(className: string, text: string): HTMLElement {
  const element = document.createElement(className === 'button' ? 'button' : 'span')
  if (className !== 'button') element.className = className
  element.textContent = text
  return element
}

/**
 * TWO SPREADSHEETS, READING ONE FILE.
 *
 * Excel picks the field separator from the machine's regional settings, not
 * from the file: a comma on an English-language machine, a semicolon on a Dutch
 * one — because in Dutch the comma is the decimal mark and cannot be the
 * separator as well. So a comma-separated file opens as a single column for
 * exactly the audience this product is built for, and the failure is silent:
 * the file opens, it looks like a spreadsheet, and every row is one cell wide.
 *
 * The one thing both honour is the `sep=` line, which states the separator in
 * the file rather than leaving it to be guessed. These two functions are the
 * two readers, written the way each of them behaves, and the file has to come
 * out as the same columns through both.
 */
function excelIn(convention: 'nl' | 'en', file: string): string[][] {
  const lines = file.replace(/^﻿/, '').split('\r\n')

  /* Both honour the directive, which is the whole reason it is there. */
  const declared = lines[0]?.startsWith('sep=') === true ? lines[0]!.slice('sep='.length) : null
  const separator = declared ?? (convention === 'nl' ? ';' : ',')
  const rows = declared === null ? lines : lines.slice(1)

  return rows.map((line) => {
    const cells: string[] = []
    let cell = ''
    let quoted = false

    for (let at = 0; at < line.length; at += 1) {
      const character = line[at]!

      if (quoted) {
        if (character !== '"') cell += character
        else if (line[at + 1] === '"') {
          cell += '"'
          at += 1
        } else quoted = false
        continue
      }

      if (character === '"') quoted = true
      else if (character === separator) {
        cells.push(cell)
        cell = ''
      } else cell += character
    }

    cells.push(cell)
    return cells
  })
}

describe('toCsv', () => {
  test('writes a row per line, with CRLF, which is what a spreadsheet expects', () => {
    expect(toCsv([['a', 'b'], ['c', 'd']])).toBe('sep=;\r\na;b\r\nc;d')
  })

  /**
   * THE SEPARATOR THE AUDIENCE'S OWN MACHINE USES, STATED IN THE FILE.
   *
   * This file used a comma and declared nothing, which under Dutch regional
   * settings opens as one column — for the people it was built for, every time.
   * The semicolon is what their Excel splits on; the `sep=` line is what stops
   * that choice breaking the file for everybody else.
   */
  test('opens as columns under both regional conventions', () => {
    const file = toCsv([
      ['Attribute', 'Coverage', 'Reports'],
      ['Days past due', '71%', '9'],
    ])

    for (const convention of ['nl', 'en'] as const) {
      expect(excelIn(convention, file)).toEqual([
        ['Attribute', 'Coverage', 'Reports'],
        ['Days past due', '71%', '9'],
      ])
    }
  })

  /** A comma is ordinary text now — a decimal mark, a list — and must not split a row. */
  test('a comma inside a value stays inside it, under both conventions', () => {
    const file = toCsv([['Amount'], ['1.234,56']])

    for (const convention of ['nl', 'en'] as const) {
      expect(excelIn(convention, file)).toEqual([['Amount'], ['1.234,56']])
    }
  })

  test('quotes a field carrying the separator, a quote or a newline, and nothing else', () => {
    expect(toCsv([['plain', 'has; separator', 'has "quote"', 'has\nnewline']])).toBe(
      'sep=;\r\nplain;"has; separator";"has ""quote""";"has\nnewline"',
    )
  })

  /** A stray quote is what makes a spreadsheet read the rest of a row as one field. */
  test('doubles a quote rather than escaping it', () => {
    expect(toCsv([['“a” said "b"']])).toBe('sep=;\r\n"“a” said ""b"""')
  })

  test('an empty table is an empty file rather than a directive over nothing', () => {
    expect(toCsv([])).toBe('')
  })
})

describe('csvFromTable', () => {
  test('takes the headers and the rows exactly as they are drawn', () => {
    const drawn = tableOf(
      ['Attribute', 'Coverage'],
      [
        ['Days past due', '71%'],
        ['Gross carrying amount', '66%'],
      ],
    )

    expect(csvFromTable(drawn)).toBe('sep=;\r\nAttribute;Coverage\r\nDays past due;71%\r\nGross carrying amount;66%')
  })

  /**
   * The sub-line under a name is on the screen, so it is in the file — but on
   * its own line inside the cell rather than run into the name, because
   * "Days past dueCredits · critical" is not a value anybody can sort on.
   */
  test('keeps a cell’s second line as a second line rather than running it together', () => {
    const name = document.createDocumentFragment()
    name.append(span('button', 'Days past due'), span('table__sub', 'Credits · critical'))

    expect(csvFromTable(tableOf(['Attribute'], [[name]]))).toBe('sep=;\r\nAttribute\r\n"Days past due\nCredits · critical"')
  })

  /**
   * Text drawn only for a screen reader is not on the screen, and it is not in
   * the file either: it exists to say in words what a colour says in a picture,
   * and in a spreadsheet it would be the same thing said twice.
   */
  test('leaves out text drawn only for a screen reader', () => {
    const cell = document.createDocumentFragment()
    cell.append(document.createTextNode('Jan 2023'), span('shell__sr-only', ' — 2 days late'))

    expect(csvFromTable(tableOf(['Month'], [[cell]]))).toBe('sep=;\r\nMonth\r\nJan 2023')
  })

  /**
   * A VALUE SPLIT ACROSS TWO TEXT NODES IS STILL ONE VALUE.
   *
   * `{Math.round(fraction * 100)}%` renders as two text nodes — "62" and "%" —
   * and a rule that started a new line at every child put "62\n%" in the cell.
   * A column of those is a column of text where a reader expected a number, in
   * a file whose whole purpose is to be summed. Found in a browser, on the
   * first export anybody would actually take.
   *
   * The break belongs between the *lines the screen draws*, which in this
   * design system is a name and the sub-line under it — both of them block
   * elements with names the stylesheet knows. Everything else in a cell is
   * inline, and inline text is one value.
   */
  test('keeps a value split across text nodes as one value', () => {
    const cell = document.createDocumentFragment()
    cell.append(document.createTextNode('62'), document.createTextNode('%'))

    expect(csvFromTable(tableOf(['Coverage'], [[cell]]))).toBe('sep=;\r\nCoverage\r\n62%')
  })

  test('keeps an inline marker beside the value it qualifies', () => {
    const cell = document.createDocumentFragment()
    cell.append(document.createTextNode('0 '), span('table__none', 'asked for by nobody'))

    expect(csvFromTable(tableOf(['Requested by'], [[cell]]))).toBe('sep=;\r\nRequested by\r\n0 asked for by nobody')
  })

  test('an empty table body exports its headers and nothing else', () => {
    expect(csvFromTable(tableOf(['Attribute'], []))).toBe('sep=;\r\nAttribute')
  })
})

describe('asAtFilename', () => {
  test('says what it is and as at when', () => {
    expect(asAtFilename('Attributes in the estate', '2026-06')).toBe('attributes-in-the-estate-as-at-2026-06.csv')
  })

  /** And what it was filtered to, because a filtered export that does not say so is a wrong total. */
  test('says what it was filtered to, where it was', () => {
    expect(asAtFilename('Attributes in the estate', '2026-06', 'collateral value')).toBe(
      'attributes-in-the-estate-matching-collateral-value-as-at-2026-06.csv',
    )
  })

  test('makes a name a file system will actually accept', () => {
    expect(asAtFilename('What the checks found this period', '2024-03', 'A/B "test" · 50%')).toBe(
      'what-the-checks-found-this-period-matching-a-b-test-50-as-at-2024-03.csv',
    )
  })

  test('does not let a long query run away with the name', () => {
    const name = asAtFilename('Rules', '2026-06', 'a'.repeat(200))
    expect(name.length).toBeLessThan(120)
    expect(name.endsWith('-as-at-2026-06.csv')).toBe(true)
  })
})
