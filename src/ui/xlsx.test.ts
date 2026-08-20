import { strFromU8, unzipSync } from 'fflate'
import { toXlsx, asXlsxDownload } from './xlsx'
import { month, type Sheet } from './workbook'

/**
 * A WORKBOOK IS AN ARTEFACT SOMEBODY TAKES INTO A MEETING. A CSV IS NOT.
 *
 * The people this is built for spend their day in spreadsheets, and what they
 * do with a finding is put it in front of somebody else. A comma file carries
 * the rows and loses everything that made them worth anything: which question
 * was asked, what was supplied, which clause it rested on, which agent said
 * what, and that the whole thing is synthetic. Four kinds of sheet carry all of
 * it.
 *
 * **These tests open the file rather than reading the writer's own opinion of
 * it.** An XLSX is a zip of XML, so the zip is unzipped, the parts are read,
 * and the assertions are made against what a spreadsheet would actually find:
 * the sheets it declares, the type of each cell, and the number format on a
 * date. A test that checked the writer's intermediate structures would pass on
 * a file no spreadsheet could open.
 */

/** The parts of the workbook, as a spreadsheet would find them. */
function partsOf(bytes: Uint8Array): Record<string, string> {
  const unzipped = unzipSync(bytes)
  return Object.fromEntries(Object.entries(unzipped).map(([name, data]) => [name, strFromU8(data)]))
}

const COVER: Sheet = {
  name: 'Cover',
  columns: ['What', 'Detail'],
  rows: [
    ['The question asked', 'Where should this come from?'],
    ['Read as at', month('2026-06')],
  ],
}

const ROWS: Sheet = {
  name: 'What the availability agent saw',
  columns: ['Attribute', 'Records', 'Since'],
  rows: [
    ['Days past due', 184213, month('2023-01')],
    ['Collateral value at reporting date', 0, null],
  ],
}

describe('the file a spreadsheet opens', () => {
  test('is a zip carrying the parts a workbook is made of', () => {
    const parts = partsOf(toXlsx({ sheets: [COVER] }))

    expect(Object.keys(parts).sort()).toEqual([
      '[Content_Types].xml',
      '_rels/.rels',
      'xl/_rels/workbook.xml.rels',
      'xl/styles.xml',
      'xl/workbook.xml',
      'xl/worksheets/sheet1.xml',
    ])
  })

  test('holds one sheet per sheet declared, named as declared', () => {
    const parts = partsOf(toXlsx({ sheets: [COVER, ROWS] }))

    expect(parts['xl/workbook.xml']).toContain('name="Cover"')
    expect(parts['xl/workbook.xml']).toContain('name="What the availability agent saw"')
    expect(parts['xl/worksheets/sheet2.xml']).toBeDefined()
    expect(parts['xl/worksheets/sheet3.xml']).toBeUndefined()
  })

  /**
   * Excel refuses a workbook whose tab name is over thirty-one characters or
   * carries one of six punctuation marks, and it refuses it by declining to
   * open the file at all rather than by fixing the name. A sheet named after an
   * agent's own title is going to be long, so the name is cut here — visibly,
   * in one place — rather than the file being unopenable in the room.
   */
  test('cuts a tab name to something a spreadsheet will actually accept', () => {
    const parts = partsOf(
      toXlsx({
        sheets: [{ ...COVER, name: 'Where it genuinely originates / and what the paperwork says' }],
      }),
    )

    const named = /name="([^"]*)"/.exec(parts['xl/workbook.xml'] ?? '')?.[1] ?? ''
    expect(named.length).toBeLessThanOrEqual(31)
    expect(named).not.toContain('/')
  })

  test('two sheets that would cut to the same name are still two tabs', () => {
    const long = 'The availability and readiness agent, reading '
    const parts = partsOf(
      toXlsx({ sheets: [{ ...COVER, name: `${long}one` }, { ...COVER, name: `${long}two` }] }),
    )

    const names = [...(parts['xl/workbook.xml'] ?? '').matchAll(/name="([^"]*)"/g)].map((match) => match[1])
    expect(new Set(names).size).toBe(2)
  })
})

describe('what is in the cells', () => {
  test('a number is a number rather than a string of digits', () => {
    const sheet = partsOf(toXlsx({ sheets: [ROWS] }))['xl/worksheets/sheet1.xml'] ?? ''

    /* No inline-string type on the cell, and the value written bare, which is what makes it summable. */
    expect(sheet).toContain('<c r="B2"><v>184213</v></c>')
    expect(sheet).toContain('<c r="B3"><v>0</v></c>')
  })

  /**
   * A NOUGHT IS A NOUGHT AND A BLANK IS A BLANK.
   *
   * They mean opposite things in this estate — nothing arrived, against nobody
   * has established whether anything arrived — and a writer that turned the
   * second into the first would put a defensible-looking zero in a column
   * somebody sums.
   */
  test('a blank is left blank rather than turned into a nought', () => {
    const sheet = partsOf(toXlsx({ sheets: [ROWS] }))['xl/worksheets/sheet1.xml'] ?? ''
    expect(sheet).toContain('<c r="C3"/>')
  })

  test('a month is a real date, on a style that says how to show it', () => {
    const parts = partsOf(toXlsx({ sheets: [ROWS] }))
    const sheet = parts['xl/worksheets/sheet1.xml'] ?? ''

    /* 1 January 2023 in the 1900 date system Excel counts in. */
    expect(sheet).toContain('<c r="C2" s="2"><v>44927</v></c>')
    expect(parts['xl/styles.xml']).toContain('formatCode="mmm yyyy"')
  })

  test('text is written as text, escaped so the file stays well formed', () => {
    const sheet =
      partsOf(toXlsx({ sheets: [{ name: 'X', columns: ['A'], rows: [['fewer < more & "quoted"']] }] }))[
        'xl/worksheets/sheet1.xml'
      ] ?? ''

    expect(sheet).toContain('<is><t>fewer &lt; more &amp; &quot;quoted&quot;</t></is>')
    expect(sheet).not.toContain('& "')
  })

  test('the header row is bold, and nothing else is styled', () => {
    const sheet = partsOf(toXlsx({ sheets: [ROWS] }))['xl/worksheets/sheet1.xml'] ?? ''

    expect(sheet).toContain('<c r="A1" s="1" t="inlineStr"><is><t>Attribute</t></is></c>')
    expect(sheet).toContain('<c r="A2" t="inlineStr"><is><t>Days past due</t></is></c>')
  })

  /** A sheet with no rows says why rather than opening as an empty tab. */
  test('a sheet with nothing in it says why in its first cell', () => {
    const sheet =
      partsOf(
        toXlsx({
          sheets: [{ name: 'Decisions', columns: ['What'], rows: [], emptyBecause: 'Nothing was decided.' }],
        }),
      )['xl/worksheets/sheet1.xml'] ?? ''

    expect(sheet).toContain('Nothing was decided.')
  })
})

describe('the file as something a link can fetch', () => {
  test('is a data URL a spreadsheet will be handed', () => {
    const href = asXlsxDownload(toXlsx({ sheets: [COVER] }))

    expect(href.startsWith('data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64,')).toBe(true)

    /* And it survives the round trip, which is the only thing that matters about the encoding. */
    const encoded = href.slice(href.indexOf(',') + 1)
    const decoded = Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0))
    expect(partsOf(decoded)['xl/workbook.xml']).toContain('name="Cover"')
  })
})
