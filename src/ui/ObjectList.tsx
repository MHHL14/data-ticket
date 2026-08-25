import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { Export } from './Export'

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
  /**
   * THE MONTH, WHERE THIS SCREEN'S QUESTION HAS ONE IN IT.
   *
   * A node rather than a period, for the reason `tabs` is a node: this file
   * must not learn which screen it is drawing, and the control is labelled
   * with that screen's own question — *Rebuilds in*, *Checks run in* — which
   * only the screen knows how to say.
   *
   * It sits directly under the tabs and above the caption, because the caption
   * is counted at whatever this control says: a reader meets the question and
   * then the figure it produced, in that order. Absent on every screen whose
   * figures are a state rather than a month's events, which is most of them —
   * those name the close they were counted at in the caption instead.
   */
  ask?: ReactNode
  /** The counted sentences. Two is the ceiling the requirements screen paid to learn. */
  captions?: ListCaption[]
  /** The quiet line under them: what is being hidden, or what the sort is not. */
  note?: ReactNode
  /** Rendered in a disclosure, closed, between the header and the table. */
  findings?: ListFinding[]
  /**
   * Whatever a screen has to say *after* its table, in its own markup.
   *
   * A node rather than a shape, for the same reason `captions` is one: this
   * file must not learn which block it is drawing. It exists because the
   * investment list has a second reading of the same rows — the agent ladder,
   * which orders them by how deep they reach rather than by how many places
   * need them — and a second reading belongs under the table it is a second
   * reading of. Put above, it pushes the ranking off a 1440×860 laptop, which
   * is the mistake this screen's header has already paid for once.
   */
  after?: ReactNode
  /**
   * Named, because a screen may carry more than one table and an unnamed one
   * is indistinguishable from its neighbour to anything not looking at pixels.
   *
   * It is also what the exported file is called, which is a second reason to
   * make it say what the table holds rather than what the screen is.
   */
  tableLabel: string
  /**
   * The month every figure in the table was counted at.
   *
   * Required rather than optional, and the reason is the export: a table of
   * coverage percentages with no month on it is a set of figures nobody can
   * date, and this environment's whole argument is that the same table at March
   * 2023 and at June 2026 are different tables. A screen that genuinely has no
   * period — the investment list is the only one — passes the period the
   * visitor is looking at anyway, because that is the month they will remember
   * taking it in.
   */
  period: string
  /** A floor under the table, so eight columns scroll rather than squeeze. */
  wide?: boolean
  columns: ListColumn[]
  rows: readonly Row[]
  rowKey: (row: Row) => string
  /** Compared against `rowKey`; the matching row is marked, not merely tinted. */
  selected?: string | null
  /**
   * WHAT AN ARROW KEY DOES, WHICH IS THE SAME THING A CLICK DOES.
   *
   * Given, the table becomes one tab stop with arrow keys walking it and the
   * selection following. Withheld, the table is a table and the arrow keys
   * scroll the page, which is right for a list whose rows open nothing.
   *
   * It takes the row rather than its key, because the two are not always the
   * same thing: a deviation is keyed on the rule *and* the entity it failed at,
   * and what opens is the rule. A callback that only ever saw the key would
   * have to be told which half of it mattered.
   */
  onSelect?: (row: Row) => void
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

/**
 * The control a row leads with: the first thing in it that can take focus.
 *
 * Asked of the DOM rather than declared by the view, because every one of the
 * six tables that walks by arrow key already puts the object's own name in the
 * first cell as a button — that is the shape, not a convention six files agreed
 * on separately. A row that leads with nothing focusable is skipped rather than
 * guessed at.
 */
function leadControl(row: Element): HTMLElement | null {
  return row.querySelector<HTMLElement>('button:not([disabled]), a[href], input, select, textarea')
}

