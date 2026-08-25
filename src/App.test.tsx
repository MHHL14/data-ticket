import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from './App'
import { clearUnlock } from './gate/PasswordGate'
import { capabilityById } from './model/capabilities'

/**
 * Two tables share the requirements screen — the estate itself, and the
 * counted figures in the disclosure above it — so a query by role alone is
 * ambiguous. Both carry a name; this asks for the one that is the screen.
 */
function estateTable() {
  return screen.getByRole('table', { name: 'Attributes in the estate' })
}

/**
 * THE LANDING ROUTE IS THE DASHBOARD NOW, SO THE ESTATE HAS AN ADDRESS.
 *
 * Most of what follows is about the requirements block — its table, its
 * drawer, the keyboard on it — and it used to be reachable by rendering the
 * app and waiting. It is not the front door any more, so the tests that are
 * about it name it, and the two that are about *where a visitor arrives* say
 * so on their own below.
 */
/**
 * HOW A VISITOR REACHES A BLOCK NOW THAT THE FOUR ARE NOT NAVIGATION.
 *
 * These tests used to click the block's own entry in the side nav. The nav
 * offers two ways in instead — a situation, or an agent — and the blocks are
 * headings above the agent list. They did not become unreachable: the
 * dashboard heads a tile with each of the four and opens it, which is the path
 * a visitor with no link actually takes, so it is the path the tests take too.
 * A bare address still resolves as well, and that is pinned separately, because
 * links to all four have been shared.
 */
async function openBlock(user: ReturnType<typeof userEvent.setup>, label: string) {
  await user.click(screen.getByRole('button', { name: /^Home/ }))
  await user.click(screen.getByRole('button', { name: new RegExp(`^Open ${label}`) }))
}

async function enter(hash = '#/requirements') {
  const user = userEvent.setup()
  window.location.hash = hash
  render(<App />)
  await user.type(screen.getByLabelText('Password'), 'abn')
  await user.click(screen.getByRole('button', { name: 'Enter' }))
  return user
}

