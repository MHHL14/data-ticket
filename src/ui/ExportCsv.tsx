import { useState, type RefObject } from 'react'
import { asAtFilename, asDownload, csvFromTable } from './csv'

/**
 * TAKE THIS TABLE AWAY.
 *
 * A link rather than a button, because what it does is fetch a file and that is
 * what a link is for: it carries a filename, it opens in a new tab where a
 * browser prefers to, and a reader can see what would be downloaded before
 * clicking it.
 *
 * **The file is built when the pointer arrives, not on every render.** A data
 * URL has to exist before the click, so the href cannot be computed inside the
 * handler — and building a CSV of two hundred rows on every keystroke in the
 * search box would put the export in the path of the one interaction this
 * environment does most. Building it on hover and on focus puts it there in
 * time, once, for the reader who is actually going to use it.
 *
 * It reads the rendered table rather than the data behind it — see `csv.ts` for
 * why that is the design rather than a shortcut.
 */
export function ExportCsv({
  table,
  build: buildFile,
  what,
  period,
  query,
  rows,
  label,
}: {
  /**
   * The table as it is drawn. Exported exactly as it stands, filter and all.
   *
   * Optional only because one thing in this environment that a reader takes
   * away is not a table: the lineage chain is a drawing, and its file is built
   * from the nodes and edges the picture is built from. Everything else hands
   * over its table and nothing else, because reading the DOM is what makes the
   * file and the screen unable to disagree.
   */
  table?: RefObject<HTMLTableElement | null>
  /** For the one caller whose answer is not a table. Exactly one of the two is given. */
  build?: () => string
  /** What the file is a list of. Becomes the first half of its name. */
  what: string
  /** The month every figure in it was counted at. Becomes the second half. */
  period: string
  /** What the table was narrowed to, where it was narrowed. */
  query?: string
  /** How many rows are on screen, so the control says what it would carry. */
  rows: number
  /** What the control is called, where "Export as CSV" is not what it is. */
  label?: string
}) {
  const [href, setHref] = useState<string | null>(null)

  /*
    Built once and kept, and thrown away whenever the table underneath changes —
    which is what the row count and the filter in the dependency-free `build`
    below amount to: any change to either re-renders this component with a
    different `rows` or `query`, and the stale href is dropped rather than
    handed to somebody as if it were current. An export that quietly carried
    last month's figures under this month's filename would be the worst file
    this environment could put in somebody's hands.
  */
  const [builtFor, setBuiltFor] = useState<string | null>(null)
  const now = `${period}:${query ?? ''}:${rows}`

  /**
   * The file, ready before the click.
   *
   * A link needs its href *before* the browser follows it, so this cannot live
   * in the click handler alone — and building it on every render would put an
   * encode of two hundred rows in the path of every keystroke in the search
   * box, which is the interaction this environment performs most.
   *
   * Hover and focus cover every way a person reaches a link. `build` returns
   * the file as well as storing it so the click can use it *now* rather than
   * after a re-render, which is the one path where the two could disagree.
   */
  function build(): string | null {
    if (href !== null && builtFor === now) return href

    const csv = buildFile !== undefined ? buildFile() : table?.current ? csvFromTable(table.current) : null
    if (csv === null) return null

    const file = asDownload(csv)
    setHref(file)
    setBuiltFor(now)
    return file
  }

  const filtered = query !== undefined && query.trim() !== ''

  return (
    <a
      className="list__export"
      data-testid="export-csv"
      download={asAtFilename(what, period, query)}
      href={href !== null && builtFor === now ? href : '#'}
      onMouseEnter={build}
      onFocus={build}
      /*
        And on the click itself, written straight onto the element rather than
        through state. A click that arrived without a hover first — a keyboard
        Enter, a click faster than the pointer event, a click on a touch screen
        — would otherwise follow the href that was there a moment ago, which is
        "#": the reader presses export and the page does nothing. React will
        re-render with the same value a tick later; this is what makes the
        default action of *this* click correct.
      */
      onClick={(event) => {
        const file = build()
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
  )
}
