import { useState, type RefObject } from 'react'
import { asAtFilenameOf, asDownload, csvFromTable, rowsFromTable } from './csv'
import { asXlsxDownload, toXlsx } from './xlsx'
import {
  changedSheet,
  coverSheet,
  decisionsSheet,
  sheetFromRows,
  type Sheet,
  type Workbook,
} from './workbook'
import { useEstate } from './SessionContext'
import type { Period } from '../model/periods'
import { versionContext } from '../model/versionContext'

/**
 * TAKE THIS AWAY — AS COLUMNS, OR AS SOMETHING YOU CAN WALK INTO A MEETING WITH.
 *
 * Export is not a nicety here and it is worth being blunt about why. The people
 * this environment is built for spend their working day in spreadsheets. A
 * finding they cannot take away is a finding that lasted as long as the
 * meeting; a finding they can paste into the model they were already building
 * is a finding that outlives the room.
 *
 * **Two files, because they are two different acts.** The CSV is a paste into
 * something somebody is already writing — the rows, the filter, nothing else.
 * The workbook is the artefact: a cover saying what was asked, on what grounds,
 * at which month and that all of it is synthetic; the rows with their numbers
 * as numbers and their months as dates; what was decided in this session; and
 * what those decisions moved. One of those gets forwarded to a colleague and
 * survives being read a year later. The other one does not.
 *
 * **Both are built when the pointer arrives, not on every render.** A data URL
 * has to exist before the click, so the href cannot be computed inside the
 * handler — and building a workbook of two hundred rows on every keystroke in
 * the search box would put the export in the path of the interaction this
 * environment performs most.
 *
 * It reads the rendered table rather than the data behind it — see `csv.ts` for
 * why that is the design rather than a shortcut — and the workbook reads the
 * *same* rows through the same function, so the two files cannot disagree with
 * each other or with the screen.
 */

/** Who is holding the file. There is no account behind this environment, so it says so. */
const RAN_BY = 'A visitor to this environment, working through a shared link. There is no account behind it and no name to record.'

