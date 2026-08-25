import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Shell } from './Shell'
import { DEFAULT_VIEW } from '../routes'
import { blocks } from '../model/blocks'
import { situations } from '../model/situations'
import { agents } from '../model/agents'

describe('Shell', () => {
  /*
    THE PERIOD SWITCH IS NOT IN THE CHROME, AND THAT IS THE POINT.

    Three tests here pinned it: that the bar named it, that changing it
    reported a new view, and that it offered all fifty-four months. Everything
    they asserted was true and the control was the problem — sitting above
    every screen it made all of them read as the state of one month, when the
    estate is not period-bound at all. The month lives inside the five
    questions that have one now; `ui/period.test.tsx` pins that it is gone from
    here, that those five ask it in their own words, and that a link carrying
    an old `period=` still resolves.
  */
  test('names the product and carries no period', () => {
    render(<Shell view={DEFAULT_VIEW} onChange={() => {}}><p>body</p></Shell>)
    expect(screen.getByText('Finance & Risk Data Ecosystem')).toBeInTheDocument()
    expect(screen.queryByLabelText('Reporting period')).toBeNull()
    expect(screen.queryByRole('combobox')).toBeNull()
  })

  /*
    THIS LISTED THE FOUR BLOCKS UNTIL THE TWO ENTRANCES ARRIVED.

    The four were the top of the nav, so a visitor picked a part of the estate
    before they had been offered anything to do in it — the same second axis the
    four triggers above them had been, one layer down. The nav offers the two
    shapes a problem arrives in instead, and the blocks are the headings over
    the agent list. They are still addressable and the dashboard still opens
    all four; `App.test.tsx` pins both.
  */
  test('offers the two ways in', () => {
    render(<Shell view={DEFAULT_VIEW} onChange={() => {}}><p>body</p></Shell>)
    expect(screen.getByRole('button', { name: /Start from a situation/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /All agents/ })).toBeInTheDocument()

    for (const block of blocks) {
      expect(screen.queryByRole('button', { name: new RegExp(block.label) })).toBeNull()
    }
  })

  /**
   * A figure nobody wrote down is the whole promise of this environment. A
   * block with no model behind it yet shows a dash rather than a number
   * somebody typed, because a hardcoded count on a screen that cannot
   * account for it is exactly what costs the rest of the numbers their
   * credibility.
   */
  /*
    This named Integration until Integration had a model behind it to count,
    and then Architecture — a drawing rather than a list, with no single
    population a number could be counting. Architecture is one of the entries
    hidden for now, so the entry that still shows a dash is the front door:
    the dashboard's tiles carry the counts of the four blocks, and repeating
    one of them here would be a figure over no population of its own. The rule
    under test has not moved, only the entry it is asked of.
  */
  test('shows no invented number beside a destination with nothing to count', () => {
    render(<Shell view={DEFAULT_VIEW} onChange={() => {}}><p>body</p></Shell>)
    expect(screen.getByRole('button', { name: /^Home/ })).not.toHaveTextContent(/\d/)
  })

  test('counts what each entry has to count, from the model rather than from a literal', () => {
    render(<Shell view={DEFAULT_VIEW} onChange={() => {}}><p>body</p></Shell>)
    expect(screen.getByRole('button', { name: /Start from a situation/ })).toHaveTextContent(String(situations.length))
    expect(screen.getByRole('button', { name: /All agents/ })).toHaveTextContent(String(agents().length))
  })

  /*
    The rule is unchanged and only the entry it is checked against has moved:
    the nav marks where you are, and it must never mark somewhere you are not.
    It was checked against a block until the blocks left the nav.
  */
  test('marks the destination the visitor is on', () => {
    render(<Shell view={{ ...DEFAULT_VIEW, destination: 'agents' }} onChange={() => {}}><p>body</p></Shell>)
    expect(screen.getByRole('button', { name: /All agents/ })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('button', { name: /Start from a situation/ })).not.toHaveAttribute('aria-current')
  })

  test('marks the front door when that is where the visitor is', () => {
    render(<Shell view={DEFAULT_VIEW} onChange={() => {}}><p>body</p></Shell>)
    expect(screen.getByRole('button', { name: /^Home/ })).toHaveAttribute('aria-current', 'page')
  })

  test('changing destination clears the selection', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Shell view={{ ...DEFAULT_VIEW, selected: 'default-status' }} onChange={onChange}><p>body</p></Shell>)

    await user.click(screen.getByRole('button', { name: /All agents/ }))
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ destination: 'agents', selected: null }))
  })

  test('renders its children', () => {
    render(<Shell view={DEFAULT_VIEW} onChange={() => {}}><p>body</p></Shell>)
    expect(screen.getByText('body')).toBeInTheDocument()
  })

  test('states that the environment is synthetic', () => {
    render(<Shell view={DEFAULT_VIEW} onChange={() => {}}><p>body</p></Shell>)
    expect(screen.getByText(/Synthetic environment/i)).toBeInTheDocument()
  })

  /**
   * THE ONE-TIME NOTE TAKES ITS ROOM OUT OF THE SHELL, NOT OUT OF THE SCREEN'S
   * SCROLL PORT — AND UNTIL IT DID, EVERY SCREEN LOST 314 PIXELS TO IT.
   *
   * The note and the screen are the two children of `.shell__main`. That box
   * was a plain block with `overflow: hidden`, so on a first visit the note
   * pushed the screen 290px down while the screen went on asking for 100% of
   * the box: 854 pixels of screen starting 290 pixels into an 854 pixel area,
   * with the last 314 of it outside the clip. Not scrolled off — unreachable.
   * On the agent list that was five of the twelve rows; on any table it was the
   * foot of the list and the foot of the drawer beside it. And a first visit is
   * exactly the state a forwarded link produces for every new reader, which is
   * the state this whole environment is built to be read in.
   *
   * **Measured in a browser at 1440×900, read here.** jsdom lays nothing out,
   * so this cannot be asked of a rendered node: the numbers above came from
   * Chrome and what is pinned is the pair of declarations that produce them —
   * the box is a column, and the screen inside it is allowed to shrink below
   * the height it asks for. Take either away and the clipping comes back
   * silently.
   */
  test('the shell gives the note its own room and lets the screen shrink into what is left', () => {
    const styles = readFileSync(join(process.cwd(), 'src/styles/app.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

    /** What a selector declares for a property, taking the last rule that sets it. */
    function declared(selector: string, property: string): string | null {
      let value: string | null = null

      for (const [, selectors, body] of styles.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        const names = (selectors ?? '').split(',').map((name) => name.replace(/\s+/g, ' ').trim())
        if (!names.includes(selector)) continue
        const match = (body ?? '').match(new RegExp(`(?:^|;)\\s*${property}\\s*:\\s*([^;]+)`))
        if (match !== null) value = match[1]!.trim()
      }

      return value
    }

    expect(declared('.shell__main', 'display')).toBe('flex')
    expect(declared('.shell__main', 'flex-direction')).toBe('column')
    /*
      The screen asks for `height: 100%` — see `.workspace` — so without this it
      cannot shrink, and a flex item's automatic minimum is its own content
      anyway. This one declaration is the whole of the fix.
    */
    expect(declared('.shell__main > .workspace', 'min-height')).toBe('0')
  })
})
