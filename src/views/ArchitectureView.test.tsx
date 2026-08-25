import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ArchitectureView } from './ArchitectureView'
import { DEFAULT_VIEW } from '../routes'
import { bandsHoldingNoRegister } from '../model/registers'
import { capabilities, capabilitiesForInitiative, capabilitiesToBuild } from '../model/capabilities'
import { bands } from '../model/bands'
import { initiatives } from '../model/initiatives'

const view = { ...DEFAULT_VIEW, destination: 'architecture' as const }

describe('ArchitectureView', () => {
  test('lays out the four bands of the existing landscape, in order', () => {
    render(<ArchitectureView view={view} onChange={() => {}} />)
    const headings = screen.getAllByTestId('band-label').map((element) => element.textContent)
    expect(headings).toHaveLength(4)
    expect(headings[0]).toMatch(/Upstream/)
  })

  /**
   * Counted, like every other figure. The caption said "the four bands" and the
   * filter offered "All four" in a screen whose whole argument is that nothing
   * here is written down by hand.
   */
  test('the caption and the filter count the bands and the initiatives', () => {
    render(<ArchitectureView view={view} onChange={() => {}} />)
    expect(screen.getByText(/bands below are the bank/i)).toHaveTextContent(`The ${bands.length} bands below`)
    expect(screen.getByRole('option', { name: new RegExp(`All ${initiatives.length},`) })).toBeInTheDocument()
  })

  test('a system name sits behind its functional name', () => {
    render(<ArchitectureView view={view} onChange={() => {}} />)
    expect(screen.getByText(/reporting integration layer/i)).toHaveTextContent('DUIER')
  })

  test('distinguishes what exists from what has to be built', () => {
    render(<ArchitectureView view={view} onChange={() => {}} />)
    expect(screen.getAllByTestId('register-to-build').length).toBeGreaterThan(0)
    expect(screen.getAllByTestId('register-exists').length).toBeGreaterThan(0)
  })

  test('shows the two blocks the drawing does not depict', () => {
    render(<ArchitectureView view={view} onChange={() => {}} />)
    expect(screen.getByTestId('not-on-the-drawing')).toHaveTextContent(/meaning|Requirements/i)
  })

  /**
   * The plan wrote this with `getAllByTestId` on both sides. It cannot be:
   * `getAllBy*` throws when it finds nothing, and what the switch is *for* is
   * leaving nothing — no capability in this catalogue exists today, so
   * "only what exists today" has to take every last one of them away. Written
   * with `queryAllByTestId` the plan's assertion survives unchanged and the
   * exact figure can be stated as well, which is the stronger claim rather
   * than the weaker one.
   */
  test('showing only what exists today removes the capabilities that do not', async () => {
    const user = userEvent.setup()
    render(<ArchitectureView view={view} onChange={() => {}} />)
    const before = screen.queryAllByTestId('capability-node').length
    expect(before).toBeGreaterThan(0)

    await user.click(screen.getByRole('button', { name: /only what exists today/i }))

    expect(screen.queryAllByTestId('capability-node').length).toBeLessThan(before)
    expect(screen.queryAllByTestId('capability-node')).toHaveLength(0)
  })

  test('selecting a capability reports it', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<ArchitectureView view={view} onChange={onChange} />)
    await user.click(screen.getAllByTestId('capability-node')[0]!)
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ selected: expect.any(String) }))
  })

  /**
   * The switch is the moment this screen exists for, so what it leaves has to
   * be exactly the bank's own drawing: the four bands, the registers on them
   * that exist, and nothing else. A layer that survived it would make the
   * before-and-after meaningless.
   */
  test('what is left after the switch is the bank’s drawing and nothing added to it', async () => {
    const user = userEvent.setup()
    render(<ArchitectureView view={view} onChange={() => {}} />)
    await user.click(screen.getByRole('button', { name: /only what exists today/i }))

    expect(screen.getAllByTestId('band-label')).toHaveLength(4)
    expect(screen.queryAllByTestId('layer')).toHaveLength(0)
    expect(screen.queryAllByTestId('register-to-build')).toHaveLength(0)
    expect(screen.getAllByTestId('register-exists').length).toBeGreaterThan(0)
  })

  /**
   * An empty band that says why is information; an empty band that says
   * nothing looks like a bug. Both reasons are recorded against the model, so
   * both are read from it rather than restated here.
   */
  test('a band that holds no register gives the reason it holds none', () => {
    render(<ArchitectureView view={view} onChange={() => {}} />)
    const stated = screen.getAllByTestId('band-holds-none').map((element) => element.textContent)

    expect(stated).toHaveLength(bandsHoldingNoRegister.length)
    for (const entry of bandsHoldingNoRegister) {
      expect(stated.some((text) => text?.includes(entry.why))).toBe(true)
    }
  })

  /**
   * Whatever a filter removes, it says how many. A filtered picture that does
   * not account for what it dropped is the oldest spreadsheet trap there is,
   * and it is worse here than in a table: a diagram gives a reader no rows to
   * count.
   */
  test('a filter says how much of the catalogue it is leaving out', async () => {
    const user = userEvent.setup()
    render(<ArchitectureView view={view} onChange={() => {}} />)
    expect(screen.getByTestId('filtered')).toHaveTextContent(String(capabilitiesToBuild().length))

    await user.selectOptions(screen.getByLabelText(/initiative/i), 'sourcing')

    /*
      Counted rather than typed. This read `4 of the 30` and `26`, which were
      right when the catalogue held thirty, silently wrong the moment it held
      twenty-five, and wrong again at nineteen — a test with a hand-typed total
      is the same failure the screen it guards is built to avoid, and it has
      now had two chances to prove it.
    */
    const carried = capabilitiesForInitiative('sourcing').length
    const shown = screen.getByTestId('filtered').textContent ?? ''
    expect(shown).toMatch(new RegExp(`\\b${carried} of the ${capabilities.length}\\b`))
    expect(shown).toMatch(new RegExp(`\\b${capabilities.length - carried}\\b`))
  })
})
