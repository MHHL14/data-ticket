import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ObjectList } from './ObjectList'

/**
 * The shape is now load-bearing for four blocks, so it is tested on its own
 * rather than only through the two screens that use it. These pin what a
 * screen is entitled to assume when it hands over its rows: that the caption
 * it wrote appears, that the figures behind the table stay behind it until
 * somebody asks, that an empty result says which kind of empty it is, and that
 * the row a visitor picked is marked as picked rather than merely tinted.
 */

interface Thing {
  id: string
  name: string
}

const things: Thing[] = [
  { id: 'one', name: 'First thing' },
  { id: 'two', name: 'Second thing' },
  { id: 'three', name: 'Third thing' },
]

function renderList(overrides: Partial<Parameters<typeof ObjectList<Thing>>[0]> = {}) {
  return render(
    <ObjectList<Thing>
      title="Things"
      tableLabel="Things in the estate"
      columns={[
        { key: 'name', header: 'Name' },
        { key: 'id', className: 'table__num', header: 'Id' },
      ]}
      rows={things}
      rowKey={(thing) => thing.id}
      period="2026-06"
      renderRow={(thing) => (
        <>
          <td>{thing.name}</td>
          <td className="table__num">{thing.id}</td>
        </>
      )}
      {...overrides}
    />,
  )
}

