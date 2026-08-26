import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { ProveView, touchpoints } from './ProveView'
import { BlockActions } from '../../ui/BlockActions'
import { declaredTouchpoints } from '../touchpointDeclarations'
import { SessionProvider } from '../../ui/SessionContext'
import { DEFAULT_VIEW, type ViewState } from '../../routes'
import { capabilityById } from '../../model/capabilities'
import { coverageOfControlsAsAt } from '../../derive/coverageOfControls'

/**
 * SHOW IT, AND SHOW THAT IT HOLDS.
 *
 * Four paths, and the fourth carries the weight. Reproducing a past period is
 * the requirement model validation actually has, and it is the one path in this
 * environment that has to be as clear about what it *cannot* do as about what
 * it can — so that is what the tests below check hardest.
 */

const AT: ViewState = { ...DEFAULT_VIEW, destination: 'quality', do: 'prove', askedPeriod: '2026-06' }

function Harness({ start, also }: { start: ViewState; also?: 'nav' }) {
  const [view, setView] = useState(start)

  return (
    <SessionProvider storage={null}>
      <ProveView view={view} onChange={setView} />
      {also === 'nav' && <BlockActions blockId="quality" view={view} onChange={setView} />}
    </SessionProvider>
  )
}

function renderProve(start: ViewState = AT, also?: 'nav') {
  render(<Harness start={start} also={also} />)
}

describe('the four paths', () => {
  test('offers all four, and lands on the origin', () => {
    renderProve()
    const paths = screen.getByTestId('prove-paths')

    for (const label of ['Show the origin', 'Assemble an evidence pack', 'Coverage', 'Reproduce and compare']) {
      expect(within(paths).getByRole('button', { name: label })).toBeInTheDocument()
    }
    expect(screen.getByTestId('prove-origin')).toBeInTheDocument()
  })
})

describe('showing the origin', () => {
  test('walks a figure back to its source and offers the walk as an artefact', async () => {
    const user = userEvent.setup()
    renderProve()

    await user.click(screen.getAllByRole('button', { name: /Default status/ })[0]!)

    const panel = screen.getByTestId('prove-origin')
    expect(within(panel).getByTestId('prove-chain')).toBeInTheDocument()
    expect(within(panel).getByTestId('prove-artefact').textContent).toContain('WHERE THIS FIGURE COMES FROM')
    /*
      Three ways to take the same chain away, for three different readers: the
      filed text for whoever opens it in two years with nothing installed, the
      columns for whoever is checking it this afternoon, and the workbook for
      whoever forwards it.
    */
    expect(within(panel).getByRole('link', { name: 'Export it' })).toHaveAttribute('download')
    expect(within(panel).getByTestId('export-csv')).toHaveAttribute('download')
    expect(within(panel).getByTestId('export-xlsx')).toHaveAttribute('download')
  })
})

describe('assembling an evidence pack', () => {
  test('is one handling, and says what it would cost by hand', async () => {
    const user = userEvent.setup()
    renderProve({ ...AT, path: 'pack' })

    await user.click(screen.getAllByRole('button', { name: /over / })[0]!)

    const panel = screen.getByTestId('prove-pack')
    expect(within(panel).getByTestId('prove-pack-says')).toBeInTheDocument()
    expect(within(panel).getByTestId('prove-runs')).toBeInTheDocument()
    expect(within(panel).getByTestId('prove-artefact').textContent).toContain('CONTROL EVIDENCE PACK')
  })

  /**
   * The agent assembles and never signs, which is the whole reason a pack is
   * worth anything — and it says that without asserting whether anybody has
   * signed. It opened *The pack is assembled and it is not signed*, three
   * lines under a sentence saying the record's pack was signed on day 23 and
   * beside a queue row headed *Signed on working day 23*: one panel, saying
   * signed and not signed. The boundary is what this line is for and the
   * boundary holds whatever the record says, so the claim is asked as both
   * halves.
   */
  test('says out loud that it does not sign what it assembles, and claims nothing about who has', async () => {
    const user = userEvent.setup()
    renderProve({ ...AT, path: 'pack' })

    await user.click(screen.getAllByRole('button', { name: /over / })[0]!)
    const said = screen.getByTestId('prove-signoff')

    expect(said).toHaveTextContent(/signs it|Signing it is/)
    expect(said).toHaveTextContent(/nothing here can do that on their behalf/)
    expect(said.textContent ?? '').not.toMatch(/is not signed|unsigned/)
  })
})