describe('App', () => {
  beforeEach(() => {
    clearUnlock()
    window.location.hash = ''
    /*
      A session survives a reload, which is the point of it — and would
      otherwise survive from one test into the next, so that a decision taken
      in one of them quietly moved the figures another one asserts on.
    */
    window.localStorage.clear()
  })

  test('the gate stands in front of the environment', () => {
    render(<App />)
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Password')).toBeInTheDocument()
  })

  /**
   * WHERE A VISITOR WITH NO LINK ARRIVES, AND WHERE ONE WITH THE OLD LINK DOES.
   *
   * This asserted that the requirements block was the landing view, which made
   * that block the front door — something the design says none of the four is.
   * The dashboard is the front door now. The block keeps its address, because
   * links to it have been shared and a shared finding that dies is a finding
   * wasted, so both halves are pinned rather than one.
   */
  test('the dashboard is the landing view', async () => {
    await enter('')
    expect(screen.getByRole('heading', { name: /Four blocks/, level: 1 })).toBeInTheDocument()
    expect(screen.getAllByTestId(/^tile-/)).toHaveLength(4)
  })

  test('the old landing route still resolves to the requirements block', async () => {
    await enter('#/requirements')
    expect(screen.getByRole('heading', { name: 'Requirements & Definitions', level: 1 })).toBeInTheDocument()
  })

  test('selecting an attribute opens the drawer and writes it to the URL', async () => {
    const user = await enter()
    await user.click(screen.getByRole('button', { name: /Default status of the instrument/ }))

    expect(screen.getByRole('complementary', { name: 'Default status of the instrument' })).toBeInTheDocument()
    expect(window.location.hash).toContain('sel=default-status')
  })

  /*
    This also asserted that the top bar's period switch came back at 2024-06.
    There is no top-bar period switch: the estate is not period-bound, so the
    month moved into the questions that have one — see ui/period.test.tsx,
    which pins both that the control is gone and that a link carrying an old
    `period=` still resolves. What this test is about is that a forwarded link
    reconstructs the screen and the open drawer, which it still does.
  */
  test('an opened URL restores the same view', async () => {
    await enter('#/requirements?sel=sme-indicator')

    expect(screen.getByRole('complementary', { name: 'SME indicator' })).toBeInTheDocument()
    expect(window.location.hash).toContain('sel=sme-indicator')
  })

  test('a forwarded link carrying the old period parameter still lands on its screen', async () => {
    await enter('#/requirements?sel=sme-indicator&period=2024-06')
    expect(screen.getByRole('complementary', { name: 'SME indicator' })).toBeInTheDocument()
  })

  /**
   * The nav puts a count beside every block, which is an invitation to click.
   * All four have a screen now, and the failure that costs the most has never
   * been an empty screen but a screen that contradicts the nav: Sourcing
   * marked current while the heading says Requirements. Every block must own
   * its heading.
   */
  test.each([
    ['requirements', 'Requirements & Definitions'],
    ['sourcing', 'Sourcing'],
    ['integration', 'Integration & Products'],
    ['quality', 'Quality, Controls & Lineage'],
  ])('the %s block renders a heading matching its nav label', async (block, label) => {
    window.location.hash = `#/${block}`
    const user = userEvent.setup()
    render(<App />)
    await user.type(screen.getByLabelText('Password'), 'abn')
    await user.click(screen.getByRole('button', { name: 'Enter' }))

    expect(screen.getByRole('heading', { name: label, level: 1 })).toBeInTheDocument()
  })

  /**
   * WHAT THIS TEST USED TO PIN NO LONGER EXISTS, SO IT PINS THE OPPOSITE.
   *
   * It moved twice — Sourcing until Sourcing had a screen, then Integration —
   * and each time it asserted that the one remaining block drew no table and
   * said so. There is no such block now: the fourth has a screen, so the
   * assertion has been replaced rather than relaxed. Every block draws its own
   * rows, and none of them borrows another's.
   */
  test('every block draws its own table rather than borrowing another block\'s', async () => {
    const user = await enter()
    expect(estateTable()).toBeInTheDocument()

    await openBlock(user, 'Quality, Controls & Lineage')
    expect(screen.getByRole('table', { name: 'Quality rules in force' })).toBeInTheDocument()
    expect(screen.queryByRole('table', { name: 'Attributes in the estate' })).not.toBeInTheDocument()
  })

  /**
   * The third block with a screen, and the second with two places inside it.
   * Both tabs have to be reachable and the tab has to reach the URL, or a
   * period's close found in a session cannot be sent to anybody.
   */
  test('the integration block renders its own screen, and the tab lands in the URL', async () => {
    const user = await enter()
    await openBlock(user, 'Integration & Products')

    expect(screen.getByRole('table', { name: 'Data products and the sets drawn from them' })).toBeInTheDocument()
    expect(window.location.hash).toContain('#/integration')

    await user.click(screen.getByRole('button', { name: 'Rebuilds' }))
    expect(screen.getByRole('table', { name: 'Rebuilds' })).toBeInTheDocument()
    expect(window.location.hash).toContain('tab=period')
  })

  /**
   * The chain has to be walkable, not merely readable. A visitor who reaches a
   * product and finds a step marked as undocumented has to be able to open
   * that step and be told what nobody wrote down — and to get back to the
   * product from it. One `sel=` parameter now names five kinds of object, so
   * this pins that the two the integration block holds resolve to their own
   * drawers rather than to each other's.
   */
  test('a product opens its drawer, a step in its chain opens that step, and the step leads back', async () => {
    const user = await enter('#/integration')

    await user.click(screen.getByRole('button', { name: 'the collateral and security product' }))
    expect(screen.getByRole('complementary', { name: 'the collateral and security product' })).toBeInTheDocument()
    expect(window.location.hash).toContain('sel=collateral-and-security')

    await user.click(screen.getByRole('button', { name: 'Realign the pledge identifiers' }))
    expect(screen.getByRole('complementary', { name: 'Realign the pledge identifiers' })).toBeInTheDocument()
    expect(screen.getByTestId('undocumented')).toHaveTextContent(/nobody has written down/i)

    /* Scoped to the drawer: the row behind it carries a button of the same
       name, which is the point — the panel and the table name one object. */
    const step = screen.getByRole('complementary', { name: 'Realign the pledge identifiers' })
    await user.click(within(step).getByRole('button', { name: 'the collateral and security product' }))
    expect(screen.getByRole('complementary', { name: 'the collateral and security product' })).toBeInTheDocument()
  })

  /**
   * The second block with a screen, and the first with two places inside it.
   * The tab has to reach the URL or a register found in a session cannot be
   * sent to anybody.
   */
  test('the sourcing block renders its own screen, and the tab lands in the URL', async () => {
    const user = await enter()
    await openBlock(user, 'Sourcing')

    expect(screen.getByRole('table', { name: 'Registers of record' })).toBeInTheDocument()
    expect(window.location.hash).toContain('#/sourcing')

    await user.click(screen.getByRole('button', { name: 'Delivering entities' }))
    expect(screen.getByRole('table', { name: 'Entities delivering into the estate' })).toBeInTheDocument()
    expect(window.location.hash).toContain('tab=entities')
  })

  /*
    The delivering-entities tab is one of the five screens whose question has a
    month in it, so a link carrying one still reconstructs it — but through the
    tab's own control, which is labelled with the tab's own question rather
    than with the words "reporting period".
  */
  test('a link to a tab reconstructs that tab, and the month it was asked at', async () => {
    await enter('#/sourcing?tab=entities&period=2024-06')

    expect(screen.getByRole('table', { name: 'Entities delivering into the estate' })).toBeInTheDocument()
    expect(screen.getByLabelText('Delivering in')).toHaveValue('2024-06')
  })

  /**
   * A selection means a different kind of object in each of the three places
   * that have rows now — an attribute, a register, an entity, a capability —
   * and the drawer that opens has to be decided by what the id resolves to
   * rather than by hoping.
   */
  test('a register and an entity each open their own drawer', async () => {
    const user = await enter()
    await openBlock(user, 'Sourcing')
    await user.click(screen.getByRole('button', { name: 'the arrears and past-due register' }))

    expect(window.location.hash).toContain('sel=arrears-register')
    expect(screen.getByRole('complementary', { name: 'the arrears and past-due register' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Delivering entities' }))
    await user.click(screen.getByRole('button', { name: 'Mainbank' }))

    expect(window.location.hash).toContain('sel=mainbank')
    expect(screen.getByRole('complementary', { name: 'Mainbank' })).toBeInTheDocument()
  })

  test('a link naming nothing this block holds explains itself there too', async () => {
    window.location.hash = '#/sourcing?sel=does-not-exist'
    const user = userEvent.setup()
    expect(() => render(<App />)).not.toThrow()
    await user.type(screen.getByLabelText('Password'), 'abn')
    await user.click(screen.getByRole('button', { name: 'Enter' }))

    expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
    expect(screen.getByTestId('unknown-selection')).toHaveTextContent('does-not-exist')
  })

  /**
   * An attribute id is meaningless beside a table of registers, and a register
   * id is meaningless beside a table of attributes. The nav already drops a
   * selection when the destination changes; this is that rule holding across
   * the two blocks that both have rows.
   */
  test('moving between the two built blocks drops a selection rather than carrying it across', async () => {
    const user = await enter()
    await user.click(screen.getByRole('button', { name: /Default status of the instrument/ }))
    await openBlock(user, 'Sourcing')

    expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
    expect(window.location.hash).not.toContain('sel=')
  })

  /**
   * AND THE PLACEHOLDER IT REPLACES IS GONE.
   *
   * This pinned that a block with no screen handed the visitor back to one
   * that had a screen, because nowhere in this environment may a path end in
   * something you cannot leave. There are no such paths left, so what it pins
   * now is the four tabs the fourth block holds and the fact that each of them
   * reaches the URL — which is the same promise one layer along.
   */
  test('the fourth block renders its own screen, and each of its tabs lands in the URL', async () => {
    window.location.hash = '#/quality'
    const user = userEvent.setup()
    render(<App />)
    await user.type(screen.getByLabelText('Password'), 'abn')
    await user.click(screen.getByRole('button', { name: 'Enter' }))

    expect(screen.getByRole('table', { name: 'Quality rules in force' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Coverage' }))
    expect(screen.getByRole('table', { name: 'Critical data elements and what stands over them' })).toBeInTheDocument()
    expect(window.location.hash).toContain('tab=coverage')

    await user.click(screen.getByRole('button', { name: 'Lineage' }))
    expect(screen.getByRole('figure', { name: /the chain for/i })).toBeInTheDocument()
    expect(window.location.hash).toContain('tab=lineage')
  })

  /**
   * The walk the whole plan was for: a figure on a screen, the chain behind
   * it, and a box on that chain opening the drawer of whatever kind of object
   * it turned out to be.
   */
  test('an attribute leads to its chain, and a node on the chain opens its own drawer', async () => {
    const user = await enter()
    await user.click(screen.getByRole('button', { name: /Collateral value at reporting date/ }))
    await user.click(screen.getByRole('button', { name: /Follow the chain end to end/ }))

    expect(window.location.hash).toContain('tab=lineage')
    expect(window.location.hash).toContain('node=attribute%3Acollateral-value')

    const figure = screen.getByRole('figure', { name: /the chain for/i })
    const register = within(figure).getAllByRole('button').find((node) => node.getAttribute('data-node')?.startsWith('source:'))!
    await user.click(register)

    expect(screen.getByRole('complementary')).toBeInTheDocument()
    expect(window.location.hash).toContain('sel=source%3A')
  })

  /**
   * ARRIVING WITHOUT A GUIDE.
   *
   * The unit tests in `ui/FirstVisit.test.tsx` pin what the note says and that
   * the dismissal is written down. What only the whole application can show is
   * the property the note lives or dies by: the estate is on screen behind it,
   * at the same moment, with nothing to dismiss first.
   */
  test('a first visit is explained without anything standing in front of the estate', async () => {
    await enter()

    expect(screen.getByTestId('first-visit')).toBeInTheDocument()
    expect(estateTable()).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  test('and the second visit is not explained at all', async () => {
    const user = await enter()
    await user.click(screen.getByRole('button', { name: /Start looking/i }))
    expect(screen.queryByTestId('first-visit')).not.toBeInTheDocument()

    /* A reload: the gate again, the environment again, and no explanation. */
    cleanup()
    clearUnlock()
    await enter()
    expect(screen.queryByTestId('first-visit')).not.toBeInTheDocument()
    expect(estateTable()).toBeInTheDocument()
  })

  /**
   * The provenance page exists so that it can be found. It has to be
   * reachable from wherever the visitor already is, and it has to be
   * forwardable — the answer to "did you make these up?" is the most likely
   * thing in this environment for somebody to send on to somebody else.
   */
  test('the provenance page is reachable from the shell and survives a copied link', async () => {
    const user = await enter()
    await user.click(screen.getByRole('button', { name: /Where these numbers come from/ }))

    expect(screen.getByRole('heading', { name: /Where these numbers come from/i, level: 1 })).toBeInTheDocument()
    expect(window.location.hash).toContain('about=1')
    expect(screen.queryByRole('table')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Back to/ }))
    expect(estateTable()).toBeInTheDocument()
    expect(window.location.hash).not.toContain('about=1')
  })

  /**
   * A URL is typed, truncated, forwarded and hand-edited, and attributeById
   * throws on an unknown id. The environment must not fall through the floor,
   * and it must not silently ignore the request either: the visitor asked for
   * something specific and is owed an explanation of why they are looking at
   * the list instead.
   */
  test('a link naming an attribute the estate does not hold explains itself', async () => {
    window.location.hash = '#/requirements?sel=does-not-exist'
    const user = userEvent.setup()
    expect(() => render(<App />)).not.toThrow()
    await user.type(screen.getByLabelText('Password'), 'abn')
    await user.click(screen.getByRole('button', { name: 'Enter' }))

    expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
    expect(estateTable()).toBeInTheDocument()
    expect(screen.getByTestId('unknown-selection')).toHaveTextContent('does-not-exist')
  })

  /**
   * Typing is not navigating. Every keystroke went through change(), and
   * assigning to location.hash pushes a history entry, so a ten-character
   * query cost ten entries and back became one press per character. The first
   * keystroke still pushes — starting a search is a move — and the rest
   * replace.
   */
  test('a search occupies one history entry however long the query gets', async () => {
    const user = await enter()
    const before = window.history.length

    await user.type(screen.getByRole('searchbox'), 'collateral')

    expect(window.location.hash).toContain('q=collateral')
    expect(window.history.length - before).toBeLessThanOrEqual(1)
  })

  /**
   * THE TWO WAYS IN, WHICH ARE THE FIRST THING A VISITOR IS OFFERED NOW.
   *
   * A destination the nav can reach and the app cannot render is a stack trace
   * in front of the people this is being shown to, which is the one failure
   * nothing else here can survive. Both entrances therefore have a screen, and
   * each screen owns the heading its nav entry promised — the nav marking one
   * thing current above a heading naming another is the same contradiction
   * arriving by a quieter door.
   */
  test('both ways in are reachable and each owns its heading', async () => {
    const user = await enter()

    await user.click(screen.getByRole('button', { name: /Start from a situation/ }))
    expect(screen.getByRole('heading', { level: 1, name: 'Start from a situation' })).toBeInTheDocument()
    expect(window.location.hash).toContain('situations')

    await user.click(screen.getByRole('button', { name: /All agents/ }))
    expect(screen.getByRole('heading', { level: 1, name: 'All agents' })).toBeInTheDocument()
    expect(window.location.hash).toContain('agents')
  })

  test('a link straight to one of the two ways in opens it', async () => {
    await enter('#/situations')
    expect(screen.getByRole('heading', { level: 1, name: 'Start from a situation' })).toBeInTheDocument()
  })

  /**
   * AND A LINK STRAIGHT TO ONE OF THE EIGHT OPENS THE CHAIN ITSELF.
   *
   * A situation runs through the same shell an action does, so what is pinned
   * here is only that the address reaches it — with its own heading, its star,
   * and the agents its chain names.
   */
  test('a link to one of the eight situations opens its chain', async () => {
    await enter('#/situations?sel=source-a-data-gap')

    expect(screen.getByRole('heading', { level: 1, name: 'Situation Source a data gap' })).toBeInTheDocument()
    expect(screen.getByTestId('action-source-a-data-gap')).toHaveTextContent('Availability & readiness agent')
  })

  /**
   * A situation id nothing declares lands on the list rather than on a stack
   * trace — the rule every lookup reached from a URL follows here, because an
   * address is typed, truncated and forwarded.
   */
  test('a link naming a situation that does not exist lands on the list of them', async () => {
    await enter('#/situations?sel=does-not-exist')
    expect(screen.getByRole('heading', { level: 1, name: 'Start from a situation' })).toBeInTheDocument()
  })

  /**
   * THE FOUR BLOCKS LEFT THE NAV AND KEPT THEIR ADDRESSES.
   *
   * Links to all four have been shared, and this project has already recorded
   * what a shared finding that dies costs. So the test is deliberately in two
   * halves: nothing in the nav points at a block any more, *and* every one of
   * the four still resolves to its own screen from a bare address.
   */
  test.each([
    ['requirements', 'Requirements & Definitions'],
    ['sourcing', 'Sourcing'],
    ['integration', 'Integration & Products'],
    ['quality', 'Quality, Controls & Lineage'],
  ])('a shared link to the %s block still lands on it, with nothing in the nav pointing there', async (block, label) => {
    await enter(`#/${block}`)

    expect(screen.getByRole('heading', { name: label, level: 1 })).toBeInTheDocument()
    /* The side nav by its own name: a block screen draws navs of its own, for its tabs. */
    const nav = screen.getByRole('navigation', { name: /two ways in/ })
    expect(within(nav).queryByRole('button', { name: new RegExp(label) })).toBeNull()
  })

  /**
   * And the click path to each of the four, because an address is not a way in
   * for somebody who has not been sent one. The dashboard is where a visitor
   * with no link arrives and it opens all four.
   */
  test('the dashboard still opens every block', async () => {
    const user = await enter('#/home')

    for (const label of ['Requirements & Definitions', 'Sourcing', 'Integration & Products', 'Quality, Controls & Lineage']) {
      expect(screen.getByRole('button', { name: new RegExp(`^Open ${label}`) })).toBeInTheDocument()
    }

    await user.click(screen.getByRole('button', { name: /^Open Sourcing/ }))
    expect(screen.getByRole('heading', { level: 1, name: 'Sourcing' })).toBeInTheDocument()
  })

  /**
   * FOUR ADDRESSES THAT NOTHING IN THE NAV POINTS AT ANY MORE, AND ALL FOUR
   * STILL RESOLVE.
   *
   * These four used to be nav entries, in two groups below the ways in, and
   * this test used to click them. They are hidden for now — see `SideNav.tsx`
   * for the whole of why, and for what it costs — and hidden is not removed:
   * links to all four have been shared, and a shared finding that dies is a
   * finding wasted.
   *
   * Which makes this the test that matters most about the hiding. A nav entry
   * taken away is one thing a reader can see; an address quietly stopping
   * resolving is a link somebody sends round that lands on nothing, and nobody
   * finds out until it is in front of the people it was sent to. So every one
   * of the four is asked for by its bare address and has to draw its own
   * screen.
   */
  test.each([
    ['#/to-be-built', 'To be built'],
    ['#/architecture', 'Architecture'],
    ['#/initiatives', 'Initiatives'],
    ['#/decided', 'What you decided'],
  ])('a shared link to %s still lands on it, with nothing in the nav pointing there', async (hash, heading) => {
    await enter(hash)

    expect(screen.getByRole('heading', { level: 1, name: heading })).toBeInTheDocument()
    expect(window.location.hash).toContain(hash.replace('#/', ''))
    const nav = screen.getByRole('navigation', { name: /two ways in/ })
    expect(within(nav).queryByRole('button', { name: new RegExp(heading) })).toBeNull()
  })

  /**
   * ALL FOUR ACTIONS THAT HAVE A SCREEN, EACH REACHED FROM ITS OWN BLOCK.
   *
   * These were the four "ways in" — a navigation group of their own, so a
   * visitor picked a way in and *then* a block. They are actions inside the
   * block that owns the work now. What the test is about is unchanged: an
   * action a screen offers and the app cannot render is a stack trace in front
   * of the people this is being shown to, and one that renders somebody else's
   * screen is the nav disagreeing with the screen.
   *
   * Run and Prove no longer print a month in their heading either: the month
   * is part of the question they ask, in a control below the title.
   *
   * **All four headings are the name of the work now, and three of them were
   * wrong before.** They read *Explore*, *Change*, *Run the month* and *Prove
   * it* — the names of a navigation group that no longer exists, and never what
   * any of the screens was about. An action declared to the shell titles itself
   * with the name of the work, which is the same words as the button that
   * opened it, so a visitor arriving on a forwarded link reads what they are
   * looking at rather than the name of a place.
   */
  test.each([
    ['requirements', 'Search the repository', 'Search the repository', 'explore'],
    ['requirements', 'Derive data requirements', 'Derive data requirements', 'change'],
    ['quality', 'Run the checks', 'Run the checks', 'run'],
    ['quality', 'Assemble the evidence pack', 'Assemble the evidence pack', 'prove'],
  ])('%s · %s opens its screen and lands in the URL', async (block, button, heading, trigger) => {
    const user = await enter(`#/${block}`)
    const panel = screen.getByTestId(`block-actions-${block}`)
    await user.click(within(panel).getByRole('button', { name: button }))

    expect(screen.getByRole('heading', { level: 1, name: heading })).toBeInTheDocument()
    expect(window.location.hash).toContain(`do=${trigger}`)
    expect(window.location.hash).toContain(block)
  })

  /**
   * And where the visitor comes out. Before any decision it has to say so
   * plainly rather than render four empty panels — a management team member who
   * read rather than clicked is owed a sentence, not a blank.
   */
  test('the closing screen is empty but explained', async () => {
    await enter('#/decided')

    expect(screen.getByRole('heading', { level: 1, name: 'What you decided' })).toBeInTheDocument()
    expect(screen.getByTestId('decided-empty')).toHaveTextContent(/have not decided anything yet/i)
  })

  /**
   * A selection is an attribute on one side of that boundary and a capability
   * on the other. Carrying one across would open a drawer about something the
   * screen underneath has never heard of.
   */
  test('leaving for an entrance drops a selected attribute rather than carrying it across', async () => {
    const user = await enter()
    await user.click(screen.getByRole('button', { name: /Default status of the instrument/ }))
    await user.click(screen.getByRole('button', { name: /^All agents/ }))

    expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
    expect(window.location.hash).not.toContain('sel=')
  })

  test('closing the drawer clears it from the URL', async () => {
    const user = await enter()
    await user.click(screen.getByRole('button', { name: /Default status of the instrument/ }))
    await user.click(screen.getByRole('button', { name: 'Close' }))

    expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
    expect(window.location.hash).not.toContain('sel=')
  })

  /**
   * The investment list has rows to select too, and what a row opens there is
   * a capability rather than an attribute. Both drawers are the same column of
   * the same grid, so the one that opens has to be decided by where the
   * visitor is — a list that reported a selection nothing rendered would be
   * the nav disagreeing with the screen all over again.
   */
  test('selecting a capability underneath opens its drawer and writes it to the URL', async () => {
    const user = await enter('#/to-be-built')
    await user.click(screen.getAllByRole('button', { name: /needed in/i })[0]!)

    expect(window.location.hash).toContain('sel=smart-control-framework')
    expect(screen.getByRole('complementary', { name: 'Smart Control Framework' })).toBeInTheDocument()
  })

  /**
   * All three of the destinations underneath have screens now, and each has to
   * render its own rather than borrow another's. The heading test above proves
   * the title; this proves there is something behind it.
   */
  test('the underneath destinations each render their own screen', async () => {
    await enter('#/to-be-built')
    expect(screen.getByRole('table', { name: 'Capabilities still to be built' })).toBeInTheDocument()

    cleanup()
    clearUnlock()
    await enter('#/architecture')
    expect(screen.getAllByTestId('band-label')).toHaveLength(4)

    cleanup()
    clearUnlock()
    await enter('#/initiatives')
    expect(screen.getByTestId('crossings')).toBeInTheDocument()
  })

  /**
   * A capability is a capability wherever it is selected. The drawer used to be
   * mounted only for the investment list, so a chip clicked on the architecture
   * drawing wrote an id into the URL that nothing on the page rendered — the
   * nav disagreeing with the screen, one layer down.
   */
  test('a capability selected on the drawing opens the same drawer', async () => {
    const user = await enter('#/architecture')
    await user.click(screen.getAllByTestId('capability-node')[0]!)

    expect(window.location.hash).toContain('sel=')
    expect(screen.getByRole('complementary')).toBeInTheDocument()
  })

  /**
   * The walk this whole layer was built for: an answer on a screen, the
   * capability that would produce it, and the investment case for building it.
   * Three screens that each know their own job and nothing about each other,
   * joined by one id in the URL.
   */
  test('an attribute answer leads to the capability behind it', async () => {
    const user = await enter()
    await user.click(screen.getByRole('button', { name: /Default status of the instrument/ }))
/*
      The robot sits inside the button, so the control is named for the mark and
      then for the agent — see `ui/icons.tsx`. A register in the same position
      carries no mark and is named by its name alone, which is the distinction
      being made rather than an inconsistency.
    */
    await user.click(screen.getByRole('button', { name: `Agent ${capabilityById('frim-bldm-proposal').name}` }))

    expect(window.location.hash).toContain('to-be-built')
    expect(window.location.hash).toContain('sel=frim-bldm-proposal')
    expect(screen.getByRole('complementary', { name: capabilityById('frim-bldm-proposal').name })).toBeInTheDocument()
  })

  /**
   * The graph is only walkable if a dependency opens the next drawer, and the
   * next drawer has to be the one the URL then names — otherwise the link a
   * visitor forwards reconstructs the screen they started from.
   */
  test('a dependency in the capability drawer opens the capability it names', async () => {
    window.location.hash = '#/to-be-built?sel=frim-bldm-proposal'
    const user = userEvent.setup()
    render(<App />)
    await user.type(screen.getByLabelText('Password'), 'abn')
    await user.click(screen.getByRole('button', { name: 'Enter' }))

    await user.click(screen.getByRole('button', { name: 'Structured lexicon index' }))

    expect(window.location.hash).toContain('sel=structured-lexicon-index')
    expect(screen.getByRole('complementary', { name: 'Structured lexicon index' })).toBeInTheDocument()
  })
})

/**
 * THE ONE THAT PROVES THE SESSION LAYER FROM THE OUTSIDE.
 *
 * Every test of `withSession` proves a decision moves a figure. None of them
 * proves a *visitor* moves one: that they can take a decision on one screen
 * and find that three other screens have moved because of it. That is the
 * whole difference between a decision landing and a button lighting up, and
 * it is only observable end to end.
 */
describe('a decision taken in one place', () => {
  beforeEach(() => {
    clearUnlock()
    window.location.hash = ''
    window.localStorage.clear()
  })

  const NUMBERS = /\D/g

  function navCount(label: RegExp): number {
    return Number((screen.getByRole('button', { name: label }).textContent ?? '').replace(NUMBERS, ''))
  }

  /**
   * The approval queue's figure, which used to sit beside Explore in the nav
   * and now sits beside the action it counts. Still drawn by a component that
   * has never heard of the screen the decision is taken on, which is the point
   * of reading it: a count that moved only where the decision was taken would
   * be a button lighting up rather than a decision landing.
   */
  function queueCount(): number {
    return Number((screen.getByTestId('action-count-search-the-repository').textContent ?? '').replace(NUMBERS, ''))
  }

  /**
   * Into the requirements block's Explore action, and all the way to the answer.
   *
   * The search is an action in the shell now rather than a screen of its own,
   * so reaching the decision means supplying what the agents need and setting
   * them going — which is the sequence a visitor performs, and therefore the
   * one this test should perform. The decision itself is unchanged: a term
   * nobody has agreed, offered against the near miss that surfaced it.
   */

  /**
   * THE ARGUMENT BEHIND A ROW, WHICH IS WHERE A DECISION IS TAKEN NOW.
   *
   * An outcome is a table rather than a stack of cards — at a thousand
   * requirements nobody decides row by row — so the three buttons are not printed
   * a thousand times over. They are on the card the row opens, and reaching them
   * is one click on the row, which is the sequence a visitor performs.
   */
  async function openTheRowWaitingOnYou(user: ReturnType<typeof userEvent.setup>, inside?: HTMLElement) {
    const row = await waitFor(
      () => {
        const found = (inside === undefined ? screen : within(inside))
          .getAllByRole('row')
          .find((candidate) => {
            const standing = candidate.getAttribute('data-row-standing')
            return standing !== null && standing !== 'ready'
          })
        if (found === undefined) throw new Error('no row in this outcome is waiting on anybody')
        return found
      },
      { timeout: 6_000 },
    )
  
    await user.click(within(row).getAllByRole('button')[0]!)
    return row
  }

  async function openTheQueue(user: ReturnType<typeof userEvent.setup>) {
    const panel = screen.getByTestId('block-actions-requirements')
    await user.click(within(panel).getByRole('button', { name: 'Search the repository' }))

    await user.clear(screen.getByLabelText('The concept, in your words'))
    await user.type(screen.getByLabelText('The concept, in your words'), 'IFRS 9 lifetime')
    await user.click(screen.getByRole('button', { name: 'Search the repository' }))
  }

  function termsInForce(): number {
    return Number((screen.getByTestId('caption-conflicts').textContent ?? '').match(/of the (\d+) terms/)![1])
  }

  test('moves every figure that depends on it, on every screen that shows one', async () => {
    const user = await enter()

    /* Where the estate stands before anybody decides anything. */
    await user.type(screen.getByLabelText('Search attributes, terms and consumers'), 'IFRS 9 lifetime')
    const before = within(estateTable()).getAllByRole('row')[1]!
    expect(before).toHaveTextContent('In approval')
    expect(before).toHaveTextContent('Have the data, not the concept')

    const inForceBefore = termsInForce()
    const waitingBefore = queueCount()
    expect(waitingBefore).toBeGreaterThan(0)

    /* The decision, taken inside the action, beside the answer that prompted it. */
    await openTheQueue(user)
    /* The agents report one after another, deliberately and visibly, so the card takes a moment to arrive. */
    await openTheRowWaitingOnYou(user)
    await user.click(screen.getByRole('button', { name: 'Accept' }))

    /*
      Two: the screen the decision was taken on. The near miss that offered it
      was "the data arrives and nobody has agreed what it means", and it is not
      a near miss any more — so the row is gone, and what the visitor gets for
      having acted is the counted statement of what moved rather than a card
      sitting there ticked.
    */
    expect(screen.getByTestId('action-stage-changed')).toHaveTextContent('Terms in force in the lexicon')
    expect(screen.getByTestId('session-count')).toHaveTextContent('1 decision')

    /* Three: the requirements list — the lexicon in force, the row's status, and its degree. */
    await user.click(screen.getByRole('button', { name: /Back to Requirements & Definitions/ }))
    expect(termsInForce()).toBe(inForceBefore + 1)

    /* One: the queue's own figure, beside the action it counts. */
    expect(queueCount()).toBe(waitingBefore - 1)

    const after = within(estateTable()).getAllByRole('row')[1]!
    expect(after).not.toHaveTextContent('In approval')
    expect(after).not.toHaveTextContent('Have the data, not the concept')

    /* Four: the drawer behind the row, which answers the same question in words. */
    await user.click(within(after).getByRole('button', { name: /PD — IFRS 9 lifetime/ }))
    const drawer = screen.getByRole('complementary', { name: /PD — IFRS 9 lifetime/ })
    expect(drawer).not.toHaveTextContent('the term sat in the approval queue at this period')
  })

  /**
   * And reset puts every one of them back, which is what makes a shared link
   * usable by the next person who opens it.
   */
  test('and reset returns every one of them to where it started', async () => {
    const user = await enter()
    await user.type(screen.getByLabelText('Search attributes, terms and consumers'), 'IFRS 9 lifetime')
    const inForceBefore = termsInForce()
    const waitingBefore = queueCount()

    await openTheQueue(user)
    await openTheRowWaitingOnYou(user)
    await user.click(screen.getByRole('button', { name: 'Accept' }))

    await user.click(screen.getByRole('button', { name: 'Reset' }))
    await user.click(screen.getByRole('button', { name: 'Discard them' }))

    await user.click(screen.getByRole('button', { name: /Back to Requirements & Definitions/ }))
    expect(queueCount()).toBe(waitingBefore)
    expect(termsInForce()).toBe(inForceBefore)
  })
})
