import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AgentsView } from './AgentsView'
import { agents, agentsUnder, onlyInAChain, whatYouDoWith } from '../model/agents'
import { soloActionsFor } from '../model/actions'
import { opensARunOfItsOwn, soloRunFor } from '../solo'
import { blocks } from '../model/blocks'
import { DEFAULT_VIEW } from '../routes'

function show() {
  const onChange = vi.fn()
  render(<AgentsView view={{ ...DEFAULT_VIEW, destination: 'agents' }} onChange={onChange} />)
  return { onChange, user: userEvent.setup() }
}

/**
 * THE STYLESHEET, READ, BECAUSE TWO OF THE CLAIMS THIS SCREEN MAKES ARE CLAIMS
 * ABOUT HOW IT IS SET AND jsdom LAYS NOTHING OUT.
 *
 * *The second column is the agent's own line, in italic* and *a row is one
 * line high* are not decorations, they are the two properties the whole
 * argument of this screen rests on — a reader scans down a column of italic
 * imperatives, and twelve rows of two lines is a screen you scroll rather than
 * a list you scan. Neither can be asked of a rendered node here: nothing in
 * this environment sets an inline style, so `getComputedStyle` answers about a
 * stylesheet jsdom has never loaded.
 *
 * Reading the declaration is the honest alternative and it is the pattern
 * `styles/contrast.test.ts` already uses: it checks the rule that is written
 * rather than an impression of the result. Comments are stripped first, or a
 * property named inside one of this stylesheet's long explanations would
 * answer for the rule below it.
 */
