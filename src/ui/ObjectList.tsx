import type { ReactNode } from 'react'

/**
 * The shape every block's list has, with none of the content any block's list
 * has.
 *
 * Four blocks are being built and each one is a list of objects beside a
 * drawer that answers four questions about the selected one. The first block
 * wrote that shape by hand in a file of over five hundred lines; copying it
 * three more times would leave four maintained copies of one thing, and the
 * first time two of them
 * drifted apart the environment would be showing two different-looking answers
 * to the same question on two screens. In a place whose entire argument is
 * that the same figure counted twice must agree, that is not a styling problem.
 *
 * **What is shared is the shape and nothing else.** The heading and its rule,
 * the counted caption slots, the disclosure holding the figures behind the
 * table, the two empty states, and the table with its accessible name, header
 * row and selected-row treatment. Which rows, which columns, what the caption
 * says and what the findings are all stay in the view — they are the block's
 * argument, and a component that took them as props would be four screens
 * wearing one coat.
 *
 * So there are no `variant` flags here. Where a view needs something
 * particular it hands over a node or a function — `captions`, `empty`,
 * `renderRow` — and this file never learns which block it is drawing.
 */

/**
 * One counted sentence above the table. The id is the test hook, so a caption
 * a screen quietly stops printing takes a failing test with it; a caption
 * nothing asserts on can leave it off.
 */
export interface ListCaption {
  id?: string
  body: ReactNode
}

/** One column header. `className` carries the numeric and estimated columns. */
export interface ListColumn {
  key: string
  header: ReactNode
  className?: string
}

/**
 * One figure counted from the same rows, folded into the disclosure below the
 * caption rather than set as a paragraph above the table. The id is both the
 * React key and the test hook, for the same reason as a caption's.
 */
export interface ListFinding {
  id: string
  what: ReactNode
  figure: ReactNode
  note: ReactNode
}

export interface ObjectListProps<Row> {
  title: string
  /**
   * The places inside this block, where it has more than one.
   *
   * A node rather than a list of tab objects, for the same reason the captions
   * are nodes: this file must not learn which block it is drawing, and a tab
   * knows what it does to the URL. It sits under the title and above the
   * caption because both tabs share the block's one title, and because which
   * tab is open decides what the caption underneath is counting.
   */
  tabs?: ReactNode
  /** The counted sentences. Two is the ceiling the requirements screen paid to learn. */
  captions?: ListCaption[]
  /** The quiet line under them: what is being hidden, or what the sort is not. */
  note?: ReactNode
  /** Rendered in a disclosure, closed, between the header and the table. */
  findings?: ListFinding[]
  /**
   * Named, because a screen may carry more than one table and an unnamed one
   * is indistinguishable from its neighbour to anything not looking at pixels.
   */
  tableLabel: string
  /** A floor under the table, so eight columns scroll rather than squeeze. */
  wide?: boolean
  columns: ListColumn[]
  rows: readonly Row[]
  rowKey: (row: Row) => string
  /** Compared against `rowKey`; the matching row is marked, not merely tinted. */
  selected?: string | null
  /** The cells of one row. The row element itself belongs to the shape. */
  renderRow: (row: Row) => ReactNode
  /**
   * What the query the visitor typed was, so the empty state can tell the two
   * cases apart. Absent means nothing is being searched.
   */
  query?: string
  /**
   * What to say when there is nothing to show. `searching` distinguishes the
   * two: nothing in the estate at all, versus nothing matching what was typed.
   * They are different answers and a screen that gives the first when it means
   * the second is making a claim about the estate that the estate contradicts
   * — which this environment has paid for once already.
   */
  empty?: (searching: boolean) => ReactNode
}

export function ObjectList<Row>({
  title,
  tabs,
  captions,
  note,
  findings,
  tableLabel,
  wide,
  columns,
  rows,
  rowKey,
  selected = null,
  renderRow,
  query,
  empty,
}: ObjectListProps<Row>) {
  const searching = (query ?? '').trim() !== ''

  return (
    <section className="list">
      <header className="list__head">
        <h1 className="list__title">{title}</h1>
        <hr className="list__rule" />
        {tabs}
        {captions?.map((caption, index) => (
          <p className="list__caption" data-testid={caption.id} key={caption.id ?? index}>
            {caption.body}
          </p>
        ))}
        {note !== undefined && note !== null && <p className="list__filtered">{note}</p>}
      </header>

      {/*
        Closed by default, and only where there are rows for it to be counted
        from. A reader who came to look at the estate gets the estate; a reader
        who wants to know what else the rows say is one click away — and above
        an empty table the figures would be counted from nothing.
      */}
      {findings !== undefined && findings.length > 0 && rows.length > 0 && (
        <details className="findings">
          {/*
            The summary claims nothing about the unit being counted. "From the
            same 204 rows" would be the neater line and it is not true of every
            figure — the requirements screen once set 9 terms against 179
            attributes in one fraction on the strength of exactly that
            shortcut. The unit belongs in each row.
          */}
          <summary className="findings__summary">{findings.length} more figures behind this table</summary>
          <table className="minitable findings__table" aria-label="Figures counted from the same rows">
            <thead>
              <tr>
                <th scope="col">What</th>
                <th scope="col">How many</th>
                <th scope="col">Why it is worth counting</th>
              </tr>
            </thead>
            <tbody>
              {findings.map((finding) => (
                <tr key={finding.id} data-testid={finding.id}>
                  <td>{finding.what}</td>
                  <td className="findings__figure">
                    <strong>{finding.figure}</strong>
                  </td>
                  <td className="findings__note">{finding.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}

      {rows.length === 0 ? (
        <div className="list__empty" data-testid="empty">
          {empty?.(searching) ?? <p className="list__empty-line">Nothing to show here yet.</p>}
        </div>
      ) : (
        <table className={wide ? 'table table--wide' : 'table'} aria-label={tableLabel}>
          <thead>
            <tr>
              {columns.map((column) => (
                <th scope="col" className={column.className} key={column.key}>
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const key = rowKey(row)
              const on = selected === key

              return (
                <tr key={key} aria-selected={on} className={on ? 'table__row--on' : undefined}>
                  {renderRow(row)}
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
    </section>
  )
}
