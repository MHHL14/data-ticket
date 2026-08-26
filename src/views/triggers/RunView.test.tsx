import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { RunView, touchpoints } from './RunView'
import { BlockActions } from '../../ui/BlockActions'
import { declaredTouchpoints } from '../touchpointDeclarations'
import { SessionProvider } from '../../ui/SessionContext'
import { DEFAULT_VIEW, type ViewState } from '../../routes'
import { capabilities, capabilityById } from '../../model/capabilities'
import { leadTimeFor } from '../../derive/leadTime'
import { CURRENT_PERIOD } from '../../model/periods'

/**
 * RUN IS SOMETHING YOU ACT IN, NOT A DASHBOARD.
 *
 * Four ways into one month, and one handling. The tests below walk each way in
 * and then walk the handling, because the handling is the whole reason the four
 * are worth drawing: a month reported back at somebody with nothing to do about
 * it is what this estate already has, four times over.
 *
 * The decision is checked in the place it has to be believed — the figure in
 * the nav beside Run, drawn by a component that has never heard of this screen.
 * A count that moved on the screen that took the decision and nowhere else
 * would be a button that lit up.
 */

const AT: ViewState = { ...DEFAULT_VIEW, destination: 'quality', do: 'run', askedPeriod: '2026-06' }

function Harness({ start, also }: { start: ViewState; also?: 'nav' }) {
  const [view, setView] = useState(start)

  return (
    <SessionProvider storage={null}>
      <RunView view={view} onChange={setView} />
      {also === 'nav' && <BlockActions blockId="quality" view={view} onChange={setView} />}
    </SessionProvider>
  )
}

function renderRun(start: ViewState = AT, also?: 'nav') {
  render(<Harness start={start} also={also} />)
}

/**
 * The count carried beside the action, which is where the one the nav used to
 * carry beside Run now lives: the breaks still waiting on somebody.
 *
 * It has to be read by a component that has never heard of this screen — a
 * count that moved on the screen the decision was taken on and nowhere else
 * would be a button that lit up rather than a decision that landed.
 */
function navCount(): number {
  return Number(screen.getByTestId('action-count-run-the-checks').textContent!.replace(/\D/g, ''))
}

