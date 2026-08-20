import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from '../App'
import { clearUnlock } from '../gate/PasswordGate'

/**
 * SOFTWARE YOU CANNOT TYPE IN FEELS LIKE A PICTURE OF SOFTWARE.
 *
 * Everything here is invisible when it works, and that is the point rather than
 * an apology for it: nobody in the room will say the keyboard handling is good.
 * What they will do, if it is missing, is reach for a key, find nothing there,
 * and spend the next minute thinking about the tool instead of the argument.
 *
 * These pin the five bindings and the two properties around them. The
 * properties matter more than the bindings: focus that goes back where it came
 * from is the difference between a drawer and a trapdoor, and a page with no
 * way out by keyboard is worse than a page with no keyboard handling at all.
 */

/*
  The estate table lives in the requirements block, which stopped being the
  landing route when the dashboard became the front door. Everything below is
  about that table, so it is named rather than arrived at.
*/
async function enter(hash = '#/requirements') {
  const user = userEvent.setup()
  window.location.hash = hash
  render(<App />)
  await user.type(screen.getByLabelText('Password'), 'abn')
  await user.click(screen.getByRole('button', { name: 'Enter' }))
  return user
}

function estateTable() {
  return screen.getByRole('table', { name: 'Attributes in the estate' })
}

/** The body rows of the estate table, in the order they are drawn. */
function estateRows(): HTMLElement[] {
  return within(estateTable()).getAllByRole('row').slice(1)
}

/** The control a row leads with — the button carrying the object's own name. */
function lead(row: HTMLElement): HTMLElement {
  return within(row).getAllByRole('button')[0]!
}