const STYLES = readFileSync(join(process.cwd(), 'src/styles/app.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

/**
 * What a selector ends up declaring for a property: the last value any rule
 * naming it sets, which is what the cascade would arrive at for rules of equal
 * weight in one file. Null where nothing sets it at all.
 */
function declared(selector: string, property: string): string | null {
  let value: string | null = null

  for (const [, selectors, body] of STYLES.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const names = (selectors ?? '').split(',').map((name) => name.replace(/\s+/g, ' ').trim())
    if (!names.includes(selector)) continue

    const match = (body ?? '').match(new RegExp(`(?:^|;)\\s*${property}\\s*:\\s*([^;]+)`))
    if (match !== null) value = match[1]!.trim()
  }

  return value
}

describe('AgentsView', () => {
  test('owns the heading the nav entry promises', () => {
    show()
    expect(screen.getByRole('heading', { level: 1, name: 'All agents' })).toBeInTheDocument()
  })

  /**
   * The nav says twelve. A screen behind a counted nav figure that lists
   * eleven of them is the nav disagreeing with the screen, so the screen lists
   * whatever the catalogue files as an agent rather than a set written out
   * here.
   */
  test('lists every agent the catalogue files as one', () => {
    show()

    for (const agent of agents()) {
      expect(screen.getByText(agent.name)).toBeInTheDocument()
    }
    expect(screen.getAllByTestId('agent')).toHaveLength(agents().length)
  })

  /**
   * WHERE THE FOUR BLOCKS WENT.
   *
   * They stopped being navigation and became these headings. The estate's
   * structure has to stay visible — a visitor who knew this bank as four
   * blocks must still find their bearings — and it has to stay visible in the
   * estate's own order, because a fifth arrangement of the same four names is
   * one more thing to learn.
   */
  test('groups the twelve under the four blocks, in the estate’s own order', () => {
    show()

    const headings = screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)
    expect(headings).toEqual(blocks.map((block) => block.label))
  })

  test('each agent sits under the block it is listed beneath', () => {
    show()

    for (const block of blocks) {
      const section = screen.getByTestId(`block-${block.id}`)
      for (const agent of agentsUnder(block.id)) {
        expect(within(section).getByText(agent.name)).toBeInTheDocument()
      }
    }
  })

  /**
   * The integrated workflow is one of the selected use cases and it is not an
   * agent you click — it is the environment itself. Drawn here it would read as
   * a thirteenth thing to run, and a visitor would go looking for the screen
   * where you run the whole department.
   */
  test('does not draw the integrated workflow as a thirteenth agent', () => {
    show()
    expect(screen.queryByText('One integrated workflow')).toBeNull()
  })

  /**
   * THE ROW IS THREE THINGS, AND THE SECOND OF THEM IS WHY ANYBODY OPENS THIS
   * SCREEN.
   *
   * A robot so the kind of thing is legible without reading, the name, and one
   * imperative line saying what a person does with it. The line is asked for by
   * value rather than by shape, because it is the owners' own wording and a
   * test that only checked *something italic is there* would pass on the
   * investment sentence having been pasted in.
   */
  test('every row carries its robot and the line saying what you do with it', () => {
    show()

    for (const agent of agents()) {
      const row = screen.getByText(agent.name).closest('li')
      expect(row).not.toBeNull()
      expect(within(row as HTMLElement).getByRole('img', { name: 'Agent' })).toBeInTheDocument()
      expect(within(row as HTMLElement).getByText(whatYouDoWith(agent.id))).toBeInTheDocument()
    }
  })

  /**
   * WHAT A ROW OPENS, WHERE IT OPENS ANYTHING.
   *
   * An action in which this agent is the whole of the work, and never one that
   * would set three others going that nobody asked for. Read off the
   * declarations rather than written here, so a row can never claim an action
   * the model does not hold.
   */
  test('a row with one action of its own opens it, in the block that owns it', async () => {
    const { onChange, user } = show()
    const [action] = soloActionsFor('dq-monitoring')

    await user.click(screen.getByRole('button', { name: action?.button }))

    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ destination: action?.block, do: action?.trigger, selected: null }),
    )
  })

  test('every agent offers every run in which it is the whole of the work, and nothing else', () => {
    show()

    for (const agent of agents()) {
      const row = screen.getByText(agent.name).closest('li') as HTMLElement
      const offered = within(row)
        .queryAllByRole('button')
        /*
          The ⓘ beside the name is not one of this row's offers. Every agent
          carries one wherever its name stands on a screen and it opens the
          panel that says what the agent needs and what it cannot do; this
          claim is about which pieces of work a row can start, so it counts the
          controls in the column that starts them.
        */
        .filter((button) => button.closest('.agents__opens') !== null)
        .map((button) => button.textContent)

      /*
        Both kinds of door, in the order the row draws them: the actions of the
        fifteen in which this agent is the whole of the work, and then its own
        run where one is declared. Read off the declarations rather than written
        here, so a row can never claim work the model does not hold.
      */
      const own = soloRunFor(agent.id)
      expect(offered).toEqual([
        ...soloActionsFor(agent.id).map((action) => action.button),
        ...(own === null ? [] : [own.button]),
      ])
    }
  })

  /**
   * A RUN OF ITS OWN OPENS AT THIS ENTRANCE, UNDER THE AGENT'S OWN NAME.
   *
   * The same shape the other entrance uses for a situation — the door stays
   * where the list is and the selection names the thing — so that a run of one
   * agent is forwardable as an address like everything else here. And the
   * trigger is cleared with the rest: a `do=` carried across from a block would
   * leave the URL naming an action inside an entrance that has none.
   */
  test('a row with a run of its own opens it here, naming the agent', async () => {
    const { onChange, user } = show()
    const own = soloRunFor('availability-readiness')!

    await user.click(screen.getByRole('button', { name: own.button }))

    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ destination: 'agents', selected: own.id, do: undefined }),
    )
  })

  /**
   * A ROW THAT GOES NOWHERE SAYS WHY, IN THAT AGENT'S OWN WORDS.
   *
   * One row does, and only one. It said *only alongside other agents* while
   * eight of the twelve went nowhere, which was a shrug — true of most of the
   * list, identical on seven rows, and actionable for nobody. What stands there
   * now is the reason this particular agent has none, which a reader can do
   * something with: it is not that nothing has been built here, it is that the
   * thing that would answer its question was not selected.
   *
   * Neither may ever be drawn as a control that does nothing. This
   * environment's one unbreakable rule is that the screen and the thing
   * pointing at it never disagree.
   */
  test('the row that opens nothing says why, and no other row says anything there', () => {
    show()

    for (const agent of agents()) {
      const why = onlyInAChain(agent.id)

      if (why === null) {
        expect(screen.queryByTestId(`nowhere-${agent.id}`)).toBeNull()
        continue
      }

      expect(screen.getByTestId(`nowhere-${agent.id}`).textContent).toBe(why)
      /* And it is not a control: a row that looked pressable and did nothing is the one thing this screen may not draw. */
      const row = screen.getByText(agent.name).closest('li') as HTMLElement
      expect(within(row).queryAllByRole('button').filter((button) => button.closest('.agents__opens') !== null)).toEqual(
        [],
      )
    }
  })

  /**
   * AND THE REASON IS NOT A LINE THAT WOULD FIT ANY OF THE TWELVE.
   *
   * The failure this replaces is not a missing sentence, it is a sentence that
   * says nothing — so what is asked is that the words on the screen are about
   * this agent's own boundary rather than about the shape of the list.
   */
  test('the reason on that row is about that agent rather than about the list', () => {
    show()

    for (const agent of agents()) {
      const why = onlyInAChain(agent.id)
      if (why === null) continue

      const said = screen.getByTestId(`nowhere-${agent.id}`).textContent ?? ''
      expect(said).not.toMatch(/only alongside other agents|no action runs it|not built/i)
      expect(said.length).toBeGreaterThan('only alongside other agents'.length)
    }
  })

  /** And the count in the note is counted off the same declarations the rows are. */
  test('the note counts the rows that open, rather than asserting a figure', () => {
    show()

    /*
      BOTH FIGURES ARE COUNTED OFF THE ROWS UNDERNEATH THEM, NOT OFF THE MODEL
      BESIDE THEM.

      A literal that happens to be right today is indistinguishable from a count
      when it is compared against the same model the screen read — twelve
      against twelve passes either way. So the sentence is read against what is
      actually drawn: how many rows there are, and how many of them offer
      anything. That is the disagreement the note exists to be incapable of.
    */
    const rows = screen.getAllByTestId('agent')
    const opening = rows.filter((row) =>
      within(row)
        .queryAllByRole('button')
        .some((button) => button.closest('.agents__opens') !== null),
    )

    expect(screen.getByTestId('how-many-open').textContent).toBe(
      `${opening.length} of the ${rows.length} open a run of their own.`,
    )
    /* And the model agrees with the screen, which is the other direction of the same claim. */
    expect(opening).toHaveLength(agents().filter((agent) => opensARunOfItsOwn(agent.id)).length)
  })

  /**
   * ONE SCREEN AT 1440×900, WHICH IS AN ACCEPTANCE CRITERION RATHER THAN A
   * PREFERENCE.
   *
   * A list you scroll is a list you no longer scan, and the whole claim of this
   * door is that a visitor sees all twelve and picks. jsdom lays nothing out,
   * so what is pinned here is the thing that decides the height: every row is
   * one grid row of three cells, and no heading carries a line under it. The
   * measurement itself was made against the real stylesheet at that size.
   */
  test('nothing on the screen costs a second line', () => {
    show()

    for (const row of screen.getAllByTestId('agent')) {
      expect(row.children).toHaveLength(3)
    }
  })

  /**
   * AND A ROW IS ONE LINE HIGH BECAUSE THE NAME CANNOT WRAP, NOT BECAUSE THE
   * COLUMN HAPPENS TO BE WIDE ENOUGH FOR IT.
   *
   * The count of cells above says a row is three things; it does not say any of
   * them is one line. What kept them one line was a column set at 34ch against
   * a longest name of 33 characters — 5% of headroom, measured in a face that
   * is not installed on every machine this renders on, and nothing anywhere
   * checking it. A slightly wider fallback face, or a thirteenth agent with a
   * longer name, and the first cell wraps: the row becomes two lines, the
   * twelve stop fitting in one screen, and every test in this file goes on
   * passing.
   *
   * So both halves are stated. The name is set never to wrap, which is the
   * property the design actually wants — and because that could otherwise push
   * a long name across its neighbour, the two figures are checked against each
   * other in the units the column is declared in. `ch` is the width of a zero,
   * and a digit is wider than the lower-case letters these names are mostly
   * made of, so a name shorter than the column in characters is comfortably
   * shorter than it in any face.
   */
  test('an agent’s name is set never to wrap, and the column is wide enough that it need not', () => {
    expect(declared('.agents__name', 'white-space')).toBe('nowrap')

    const columns = declared('.agents__row', 'grid-template-columns')
    expect(columns).not.toBeNull()

    const width = Number((columns ?? '').match(/^(\d+)ch/)?.[1])
    expect(Number.isInteger(width)).toBe(true)

    const longest = agents().reduce((worst, agent) => Math.max(worst, agent.name.length), 0)

    /*
      PLUS FOUR, BECAUSE COUNTING CHARACTERS AGAINST `ch` IS NOT THE SAME
      MEASUREMENT AND THIS SCREEN HAS NOW PROVED IT.

      The paragraph above argued that a name shorter than the column in
      characters is comfortably shorter than it in any face, on the grounds
      that `ch` is the width of a zero and a digit is wider than the lower-case
      letters these names are mostly made of. Rendered in Chrome at both
      1280×800 and 1440×900, the longest of the twelve — thirty-three
      characters against a column of thirty-four — came out at 265px in a
      258px cell and hung seven pixels into the gap beside it. The face is
      metric-compatible with the one this is designed in, so that is not a
      fallback artefact: it is what the shipped screen does.

      What the argument missed is that this particular name is not mostly
      lower-case. Four capitals, an ampersand and a robot are each wider than a
      zero, and enough of them in one name outruns the slack. So the headroom
      is stated in the same units as the column and set from what the overrun
      actually cost, rounded up — a thirteenth agent, or a rename, now has to
      clear the column by four characters rather than merely reach it.
    */
    expect(longest + 4).toBeLessThanOrEqual(width)
  })

  /**
   * THE SECOND COLUMN IS ITALIC, WHICH IS THE DIFFERENCE BETWEEN THE AGENT'S
   * OWN LINE AND THE SCREEN'S SENTENCE ABOUT IT.
   *
   * The test above asks that the words are there. This asks that they are set
   * apart from the name beside them — twelve lines in the owners' own
   * imperative, read down as a column, rather than twelve continuations of the
   * names in front of them. A reader scanning for what they came to do is
   * reading that column, and it only reads as a column while it is set
   * differently from the one to its left.
   */
  test('what you do with it is set in the agent’s own voice rather than the screen’s', () => {
    expect(declared('.agents__does', 'font-style')).toBe('italic')
  })

  /**
   * The four block subtitles went with the three on the other entrance. These
   * names are the bank's own vocabulary and land without help; a line
   * underneath was the screen explaining its heading rather than being the
   * screen, and four of them cost four lines of the height this list has to fit
   * inside.
   */
  test('no block heading carries a line explaining it', () => {
    show()

    for (const block of blocks) {
      expect(screen.queryByText(block.question)).toBeNull()
    }
  })
})