describe('coverage', () => {
  /*
    The figure used to sit beside Prove in the nav. The nav group is gone, so
    it sits beside the action it is a count of — still drawn by a component
    that has never heard of this screen, which is the whole point of checking
    it in two places.
  */
  test('is plan 5’s figure, and the action beside it carries the same one', () => {
    renderProve({ ...AT, path: 'coverage' }, 'nav')
    const uncovered = coverageOfControlsAsAt('2026-06').uncovered

    expect(screen.getByTestId('prove-uncovered')).toHaveTextContent(String(uncovered))
    expect(
      Number(screen.getByTestId('action-count-assemble-the-evidence-pack').textContent!.replace(/\D/g, '')),
    ).toBe(uncovered)
  })

  test('lists what nothing is watching, with what each would take', () => {
    renderProve({ ...AT, path: 'coverage' })
    const rows = within(screen.getByTestId('prove-coverage')).getAllByTestId(/^uncovered-/)

    expect(rows.length).toBe(coverageOfControlsAsAt('2026-06').uncovered)
    expect(rows[0]!.textContent).not.toBe('')
  })
})

describe('reproduce and compare', () => {
  test('sets a past period beside what was reported, and explains every difference', async () => {
    const user = userEvent.setup()
    renderProve({ ...AT, path: 'reproduce', askedPeriod: '2023-01' })

    await user.click(screen.getAllByRole('button', { name: /IFRS 9/ })[0]!)
    const panel = screen.getByTestId('prove-reproduce')

    const differences = within(panel).getAllByTestId(/^difference-/)
    expect(differences.length).toBeGreaterThan(0)
    expect(within(panel).getAllByText('A definition changed').length).toBeGreaterThan(0)
    expect(within(panel).getAllByText('The records were repaired afterwards').length).toBeGreaterThan(0)

    /* Every one states how it stood then, how it stands now, and why it moved. */
    for (const difference of differences.slice(0, 3)) {
      expect(within(difference).getByTestId('as-reported')).toBeInTheDocument()
      expect(within(difference).getByTestId('as-recomputed')).toBeInTheDocument()
      expect(within(difference).getByTestId('because')).toBeInTheDocument()
    }
  })

  test('a period with nothing to report says so plainly rather than rendering empty', async () => {
    const user = userEvent.setup()
    renderProve({ ...AT, path: 'reproduce' })

    await user.click(screen.getAllByRole('button', { name: /AnaCredit/ })[0]!)
    expect(screen.getByTestId('prove-identical')).toHaveTextContent(/reproduces exactly/)
  })

  /**
   * THE HONEST HALF.
   *
   * There is no snapshot of a close held anywhere in this bank, so nothing can
   * put the figure as it stood beside the figure as it would stand. A screen
   * printing two numbers would be inventing the one on the left, and saying so
   * is the difference between an environment that is uncertain and one that is
   * confidently wrong.
   */
  test('says what it is not reproducing, and marks what that would take', () => {
    renderProve({ ...AT, path: 'reproduce' })

    expect(screen.getByTestId('prove-limit')).toHaveTextContent(/no snapshot of a close is held/i)
    expect(screen.getByTestId('prove-limit-requires')).toHaveTextContent('Point-in-time snapshot store')
  })
})

describe('what it cannot answer on its own', () => {
  test('declares its touchpoints, and every one names a capability that exists', () => {
    expect(touchpoints.length).toBeGreaterThan(0)

    for (const touchpoint of touchpoints) {
      expect(capabilityById(touchpoint.capabilityId).id).toBe(touchpoint.capabilityId)
      expect(touchpoint.triggerId).toBe('prove')
      expect(declaredTouchpoints).toContainEqual(touchpoint)
    }
  })
})