describe('ObjectList', () => {
  test('renders its title, its captions and a row per object', () => {
    renderList({
      captions: [
        { id: 'caption-one', body: <strong>Three things</strong> },
        { id: 'caption-two', body: 'And a second sentence about them.' },
      ],
    })

    expect(screen.getByRole('heading', { name: 'Things' })).toBeInTheDocument()
    expect(screen.getByTestId('caption-one')).toHaveTextContent('Three things')
    expect(screen.getByTestId('caption-two')).toHaveTextContent('And a second sentence')

    const rows = within(screen.getByRole('table', { name: 'Things in the estate' })).getAllByRole('row').slice(1)
    expect(rows).toHaveLength(things.length)
  })

  /**
   * A caption nothing asserts on should not be forced to invent a hook, and a
   * caption that has one must keep it: the id is how a screen's own tests
   * catch a counted sentence quietly disappearing.
   */
  test('a caption without an id still renders, and one with an id keeps its hook', () => {
    renderList({ captions: [{ body: 'Unhooked.' }, { id: 'hooked', body: 'Hooked.' }] })

    expect(screen.getByText('Unhooked.')).toBeInTheDocument()
    expect(screen.getByTestId('hooked')).toHaveTextContent('Hooked.')
  })

  /**
   * A block whose two halves answer different questions puts a tab between
   * them, and the tab has to sit under the one title both halves share —
   * above the caption, because which tab is open decides what the caption is
   * counting. The shape holds the slot; what goes in it is the screen's.
   */
  test('a screen with tabs sets them between the title and its caption', () => {
    renderList({
      tabs: <button type="button">Delivering entities</button>,
      captions: [{ id: 'caption-one', body: 'Counted for this tab.' }],
    })

    const tab = screen.getByRole('button', { name: 'Delivering entities' })
    const caption = screen.getByTestId('caption-one')

    expect(screen.getByRole('heading', { name: 'Things' }).compareDocumentPosition(tab)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    )
    expect(tab.compareDocumentPosition(caption)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })

  test('a screen without tabs draws none', () => {
    const { container } = renderList()
    expect(container.querySelector('.tabs')).toBeNull()
  })

  /**
   * Named, because a screen carries more than one table and an unnamed one is
   * indistinguishable from its neighbour to a screen reader.
   */
  test('the table carries an accessible name of the screen’s choosing', () => {
    renderList({ tableLabel: 'Something else entirely' })
    expect(screen.getByRole('table', { name: 'Something else entirely' })).toBeInTheDocument()
  })

  test('the columns are the screen’s, headers and all', () => {
    renderList()
    const headers = within(screen.getByRole('table', { name: 'Things in the estate' })).getAllByRole('columnheader')

    expect(headers.map((header) => header.textContent)).toEqual(['Name', 'Id'])
    expect(headers[0]).toHaveAttribute('scope', 'col')
  })

  /**
   * The disclosure is closed on arrival: a reader who came to look at the
   * estate gets the estate, and the figures counted from the same rows are one
   * click away rather than four paragraphs in front of the table.
   */
  test('the findings start closed, below the caption and above the table', () => {
    const { container } = renderList({
      findings: [
        { id: 'finding-a', what: 'Carrying no term', figure: '4 attributes', note: 'Nobody has defined them.' },
        { id: 'finding-b', what: 'Asked for by nobody', figure: '7 attributes', note: 'Still rebuilt every month.' },
      ],
    })
    const disclosure = container.querySelector('details')!

    expect(disclosure.open).toBe(false)
    expect(disclosure).toHaveTextContent('2 more figures behind this table')
    expect(disclosure.compareDocumentPosition(screen.getByRole('table', { name: 'Things in the estate' }))).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    )
  })

  test('opening the findings shows the figure beside the thing it counts', async () => {
    const user = userEvent.setup()
    renderList({
      findings: [{ id: 'finding-a', what: 'Carrying no term', figure: '4 attributes', note: 'Nobody defined them.' }],
    })

    await user.click(screen.getByText('1 more figures behind this table'))

    const row = screen.getByTestId('finding-a')
    expect(row).toHaveTextContent('Carrying no term')
    expect(row).toHaveTextContent('4 attributes')
    expect(row).toHaveTextContent('Nobody defined them.')
  })

  /**
   * The figures are counted from the rows, so above no rows there is nothing
   * for them to have been counted from.
   */
  test('the findings do not appear above an empty table', () => {
    const { container } = renderList({
      rows: [],
      findings: [{ id: 'finding-a', what: 'Carrying no term', figure: '4 attributes', note: 'Nobody defined them.' }],
    })

    expect(container.querySelector('details')).toBeNull()
  })

  /**
   * THE TWO EMPTY STATES ARE DIFFERENT ANSWERS.
   *
   * "There is nothing here" and "nothing here matches what you typed" are not
   * the same claim, and a screen that gives the first when it means the second
   * is making a statement about the estate that the estate contradicts — the
   * finding the requirements screen has already paid for once.
   */
  test('tells nothing-in-the-estate apart from nothing-matching-the-query', () => {
    const empty = (searching: boolean) => <p>{searching ? 'Nothing matches that.' : 'Nothing here at all.'}</p>

    const { rerender } = renderList({ rows: [], empty })
    expect(screen.getByTestId('empty')).toHaveTextContent('Nothing here at all.')

    rerender(
      <ObjectList<Thing>
        title="Things"
        tableLabel="Things in the estate"
        columns={[{ key: 'name', header: 'Name' }]}
        rows={[]}
        rowKey={(thing) => thing.id}
        period="2026-06"
        renderRow={(thing) => <td>{thing.name}</td>}
        query="  something  "
        empty={empty}
      />,
    )
    expect(screen.getByTestId('empty')).toHaveTextContent('Nothing matches that.')
  })

  /**
   * Never an empty box. A screen that has not written its empty state yet gets
   * a sentence rather than a blank tinted rectangle, which reads as broken.
   */
  test('an empty list with nothing to say still says something', () => {
    renderList({ rows: [] })
    expect(screen.getByTestId('empty')).toHaveTextContent(/nothing to show/i)
  })

  test('an empty list shows no table, and a filled one shows no empty state', () => {
    const { rerender } = renderList({ rows: [] })
    expect(screen.queryByRole('table')).not.toBeInTheDocument()

    rerender(
      <ObjectList<Thing>
        title="Things"
        tableLabel="Things in the estate"
        columns={[{ key: 'name', header: 'Name' }]}
        rows={things}
        rowKey={(thing) => thing.id}
        period="2026-06"
        renderRow={(thing) => <td>{thing.name}</td>}
      />,
    )
    expect(screen.queryByTestId('empty')).not.toBeInTheDocument()
  })

  /**
   * Marked, not merely tinted. A visitor who arrived by a shared link has the
   * drawer open beside a list of two hundred rows, and a colour that only the
   * sighted half of them can use is not an answer to "which one is open".
   */
  test('the selected row is marked, and it is the only one', () => {
    renderList({ selected: 'two' })
    const rows = within(screen.getByRole('table', { name: 'Things in the estate' })).getAllByRole('row').slice(1)
    const marked = rows.filter((row) => row.getAttribute('aria-selected') === 'true')

    expect(marked).toHaveLength(1)
    expect(marked[0]).toHaveTextContent('Second thing')
    expect(marked[0]).toHaveClass('table__row--on')
  })

  test('nothing is marked when nothing is selected', () => {
    renderList()
    const rows = within(screen.getByRole('table', { name: 'Things in the estate' })).getAllByRole('row').slice(1)

    expect(rows.filter((row) => row.getAttribute('aria-selected') === 'true')).toHaveLength(0)
  })

  /**
   * A filtered table that does not say how much it is hiding is the oldest
   * spreadsheet trap there is — and the slot is the screen's, so a list with
   * nothing to add prints no empty line where one would be.
   */
  test('the note under the captions appears only when the screen writes one', () => {
    const { container, rerender } = renderList({ note: '2 of 3 shown.' })
    expect(container.querySelector('.list__filtered')).toHaveTextContent('2 of 3 shown.')

    rerender(
      <ObjectList<Thing>
        title="Things"
        tableLabel="Things in the estate"
        columns={[{ key: 'name', header: 'Name' }]}
        rows={things}
        rowKey={(thing) => thing.id}
        period="2026-06"
        renderRow={(thing) => <td>{thing.name}</td>}
      />,
    )
    expect(container.querySelector('.list__filtered')).toBeNull()
  })

  /**
   * EVERY ROW IS IN THE DOCUMENT, AND THAT IS A DECISION RATHER THAN AN
   * ACCIDENT.
   *
   * The obvious answer to a long table is to virtualise it — draw the twenty
   * rows in view and swap them as the reader scrolls. The measurement did not
   * ask for it: the longest table here is two hundred and four rows inside a
   * two-thousand-node document, which renders cold in a sixth of a second and
   * redraws on a period change in eleven milliseconds. Buying nothing at that
   * size would still have cost something, and the cost is what this test pins.
   *
   * A windowed table is a table a screen reader cannot count and a browser
   * cannot search. `⌘F` for an attribute name that is nine hundred rows down
   * finds nothing, because it is not there; a screen reader announcing "row 3
   * of 20" is announcing a number about the window rather than about the
   * estate. For an audience whose first instinct with any table is to search
   * it, that is not a fair trade for milliseconds nobody was waiting on.
   *
   * So the property is written down rather than left implicit. If a later
   * change does virtualise this table, this test fails, and whoever makes it
   * pass has to keep every row reachable — which is exactly the conversation
   * that should happen at that moment rather than after the demo.
   */
  test('puts every row in the document, however many there are', () => {
    const many: Thing[] = Array.from({ length: 1000 }, (_, index) => ({
      id: `thing-${index}`,
      name: `Thing number ${index}`,
    }))

    renderList({ rows: many })
    const table = screen.getByRole('table', { name: 'Things in the estate' })

    /* Reachable to assistive technology: every row is in the accessibility tree. */
    expect(within(table).getAllByRole('row').slice(1)).toHaveLength(many.length)

    /* And to find-in-page: the last row's text is really in the document, not virtualised away. */
    expect(screen.getByText('Thing number 999')).toBeInTheDocument()
    expect(screen.getByText('Thing number 0')).toBeInTheDocument()
    expect(table.querySelectorAll('tbody tr')).toHaveLength(many.length)
  })

  /**
   * THE WAY OUT INTO SOMEBODY'S OWN WEEK.
   *
   * These are people who live in spreadsheets, and export is not a courtesy —
   * it is the difference between a finding that lasted as long as the meeting
   * and one that becomes a column in the model somebody was already building.
   *
   * The half that matters is that it carries **what is on screen**, filter and
   * all. An export that quietly returns the unfiltered set hands somebody two
   * hundred rows when they had narrowed to twelve, and nobody notices until a
   * number in a board pack is wrong.
   */
  test('offers the table as a file, named for what it is and as at when', () => {
    renderList()
    const link = screen.getByTestId('export-csv')

    expect(link).toHaveAttribute('download', 'things-in-the-estate-as-at-2026-06.csv')
    expect(link).toHaveAccessibleName(/3 rows.*2026-06.*CSV/i)
  })

  test('the file is the rows on screen, so a filter cannot be exported past', async () => {
    const user = userEvent.setup()
    renderList({ rows: [things[1]!], query: 'second' })

    const link = screen.getByTestId('export-csv')
    expect(link).toHaveAttribute('download', 'things-in-the-estate-matching-second-as-at-2026-06.csv')
    expect(link).toHaveAccessibleName(/1 row matching “second”/)

    await user.hover(link)
    const file = decodeURIComponent((link.getAttribute('href') ?? '').replace(/^data:text\/csv;charset=utf-8,/, ''))

    /* Semicolons, and the declaration that makes them open as columns on either machine. */
    expect(file).toContain('sep=;')
    expect(file).toContain('Name;Id')
    expect(file).toContain('Second thing')
    expect(file).not.toContain('First thing')
    expect(file).not.toContain('Third thing')
  })

  /** Nothing to take away is not a file of headers. */
  test('offers nothing over an empty table', () => {
    renderList({ rows: [] })
    expect(screen.queryByTestId('export-csv')).not.toBeInTheDocument()
  })

  /**
   * Eight columns in the width the list keeps with a drawer open squeeze
   * rather than scroll unless the table is given a floor, and a wrapped
   * initiative name makes a row four inches tall in a list whose whole job is
   * to be scanned.
   */
  test('a wide list asks for the floor and a plain one does not', () => {
    const { rerender } = renderList({ wide: true })
    expect(screen.getByRole('table', { name: 'Things in the estate' })).toHaveClass('table--wide')

    rerender(
      <ObjectList<Thing>
        title="Things"
        tableLabel="Things in the estate"
        columns={[{ key: 'name', header: 'Name' }]}
        rows={things}
        rowKey={(thing) => thing.id}
        period="2026-06"
        renderRow={(thing) => <td>{thing.name}</td>}
      />,
    )
    expect(screen.getByRole('table', { name: 'Things in the estate' })).not.toHaveClass('table--wide')
  })
})