describe('the four ways in', () => {
  test('offers all four, and lands on the period', () => {
    renderRun()
    const ways = screen.getByTestId('run-ways-in')

    for (const label of ['From the period', 'From a report', 'From an entity', 'From a deviation']) {
      expect(within(ways).getByRole('button', { name: label })).toBeInTheDocument()
    }
    expect(screen.getByTestId('run-period')).toBeInTheDocument()
  })

  test('from the period: what arrived, what was rebuilt, what ran, what went wrong', async () => {
    const user = userEvent.setup()
    renderRun()

    const panel = screen.getByTestId('run-period')
    expect(within(panel).getByTestId('run-arrivals')).toBeInTheDocument()
    expect(within(panel).getByTestId('run-products')).toBeInTheDocument()
    expect(within(panel).getByTestId('run-checks')).toBeInTheDocument()

    /* The late delivery, named, with the working day it landed on. */
    expect(within(screen.getByTestId('run-arrivals')).getByText(/2 working days late/)).toBeInTheDocument()

    /* And the thread onwards, which is what makes it a way in rather than a tile. */
    await user.click(within(panel).getAllByRole('button', { name: /Decide/ })[0]!)
    expect(screen.getByTestId('run-deviation')).toBeInTheDocument()
  })

  test('from a report: whether it could be delivered, and on what it depended', async () => {
    const user = userEvent.setup()
    renderRun({ ...AT, path: 'report' })

    await user.click(screen.getByRole('button', { name: /IFRS 9/ }))
    const panel = screen.getByTestId('run-report')

    expect(within(panel).getByTestId('run-delivered')).toHaveTextContent(/could not be delivered/i)
    expect(within(panel).getByTestId('run-because')).toBeInTheDocument()
  })

  /**
   * A DEVIATION IS A RUN, AND THE SENTENCE HAS TO SAY SO.
   *
   * *96 checks stand over the data behind it, and 141 of them deviated* — a
   * hundred and forty-one of ninety-six, printed under the report panel of the
   * screen a reader opens to find out whether last month holds. Both figures
   * were counted correctly: a check is written once and runs once per
   * delivering entity per month, so the runs outnumber the checks by however
   * many books there are. What was false was *of them*.
   *
   * The precondition is asserted rather than assumed, so that a record in which
   * the runs no longer outnumber the checks fails here instead of quietly
   * testing nothing.
   */
  test('a report’s deviations are counted as runs rather than as a part of the checks', async () => {
    const user = userEvent.setup()
    renderRun({ ...AT, path: 'report' })

    await user.click(screen.getByRole('button', { name: /IFRS 9/ }))
    const said = screen.getByTestId('run-report-checks').textContent ?? ''
    const [, checks, deviated] = said.match(/(\d[\d,]*) checks stand over .*?(\d[\d,]*) of the runs behind them/) ?? []

    expect(checks).toBeDefined()
    expect(Number((deviated ?? '').replace(/,/g, ''))).toBeGreaterThan(Number((checks ?? '').replace(/,/g, '')))
  })

  /**
   * AND THE SHARE IS THE SHARE OF WHAT IT STANDS BESIDE.
   *
   * *812 passed and 256 deviated — 76.0% of what ran* put the pass rate hard
   * against the deviation count on both the period panel and the entity panel.
   * 256 of 1,068 is 24%, so the line as printed told a risk reader that three
   * quarters of the book had failed. The claim asked here is the relationship
   * rather than the wording: whichever figure the percentage is printed beside
   * is the figure it is a percentage of.
   */
  test.each([
    ['the period', { ...AT }, 'run-checks-said', undefined],
    ['an entity', { ...AT, path: 'entity' }, 'run-entity-said', /Clearing/],
  ])('on %s, the share stands beside the count it is a share of', async (_which, at, testId, open) => {
    const user = userEvent.setup()
    renderRun(at as never)
    if (open !== undefined) await user.click(screen.getByRole('button', { name: open }))

    const said = screen.getByTestId(testId as string).textContent ?? ''
    const [, ran, passed, share] = said.match(/(\d[\d,]*) checks ran[^—]*— (\d[\d,]*) passed, (\d+\.\d)% of what ran/) ?? []
    const count = (figure: string | undefined) => Number((figure ?? '').replace(/,/g, ''))

    expect(share).toBeDefined()
    expect(Number(share)).toBeCloseTo((count(passed) / count(ran)) * 100, 1)
  })

  /**
   * AND THE LEAD TIME NAMES THE CLOCK IT WAS MEASURED ON.
   *
   * *The close took 11 working days* stood two lines above *it published on
   * day 16*, on a panel whose day numbers are working days after the close.
   * Eleven and sixteen for one month, and no way for a reader to see that the
   * eleven starts at the first delivery rather than at the close. The claim
   * pinned here is the arithmetic that reconciles them: the span, the day it
   * published and the day the first book landed are one statement, and the
   * sentence has to be readable as one.
   */
  test('the lead time and the day it published are on one clock', () => {
    renderRun()
    const said = screen.getByTestId('run-lead').textContent ?? ''
    const [, span, published] = said.match(/took (\d+) working days.*published on day (\d+)/) ?? []
    const lead = leadTimeFor(AT.askedPeriod ?? CURRENT_PERIOD)!

    expect(span).toBeDefined()
    /* The span is not the day, and the sentence says which two moments it runs between. */
    expect(Number(published) - Number(span)).toBe(lead.firstDeliveryDay)
    expect(said).toMatch(/From the first delivery/)
  })

  test('from an entity: the pattern over the history, drawn rather than described', async () => {
    const user = userEvent.setup()
    renderRun({ ...AT, path: 'entity' })

    await user.click(screen.getByRole('button', { name: /Clearing/ }))
    expect(within(screen.getByTestId('run-entity')).getByTestId('run-history')).toBeInTheDocument()
  })

  test('from a deviation: what it is, how many, since when, and who is downstream', () => {
    renderRun({ ...AT, path: 'deviation' })

    const panel = screen.getByTestId('run-deviation')
    expect(within(panel).getAllByTestId(/^proposal-deviation:/).length).toBeGreaterThan(0)
    expect(within(panel).getAllByText('Deviating since').length).toBeGreaterThan(0)
    expect(within(panel).getAllByText('Who is downstream').length).toBeGreaterThan(0)
  })
})