export function ObjectList<Row>({
  title,
  tabs,
  ask,
  captions,
  note,
  findings,
  after,
  tableLabel,
  wide,
  columns,
  rows,
  rowKey,
  period,
  selected = null,
  onSelect,
  renderRow,
  query,
  empty,
}: ObjectListProps<Row>) {
  const searching = (query ?? '').trim() !== ''
  const keys = rows.map(rowKey)

  /* The table as it is drawn, which is what the export reads. See `csv.ts`. */
  const table = useRef<HTMLTableElement>(null)

  /**
   * ONE TAB STOP FOR THE WHOLE TABLE, AND THE ARROWS WALK IT.
   *
   * Two hundred rows each taking a tab is a table nobody tabs past: the reader
   * who wanted the control after it has to press the key two hundred times to
   * reach it. So the table takes one stop — the selected row, or the first if
   * nothing is selected — and the arrows move within it, which is what every
   * list beside a detail panel has done since the first mail client.
   *
   * The selection follows the arrow rather than waiting for a second key. This
   * is a list beside a drawer, and the way anybody reads one is to walk down it
   * and watch the drawer change; a highlight that moved and a panel that needed
   * Enter would be two keystrokes for the one thing the screen exists to do.
   */
  const roving = selected !== null && keys.includes(selected) ? selected : (keys[0] ?? null)

  const body = useRef<HTMLTableSectionElement>(null)

  /**
   * THE STOP IS THE ROW'S OWN CONTROL, NOT A SECOND ONE BESIDE IT.
   *
   * Every row already leads with the button that opens it, and that button is
   * where the focus belongs: it has a name a screen reader can read, it is the
   * thing the mouse clicks, and it is where a closing drawer has to put the
   * reader back. Making the row itself focusable as well would have given every
   * row two tab stops where it had one — strictly worse than doing nothing,
   * which is the failure mode of most keyboard work.
   *
   * So the tab stop roves: the selected row's control takes it, every other
   * row's control is taken out of the tab ring, and the arrows move it. The
   * tabindex is set on the DOM rather than passed through `renderRow`, because
   * the control belongs to the view and the roving belongs to the shape, and
   * threading it through would make every one of the six tables restate the
   * same rule.
   */
  useEffect(() => {
    const tbody = body.current
    if (onSelect === undefined || tbody === null) return

    for (const row of tbody.children) {
      const control = leadControl(row)
      if (control === null) continue
      control.tabIndex = row.getAttribute('data-row-key') === roving ? 0 : -1
    }
  })

  /**
   * The control the drawer was opened from, so that closing it puts the reader
   * back where they were rather than at the top of the page.
   *
   * A drawer is not a modal — see `keyboard.test.tsx` — but it is still a place
   * you go and come back from, and a reader two hundred rows down who closes
   * one and finds the next tab starting again at the top bar has had their
   * place quietly thrown away. Only restored where the focus was actually lost:
   * pressing escape with the focus still on the row leaves it exactly there,
   * and moving it again would be the page arguing with the reader.
   */
  const opener = useRef<HTMLElement | null>(null)
  const wasSelected = useRef<string | null>(null)

  useEffect(() => {
    const before = wasSelected.current
    wasSelected.current = selected

    if (selected !== null) {
      const active = document.activeElement
      if (active instanceof HTMLElement && body.current?.contains(active) === true) opener.current = active
      return
    }

    if (before === null) return
    const active = document.activeElement
    const lost = active === null || active === document.body || !document.body.contains(active)
    if (!lost) return
    if (opener.current !== null && document.body.contains(opener.current)) opener.current.focus()
  }, [selected])

  function walk(event: KeyboardEvent<HTMLTableSectionElement>) {
    const tbody = body.current
    if (onSelect === undefined || tbody === null || rows.length === 0) return

    const from = (event.target as HTMLElement).closest('tr[data-row-key]')
    if (from === null) return
    const index = [...tbody.children].indexOf(from)
    if (index < 0) return

    const last = rows.length - 1
    const to =
      event.key === 'ArrowDown'
        ? Math.min(index + 1, last)
        : event.key === 'ArrowUp'
          ? Math.max(index - 1, 0)
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? last
              : null

    if (to === null) return
    /*
      Claimed only for the four keys this actually handles. A blanket
      preventDefault here would swallow tab, which is how a table becomes the
      trap the drawer is careful not to be.
    */
    event.preventDefault()

    leadControl(tbody.children[to]!)?.focus()
    if (to !== index) onSelect(rows[to]!)
  }

  return (
    <section className="list">
      <header className="list__head">
        <h1 className="list__title">{title}</h1>
        <hr className="list__rule" />
        {tabs}
        {ask}
        {captions?.map((caption, index) => (
          <p className="list__caption" data-testid={caption.id} key={caption.id ?? index}>
            {caption.body}
          </p>
        ))}
        {/*
          Named for a test to reach, because what a list says about itself
          under its own caption is content rather than chrome — the "what can
          be started" sentence on the investment list is counted from the
          model, and a count with nothing pinning it is a sentence that stops
          being true quietly.
        */}
        {note !== undefined && note !== null && (
          <p className="list__filtered" data-testid="object-note">
            {note}
          </p>
        )}

        {/*
          THE WAY OUT INTO SOMEBODY'S OWN WEEK.

          Beside the count rather than above the table, because it is a thing
          you do *to* what you are looking at, and because a reader who has just
          narrowed two hundred rows to twelve should meet it while the twelve
          are still what they are thinking about. It carries exactly what is on
          screen — the filter, the period, the rounding — because it is read
          from the table itself and there is no second rendering to drift.

          Absent over an empty table, for the reason the counted figures are:
          there is nothing there to take away, and a control that downloads a
          file of headers reads as broken.
        */}
        {rows.length > 0 && (
          <Export table={table} what={tableLabel} period={period} query={query} rows={rows.length} />
        )}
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
        <table className={wide ? 'table table--wide' : 'table'} aria-label={tableLabel} ref={table}>
          <thead>
            <tr>
              {columns.map((column) => (
                <th scope="col" className={column.className} key={column.key}>
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          {/*
            The arrows are listened for once on the body rather than once per
            row: two hundred handlers to do one thing is two hundred chances for
            one of them to be the odd one out.
          */}
          <tbody ref={body} onKeyDown={onSelect === undefined ? undefined : walk}>
            {rows.map((row, index) => {
              const key = keys[index]!
              const on = selected === key

              return (
                <tr key={key} data-row-key={key} aria-selected={on} className={on ? 'table__row--on' : undefined}>
                  {renderRow(row)}
                </tr>
              )
            })}
          </tbody>
        </table>
      )}

      {after}
    </section>
  )
}