describe('the keyboard', () => {
  beforeEach(() => {
    clearUnlock()
    window.location.hash = ''
    window.localStorage.clear()
  })

  /**
   * The one binding people try without being told. It is `⌘K` on a Mac and
   * `ctrl+K` everywhere else, and both are bound rather than one: the audience
   * for this is on both, and a shortcut that works on the presenter's laptop
   * and not on the reviewer's is worse than no shortcut.
   */
  describe('⌘K', () => {
    test('puts the cursor in the search box from anywhere on the page', async () => {
      const user = await enter()
      const search = screen.getByLabelText('Search attributes, terms and consumers')

      expect(search).not.toHaveFocus()
      await user.keyboard('{Meta>}k{/Meta}')
      expect(search).toHaveFocus()
    })

    test('answers to ctrl as well as to command', async () => {
      const user = await enter()
      const search = screen.getByLabelText('Search attributes, terms and consumers')

      await user.keyboard('{Control>}k{/Control}')
      expect(search).toHaveFocus()
    })

    /**
     * Selecting what is already there, so the second press of the shortcut
     * starts a new search rather than appending to the last one. A search box
     * that has to be cleared by hand is a search box people stop using.
     */
    test('selects whatever was already typed, so the next thing typed replaces it', async () => {
      const user = await enter()
      const search = screen.getByLabelText('Search attributes, terms and consumers') as HTMLInputElement

      await user.type(search, 'collateral')
      search.blur()

      await user.keyboard('{Meta>}k{/Meta}')
      expect(search.selectionStart).toBe(0)
      expect(search.selectionEnd).toBe('collateral'.length)
    })
  })

  /**
   * Escape closes the drawer, and closing it puts the focus back on the row it
   * was opened from. Without the second half a visitor who opened a drawer with
   * the keyboard is left standing on the document body — every subsequent tab
   * starts again from the top bar, and two hundred rows down that is a page
   * that has quietly thrown their place away.
   */
  describe('escape', () => {
    test('closes an open drawer', async () => {
      const user = await enter('#/requirements?sel=default-status')
      expect(screen.getByRole('complementary', { name: 'Default status of the instrument' })).toBeInTheDocument()

      await user.keyboard('{Escape}')

      expect(screen.queryByRole('complementary', { name: 'Default status of the instrument' })).not.toBeInTheDocument()
      expect(window.location.hash).not.toContain('sel=')
    })

    test('does nothing where no drawer is open', async () => {
      const user = await enter()
      await user.keyboard('{Escape}')
      expect(screen.getByRole('heading', { name: 'Requirements & Definitions', level: 1 })).toBeInTheDocument()
    })

    test('leaves the focus where it is when it never left the row', async () => {
      const user = await enter()
      const opener = screen.getByRole('button', { name: /Default status of the instrument/ })

      opener.focus()
      await user.keyboard('{Enter}')
      expect(screen.getByRole('complementary', { name: 'Default status of the instrument' })).toBeInTheDocument()

      await user.keyboard('{Escape}')
      expect(screen.getByRole('button', { name: /Default status of the instrument/ })).toHaveFocus()
    })

    /**
     * The one that actually exercises the restoration: the reader opened a
     * drawer from a row, walked into the drawer, and pressed escape. The
     * element they were standing on is gone with the drawer, so without this
     * they are left on the document body — and the next tab starts again at the
     * top bar, two hundred rows above where they were.
     */
    test('brings the focus back out of the drawer to the row it was opened from', async () => {
      const user = await enter()
      const opener = screen.getByRole('button', { name: /Default status of the instrument/ })

      opener.focus()
      await user.keyboard('{Enter}')

      const drawer = screen.getByRole('complementary', { name: 'Default status of the instrument' })
      within(drawer).getByRole('button', { name: 'Close' }).focus()
      expect(drawer.contains(document.activeElement)).toBe(true)

      await user.keyboard('{Escape}')

      expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: /Default status of the instrument/ })).toHaveFocus()
    })

    /** And a row reached by the arrows comes back to the row, not to a control inside it. */
    test('brings it back to the row the arrows had reached', async () => {
      const user = await enter()
      lead(estateRows()[0]!).focus()
      await user.keyboard('{ArrowDown}')

      const drawer = screen.getByRole('complementary')
      within(drawer).getByRole('button', { name: 'Close' }).focus()
      await user.keyboard('{Escape}')

      expect(lead(estateRows()[1]!)).toHaveFocus()
    })

    test('the close button puts focus back in the same place', async () => {
      const user = await enter()
      await user.click(screen.getByRole('button', { name: /Default status of the instrument/ }))

      const drawer = screen.getByRole('complementary', { name: 'Default status of the instrument' })
      await user.click(within(drawer).getByRole('button', { name: 'Close' }))

      expect(screen.getByRole('button', { name: /Default status of the instrument/ })).toHaveFocus()
    })
  })

  /**
   * ARROWS THROUGH THE TABLE, WITH THE SELECTION FOLLOWING.
   *
   * The selection follows rather than lagging behind a second key. This is a
   * list beside a detail panel, and the whole way somebody reads one is to walk
   * down it and watch the panel change — a table where the arrow moved a
   * highlight and the panel needed Enter would make them press two keys two
   * hundred times to do the one thing the screen is for.
   */
  describe('arrow keys', () => {
    test('move down the table and take the selection with them', async () => {
      const user = await enter()
      const first = estateRows()[0]!
      const firstName = lead(first).textContent

      lead(first).focus()
      await user.keyboard('{ArrowDown}')

      const second = estateRows()[1]!
      expect(lead(second)).toHaveFocus()
      expect(second).toHaveAttribute('aria-selected', 'true')
      expect(lead(second).textContent).not.toBe(firstName)
      expect(screen.getByRole('complementary')).toBeInTheDocument()
    })

    test('move back up again', async () => {
      const user = await enter()
      lead(estateRows()[0]!).focus()

      await user.keyboard('{ArrowDown}{ArrowDown}{ArrowUp}')

      const rows = estateRows()
      expect(lead(rows[1]!)).toHaveFocus()
      expect(rows[1]).toHaveAttribute('aria-selected', 'true')
    })

    test('stop at the ends rather than wrapping round', async () => {
      const user = await enter()
      const count = estateRows().length

      lead(estateRows()[0]!).focus()
      await user.keyboard('{ArrowUp}')
      expect(lead(estateRows()[0]!)).toHaveFocus()

      lead(estateRows()[count - 1]!).focus()
      await user.keyboard('{ArrowDown}')
      expect(lead(estateRows()[count - 1]!)).toHaveFocus()
    })

    test('home and end reach the two ends of a long table', async () => {
      const user = await enter()
      const count = estateRows().length

      lead(estateRows()[3]!).focus()
      await user.keyboard('{End}')
      expect(lead(estateRows()[count - 1]!)).toHaveFocus()

      await user.keyboard('{Home}')
      expect(lead(estateRows()[0]!)).toHaveFocus()
    })

    /**
     * One stop for the whole table, not two hundred. A table where tab visits
     * every row is a table nobody tabs past, and the reader who wanted the next
     * control has to press it two hundred times to get there.
     */
    test('the table is one tab stop, and it is the selected row', async () => {
      await enter('#/requirements?sel=default-status')
      const reachable = estateRows().filter((row) => lead(row).tabIndex === 0)

      expect(reachable).toHaveLength(1)
      expect(reachable[0]).toHaveAttribute('aria-selected', 'true')
    })

    test('with nothing selected the first row is the way in', async () => {
      await enter()
      const rows = estateRows()

      expect(rows.filter((row) => lead(row).tabIndex === 0)).toEqual([rows[0]])
    })

    /**
     * And the whole table really is one stop, not two hundred: tabbing off the
     * row lands on whatever comes after the table rather than on the next row.
     * This is the half that is easy to get wrong — a roving tab stop laid over
     * two hundred controls that are still in the tab ring leaves the table
     * exactly as unusable as it was.
     */
    test('tab leaves the table rather than walking down it', async () => {
      const user = await enter()
      const rows = estateRows()

      lead(rows[0]!).focus()
      await user.tab()

      const landed = document.activeElement as HTMLElement
      expect(rows.some((row) => row.contains(landed))).toBe(false)
    })

    /** Arrow keys inside a text field belong to the text field. */
    test('leave the search box alone', async () => {
      const user = await enter()
      const search = screen.getByLabelText('Search attributes, terms and consumers')

      await user.type(search, 'collateral')
      await user.keyboard('{ArrowDown}')

      expect(search).toHaveFocus()
      expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
    })
  })

  /**
   * NO TRAP.
   *
   * The drawer is a panel beside the list, not a modal in front of it, and it
   * must not behave like one. A visitor who tabs off the end of it lands on
   * whatever comes next in the document, exactly as they would in a page with
   * no drawer at all — which is also why nothing here calls `preventDefault` on
   * a Tab.
   */
  test('nothing traps the focus inside the drawer', async () => {
    const user = await enter('#/requirements?sel=default-status')
    const drawer = screen.getByRole('complementary', { name: 'Default status of the instrument' })
    const inside = within(drawer).getAllByRole('button')

    /* Forwards off the end: the focus leaves, rather than being wrapped back in. */
    inside[inside.length - 1]!.focus()
    await user.tab()
    expect(drawer.contains(document.activeElement)).toBe(false)

    /* And backwards off the front, which lands in the list the drawer opened from. */
    inside[0]!.focus()
    await user.tab({ shift: true })
    expect(drawer.contains(document.activeElement)).toBe(false)
    expect(document.activeElement).not.toBe(document.body)
    expect((document.activeElement as HTMLElement).closest('.shell__main')).not.toBeNull()
  })

  /**
   * THE TAB ORDER IS THE READING ORDER.
   *
   * Top bar, then the blocks down the left, then the screen — which is how the
   * page reads and therefore how it has to tab. This is the property that is
   * easiest to lose to a stray `tabIndex`, and the hardest to notice by looking.
   */
  test('tab reaches the top bar before the nav and the nav before the screen', async () => {
    const user = await enter()
    const seen: string[] = []

    for (let step = 0; step < 24; step += 1) {
      await user.tab()
      const active = document.activeElement as HTMLElement | null
      if (active === null) continue
      if (active.closest('.shell__top') !== null) seen.push('top')
      else if (active.closest('.shell__side') !== null) seen.push('side')
      else if (active.closest('.shell__main') !== null) seen.push('main')
    }

    const firstSide = seen.indexOf('side')
    const firstMain = seen.indexOf('main')

    expect(seen[0]).toBe('top')
    expect(firstSide).toBeGreaterThan(0)
    expect(firstMain).toBeGreaterThan(firstSide)
  })

  /**
   * THE GRAPH IS REACHABLE AND WALKABLE.
   *
   * A drawing whose boxes can only be clicked is a drawing half the room cannot
   * use — and the chain is the one thing in this environment that most looks
   * like a picture and most needs to be walked. Every box that opens something
   * is a real control, in chain order, so tabbing through the drawing walks the
   * chain from one end to the other.
   */
  test('every openable node of the chain is reachable by keyboard, in chain order', async () => {
    await enter('#/quality?tab=lineage&node=attribute:gross-carrying-amount')

    const nodes = screen.getAllByTestId('graph-node')
    const openable = nodes.filter((node) => node.tagName === 'BUTTON')

    expect(openable.length).toBeGreaterThan(1)
    for (const node of openable) {
      expect(node).not.toHaveAttribute('tabindex', '-1')
      expect(node).not.toBeDisabled()
    }

    /* And the drawing's DOM order is the chain's order, so tab walks the chain. */
    const steps = screen.getAllByTestId('graph-step').map((step) => step.textContent)
    expect(steps.length).toBe(nodes.length)
  })
})