describe('the handling', () => {
  test('offers correct, re-request and accept with a reason — not accept, adjust and reject', () => {
    renderRun({ ...AT, path: 'deviation' })
    const card = screen.getAllByTestId(/^proposal-deviation:/)[0]!

    expect(within(card).getByRole('button', { name: 'Correct it' })).toBeInTheDocument()
    expect(within(card).getByRole('button', { name: 'Re-request the delivery' })).toBeInTheDocument()
    expect(within(card).getByRole('button', { name: 'Accept it, with a reason' })).toBeInTheDocument()
    expect(within(card).queryByRole('button', { name: 'Reject' })).not.toBeInTheDocument()
  })

  /**
   * THE TEST THIS WHOLE PATH EXISTS FOR.
   *
   * The figure the nav carries beside Run has to fall, and the nav is drawn by
   * a component that has never heard of this screen. A count that moved only
   * where the decision was taken would be a decision that did not land.
   */
  test('a decision takes the break off the queue, on this screen and in the nav', async () => {
    const user = userEvent.setup()
    renderRun({ ...AT, path: 'deviation' }, 'nav')

    const before = navCount()
    expect(screen.getByTestId('run-waiting')).toHaveTextContent(String(before))

    await user.click(screen.getAllByRole('button', { name: 'Correct it' })[0]!)

    expect(navCount()).toBe(before - 1)
    expect(screen.getByTestId('run-waiting')).toHaveTextContent(String(before - 1))
  })

  test('accepting a deviation asks why, and records what was said', async () => {
    const user = userEvent.setup()
    renderRun({ ...AT, path: 'deviation' }, 'nav')

    const before = navCount()
    const card = screen.getAllByTestId(/^proposal-deviation:/)[0]!

    await user.click(within(card).getByRole('button', { name: 'Accept it, with a reason' }))
    expect(within(card).getByLabelText('Why is this being accepted rather than corrected?')).toBeInTheDocument()

    await user.type(
      within(card).getByLabelText('Why is this being accepted rather than corrected?'),
      'The book is right and the check reads it under a definition nobody agreed.',
    )
    await user.click(within(card).getByRole('button', { name: 'Record rejection' }))

    expect(within(card).getByTestId('proposal-decision')).toHaveTextContent('You accepted this deviation')
    expect(within(card).getByTestId('proposal-decision')).toHaveTextContent('The book is right')
    /* Deciding to live with it is still deciding: it comes off the desk. */
    expect(navCount()).toBe(before - 1)
  })

  /**
   * And what a decision does *not* do. None of the three makes a check stop
   * failing, and an environment that dropped the deviation from the month would
   * be claiming a button had repaired a book.
   */
  test('leaves the month’s own deviation count exactly where it was', async () => {
    const user = userEvent.setup()
    renderRun({ ...AT, path: 'deviation' })

    const found = screen.getByTestId('run-found').textContent
    await user.click(screen.getAllByRole('button', { name: 'Correct it' })[0]!)

    expect(screen.getByTestId('run-found')).toHaveTextContent(found!)
  })
})

describe('what it cannot answer on its own', () => {
  /**
   * THE PANEL THAT NAMES NOBODY, AND A SENTENCE IS ALL THAT HOLDS IT UP.
   *
   * What arrived and on which day used to be a declared place, against an
   * agreement agent that had inherited it from the capability the owners
   * modelled for watching deliveries and then did not select.
   * `touchpoints.test.ts` pins that the declaration was not handed on to the
   * next nearest survivor. Nothing pinned the other half: this panel could go
   * back to a footer naming an agent, or to no footer at all, and the one
   * screen where a visitor meets the arrivals question would stop admitting
   * that nobody is being funded to answer it.
   *
   * The claim is pinned rather than the wording: no capability in the
   * catalogue may be named as answering this, and there is nothing to click
   * through to, because there is nothing on the other end.
   */
  test('what arrived says nothing on the selected list is watching it', () => {
    renderRun()
    const unanswered = screen.getByTestId('arrivals-unanswered')

    expect(unanswered).toHaveTextContent(/nothing on the selected list/i)
    expect(within(unanswered).queryAllByRole('button')).toHaveLength(0)
    for (const capability of capabilities) expect(unanswered).not.toHaveTextContent(capability.name)
  })

  test('declares its touchpoints, and every one names a capability that exists', () => {
    expect(touchpoints.length).toBeGreaterThan(0)

    for (const touchpoint of touchpoints) {
      expect(capabilityById(touchpoint.capabilityId).id).toBe(touchpoint.capabilityId)
      expect(touchpoint.triggerId).toBe('run')
      expect(declaredTouchpoints).toContainEqual(touchpoint)
    }
  })
})
