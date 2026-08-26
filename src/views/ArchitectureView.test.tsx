import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ArchitectureView } from './ArchitectureView'
import { DEFAULT_VIEW } from '../routes'
import { bandsHoldingNoRegister, registers } from '../model/registers'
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

  /**
   * ─────────────────────────────────────────────────────────────────────────
   * THE THREE FIGURES `ArchitectureView.tsx` STATES IN ITS OWN COMMENTS.
   * ─────────────────────────────────────────────────────────────────────────
   *
   * Comments are documentation in this codebase — they are long, they carry
   * the reasoning, and a reader who wants to know why the drawing looks like
   * this reads them rather than the JSX. Which means a figure written into one
   * of them is a claim about the product, and a claim about the product with
   * nothing holding it is exactly what this branch has been bitten by six
   * times already. Three of them drifted inside a single earlier task: the
   * chips the picture draws, the reads and writes summed off the catalogue,
   * and how many capabilities read the store. Each was true when it was
   * written and each stopped being true when the catalogue was cut, because
   * prose does not recompute.
   *
   * The other road was to take the numbers out and make the argument in words
   * — *the picture draws fewer chips than the catalogue has attachments,
   * because a capability that both reads and writes one register gets one chip
   * saying so.* That argument survives any catalogue. But it is a weaker
   * argument on the one point the comment exists to make: the gap between the
   * two figures is the reason to build the provenance log first, and a gap
   * with no size is not a reason. So the figures stay and this is what keeps
   * them honest.
   *
   * **These assertions are deliberately written as literals.** Everywhere else
   * in this file a figure is counted off the model precisely so that it cannot
   * be typed wrong — and here that would defeat the purpose, because a test
   * that recomputes the comment's arithmetic agrees with the comment even
   * after the comment has gone stale. The literal is the comment's sentence,
   * transcribed. When the catalogue changes, this fails, and the person who
   * changed it goes and edits the prose.
   */
  describe('the figures its comments state', () => {
    /** `ninety-eight names — one chip per capability per register`. Counted off the screen, which is what draws them. */
    test('the picture draws ninety-eight chips', () => {
      render(<ArchitectureView view={view} onChange={() => {}} />)

      expect(screen.getAllByTestId('capability-node')).toHaveLength(98)
    })

    /** `Summing the reads and the writes in the catalogue gets a hundred and nine`. */
    test('the catalogue sums to a hundred and nine, eleven more than the picture draws', () => {
      render(<ArchitectureView view={view} onChange={() => {}} />)
      const summed = capabilities.reduce(
        (total, capability) => total + capability.reads.length + capability.writes.length,
        0,
      )

      expect(summed).toBe(109)
      /* And the difference is the thing the comment says it is: a chip that says "reads it and writes back". */
      expect(summed - screen.getAllByTestId('capability-node').length).toBe(11)
    })

    /** `fifteen capabilities write to the provenance log and one touches agent orchestration`. */
    test('fifteen capabilities write the provenance log and one touches agent orchestration', () => {
      const writesProvenance = capabilities.filter((capability) => capability.writes.includes('provenance-log'))
      const touchesOrchestration = capabilities.filter(
        (capability) =>
          capability.reads.includes('agent-orchestration') || capability.writes.includes('agent-orchestration'),
      )

      expect(writesProvenance).toHaveLength(15)
      expect(touchesOrchestration).toHaveLength(1)
    })

    /** `Ten capabilities read the store` — the sentence under `capabilitiesInPicture`. */
    test('ten capabilities read the store', () => {
      expect(capabilities.filter((capability) => capability.reads.includes('store'))).toHaveLength(10)
    })

    /** `Nineteen capabilities attached across nineteen registers`, from the comment about density. */
    test('nineteen capabilities are attached across nineteen registers', () => {
      expect(capabilities).toHaveLength(19)
      expect(registers).toHaveLength(19)
    })
  })
})
