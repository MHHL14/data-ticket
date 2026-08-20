import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ExploreView, touchpoints } from './ExploreView'
import { declaredTouchpoints } from '../touchpointDeclarations'
import { SessionProvider } from '../../ui/SessionContext'
import { DEFAULT_VIEW, type ViewState } from '../../routes'
import { termsAwaitingApproval } from '../../model/proposals'
import { entities, deliversIn } from '../../model/entities'
import { CURRENT_PERIOD } from '../../model/periods'
import { capabilityById } from '../../model/capabilities'

/**
 * The way in, and the one rule that governs it: there is always an exit, and
 * the answer is never a bare no. These tests pin the states a screen like this
 * quietly loses — the negative answer that stops naming its near miss, the
 * exit that stops carrying what the search knew, and the screen with nothing
 * on it for somebody who has not typed anything yet.
 */

const AT_2026: ViewState = { ...DEFAULT_VIEW, destination: 'requirements', do: 'explore', askedPeriod: '2026-06' }

function renderExplore(view: ViewState, onChange: (next: ViewState) => void = () => {}) {
  render(
    <SessionProvider storage={null}>
      <ExploreView view={view} onChange={onChange} />
    </SessionProvider>,
  )
}

describe('with nothing asked yet', () => {
  test('offers all four ways in rather than an empty box', () => {
    renderExplore(AT_2026)
    const ways = screen.getByTestId('explore-ways-in')

    expect(within(ways).getByRole('heading', { name: 'Ask' })).toBeInTheDocument()
    expect(within(ways).getByRole('heading', { name: 'Browse' })).toBeInTheDocument()
    expect(within(ways).getByRole('heading', { name: 'Look it up in reverse' })).toBeInTheDocument()
    expect(within(ways).getByRole('heading', { name: 'Start from an entity' })).toBeInTheDocument()
  })

  test('browsing lands in a block, and starting from an entity lands on that entity', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    renderExplore(AT_2026, onChange)

    await user.click(screen.getByRole('button', { name: 'Sourcing' }))
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ destination: 'sourcing' }))

    await user.click(screen.getByRole('button', { name: 'Mainbank' }))
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ destination: 'sourcing', tab: 'entities', selected: 'mainbank' }),
    )
  })

  /*
    ONLY THE ENTITIES THAT ARE ACTUALLY DELIVERING, AND EXPLORE ASKS NO MONTH.

    This rendered the screen at January 2022 to show that the four entities
    which had not onboarded were absent. Explore asks what *is* — an entity
    either delivers into this estate or it does not — so it reads the latest
    close, and the narrowing across the record is asserted of the model.
  */
  test('only names the entities that are delivering', () => {
    expect(entities.filter((entity) => deliversIn(entity, '2022-01'))).toHaveLength(2)

    renderExplore(AT_2026)
    const ways = screen.getByTestId('explore-ways-in')
    const live = entities.filter((entity) => deliversIn(entity, CURRENT_PERIOD))

    for (const entity of live) expect(within(ways).getByRole('button', { name: entity.name })).toBeInTheDocument()
    expect(within(ways).getAllByRole('button').length).toBeGreaterThanOrEqual(live.length)
  })

  /**
   * A screen a visitor arrives at with no question still has to end in
   * something they can do — and the queue is the truest thing this screen can
   * offer: what the bank has not agreed yet, sitting on somebody's desk.
   */
  test('puts the approval queue on the screen, with the three actions on it', () => {
    renderExplore(AT_2026)

    expect(screen.getByText(`${termsAwaitingApproval('2026-06').length} terms`)).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Accept' }).length).toBeGreaterThan(0)
  })
})

describe('asking for something the estate holds', () => {
  const asked = { ...AT_2026, query: 'days past due' }

  test('answers with a degree and lists what carries the name', () => {
    renderExplore(asked)

    expect(screen.getByTestId('caption-answer')).toHaveTextContent(/Have it|Have the/)
    expect(screen.getByRole('table', { name: 'What the estate holds under this name' })).toBeInTheDocument()
  })

  /** The lookup run backwards, on the row: which reports already read this. */
  test('names the consumers already asking for it', () => {
    renderExplore(asked)
    const table = screen.getByRole('table', { name: 'What the estate holds under this name' })
    const row = within(table).getAllByRole('row')[1]!

    expect(row).toHaveTextContent('AnaCredit')
  })

  test('a row opens the object it names, in the block that holds it', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    renderExplore(asked, onChange)

    const table = screen.getByRole('table', { name: 'What the estate holds under this name' })
    await user.click(within(table).getAllByRole('button', { name: 'Days past due' })[0]!)
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ destination: 'requirements', selected: 'days-past-due' }),
    )
  })
})