export function Export({
  table,
  build: buildCsv,
  sheets: buildSheets,
  what,
  question,
  supplied,
  period,
  query,
  rows,
  label,
}: {
  /**
   * The table as it is drawn. Exported exactly as it stands, filter and all.
   *
   * Optional only because some of what a reader takes away is not a table: a
   * lineage chain is a drawing, an action's answer is one block per agent. Those
   * hand over their own rows instead, through `build` and `sheets`.
   */
  table?: RefObject<HTMLTableElement | null>
  /** For a caller whose answer is not a table: the comma file, built its own way. */
  build?: () => string
  /**
   * And the same answer as sheets — one per agent, where there are agents.
   *
   * Where it is absent the workbook holds the rendered table as its one data
   * sheet, which is right for a list: there is one population and it is drawn
   * once.
   */
  sheets?: () => Sheet[]
  /** What the file is a list of. Becomes the first half of its name. */
  what: string
  /** The question this answers, for the cover. Falls back to what the file is a list of. */
  question?: string
  /** What the person supplied, and the grounds under it. Cover lines. */
  supplied?: () => { what: string; detail: string }[]
  /** The month every figure in it was counted at. Becomes the second half of the name. */
  period: Period
  /** What the table was narrowed to, where it was narrowed. */
  query?: string
  /** How many rows are on screen, so the control says what it would carry. */
  rows: number
  /** What the CSV control is called, where "Export as CSV" is not what it is. */
  label?: string
}) {
  const estate = useEstate()

  /*
    Built once and kept, and thrown away whenever the table underneath changes —
    which is what the row count and the filter below amount to: any change to
    either re-renders this component with a different `rows` or `query`, and the
    stale href is dropped rather than handed to somebody as if it were current.
    An export that quietly carried last month's figures under this month's
    filename would be the worst file this environment could put in somebody's
    hands.
  */
  const [built, setBuilt] = useState<{ for: string; csv: string | null; workbook: string | null }>({
    for: '',
    csv: null,
    workbook: null,
  })

  const now = `${period}:${query ?? ''}:${rows}`
  const filtered = query !== undefined && query.trim() !== ''

  function csvHref(): string | null {
    if (built.for === now && built.csv !== null) return built.csv

    const file = buildCsv !== undefined ? buildCsv() : table?.current ? csvFromTable(table.current) : null
    if (file === null) return null

    const href = asDownload(file)
    setBuilt((current) => ({ for: now, csv: href, workbook: current.for === now ? current.workbook : null }))
    return href
  }

  function workbookHref(): string | null {
    if (built.for === now && built.workbook !== null) return built.workbook

    /*
      The data sheets: what the caller declared, or the table as drawn. A caller
      with neither has nothing to put in a workbook, and offering an empty one
      would be worse than offering none.
    */
    const data =
      buildSheets !== undefined
        ? buildSheets()
        : table?.current
          ? [sheetFromRows(what, rowsFromTable(table.current), 'Nothing is in this table at this month.')]
          : null

    if (data === null) return null

    const workbook: Workbook = {
      sheets: [
        coverSheet({
          question: question ?? what,
          /*
            The month is not a cover line of its own any more: it is the
            *reference date* inside the version context, where §8 puts it and
            where a reader looking for the five lines around it will find it. A
            second "counted as at" beside it would be the same fact twice, and
            the one that mattered would be the one nobody read.
          */
          version: versionContext(period),
          supplied: [
            ...(supplied?.() ?? []),
            ...(filtered ? [{ what: 'Narrowed to', detail: `Rows matching “${query!.trim()}”` }] : []),
            { what: 'Rows in this file', detail: `${rows}` },
          ],
          ranBy: RAN_BY,
          ranAt: new Date(),
        }),
        ...data,
        decisionsSheet(estate, period),
        changedSheet(estate, period),
      ],
    }

    const href = asXlsxDownload(toXlsx(workbook))
    setBuilt((current) => ({ for: now, csv: current.for === now ? current.csv : null, workbook: href }))
    return href
  }

  const csvReady = built.for === now && built.csv !== null ? built.csv : '#'
  const workbookReady = built.for === now && built.workbook !== null ? built.workbook : '#'

  return (
    <span className="list__exports">
      <a
        className="list__export"
        data-testid="export-csv"
        download={asAtFilenameOf(what, period, 'csv', query)}
        href={csvReady}
        onMouseEnter={csvHref}
        onFocus={csvHref}
        /*
          And on the click itself, written straight onto the element rather than
          through state. A click that arrived without a hover first — a keyboard
          Enter, a click faster than the pointer event, a click on a touch screen
          — would otherwise follow the href that was there a moment ago, which is
          "#": the reader presses export and the page does nothing.
        */
        onClick={(event) => {
          const file = csvHref()
          if (file !== null) event.currentTarget.href = file
        }}
        /*
          Named for what the file will hold rather than "Export", because the one
          thing somebody needs to know before clicking is whether it is the twelve
          rows they narrowed to or the two hundred they started with.
        */
        aria-label={`Export ${rows} ${rows === 1 ? 'row' : 'rows'}${
          filtered ? ` matching “${query!.trim()}”` : ''
        } as at ${period}, as CSV`}
      >
        {label ?? `Export ${filtered ? `these ${rows}` : 'as CSV'}`}
      </a>

      <a
        className="list__export"
        data-testid="export-xlsx"
        download={asAtFilenameOf(what, period, 'xlsx', query)}
        href={workbookReady}
        onMouseEnter={workbookHref}
        onFocus={workbookHref}
        onClick={(event) => {
          const file = workbookHref()
          if (file !== null) event.currentTarget.href = file
        }}
        aria-label={`Export ${rows} ${rows === 1 ? 'row' : 'rows'}${
          filtered ? ` matching “${query!.trim()}”` : ''
        } as at ${period}, as a workbook with its cover, decisions and what changed`}
      >
        Export as a workbook
      </a>
    </span>
  )
}