describe('asking for something the estate does not hold', () => {
  const asked = { ...AT_2026, query: 'zzzz-nothing-carries-this' }

  test('says so without pretending it looked nowhere', () => {
    renderExplore(asked)
    expect(screen.getByTestId('empty')).toHaveTextContent(/Nothing in the estate carries/)
  })

  /**
   * The exit is the whole point. Without it Explore is a dead end, which is
   * exactly the situation the environment is arguing against.
   */
  test('offers the way on, carrying everything the search already knew', () => {
    renderExplore(asked)
    const exit = screen.getByTestId('explore-exit')

    expect(exit).toHaveTextContent('zzzz-nothing-carries-this')
    expect(exit).toHaveTextContent('Jun 2026')
    expect(within(exit).getByRole('button', { name: 'Start a request for it' })).toBeInTheDocument()
  })

  test('raising it records the request, and says which desk it is now on', async () => {
    const user = userEvent.setup()
    renderExplore(asked)

    await user.click(screen.getByRole('button', { name: 'Start a request for it' }))

    const raised = screen.getByTestId('explore-raised')
    expect(raised).toHaveTextContent('Raised as at Jun 2026')
    expect(raised).toHaveTextContent('Data Sourcing')
    expect(raised).toHaveTextContent('zzzz-nothing-carries-this')
    expect(screen.queryByRole('button', { name: 'Start a request for it' })).not.toBeInTheDocument()
  })

  /**
   * AND THE BRIDGE, WHICH IS WHAT MAKES THE EXIT AN EXIT.
   *
   * A request that is recorded and goes nowhere is a better dead end than a
   * bare no, and it is still a dead end. This screen used to say the intake was
   * the next thing to be built, which was true when it was; it is built, so the
   * way through has to be a button rather than a sentence.
   */
  test('leads on into the intake, carrying what was asked', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(
      <SessionProvider storage={null}>
        <ExploreView view={asked} onChange={onChange} />
      </SessionProvider>,
    )

    await user.click(screen.getByRole('button', { name: 'Start a request for it' }))
    await user.click(screen.getByRole('button', { name: 'Take it into the intake' }))

    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ destination: 'requirements', do: 'change', flow: 'new', step: 1 }),
    )
  })
})

/**
 * The near miss is the answer this environment is built to give, and the one
 * nobody gets today: not "no", but "we have something very like it, and here
 * is how it differs".
 */
describe('the near miss', () => {
  test('is stated as one rather than reported as absence', () => {
    renderExplore({ ...AT_2026, query: 'probability of default over the remaining life' })

    const near = screen.getByTestId('explore-near')
    expect(near).toBeInTheDocument()
    expect(within(near).getAllByRole('listitem').length).toBeGreaterThan(0)
    expect(screen.getByTestId('caption-answer')).toHaveTextContent(/Not under that name/)
  })

  test('says when the data arrives and nobody has agreed what it means', () => {
    renderExplore({ ...AT_2026, query: 'PD — IFRS 9 lifetime, point-in-time' })
    expect(screen.getByTestId('near-not-agreed')).toBeInTheDocument()
  })

  /**
   * And it stops saying it once the visitor settles the term. This is the
   * session layer read back on the screen that raised the question.
   */
  test('and stops saying it once the visitor approves the term', async () => {
    const user = userEvent.setup()
    renderExplore({ ...AT_2026, query: 'PD — IFRS 9 lifetime, point-in-time' })

    const card = screen.getByTestId('proposal-term-approval:pd-ifrs9-lifetime')
    await user.click(within(card).getByRole('button', { name: 'Accept' }))

    expect(screen.queryByTestId('near-not-agreed')).not.toBeInTheDocument()
    expect(within(screen.getByTestId('proposal-term-approval:pd-ifrs9-lifetime')).getByTestId('proposal-decision'))
      .toHaveTextContent('You accepted this')
  })
})

describe('what this screen cannot answer on its own', () => {
  test('declares it, and the declarations are gathered with the rest', () => {
    for (const touchpoint of touchpoints) {
      expect(declaredTouchpoints).toContainEqual(touchpoint)
      expect(() => capabilityById(touchpoint.capabilityId)).not.toThrow()
    }
  })
})
