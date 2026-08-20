import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SideNav } from './SideNav'
import { DEFAULT_VIEW } from '../routes'
import { capabilitiesToBuild } from '../model/capabilities'
import { initiatives } from '../model/initiatives'

describe('SideNav', () => {
  test('offers the three destinations underneath the blocks', () => {
    render(<SideNav view={DEFAULT_VIEW} onChange={() => {}} />)
    expect(screen.getByRole('button', { name: /To be built/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Architecture/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Initiatives/ })).toBeInTheDocument()
  })

  test('the to-be-built count is the number of capabilities that have to be built', () => {
    render(<SideNav view={DEFAULT_VIEW} onChange={() => {}} />)
    expect(screen.getByRole('button', { name: /To be built/ })).toHaveTextContent(String(capabilitiesToBuild().length))
  })

  test('the initiatives count is the number of initiatives', () => {
    render(<SideNav view={DEFAULT_VIEW} onChange={() => {}} />)
    expect(screen.getByRole('button', { name: /Initiatives/ })).toHaveTextContent(String(initiatives.length))
  })

  /**
   * The same rule the blocks live under. A figure beside Architecture would
   * have to be a count of something the screen behind it shows, and that
   * screen is a drawing rather than a list — so there is nothing there to
   * count, and a number invented to fill the space costs every counted figure
   * in the environment its credibility.
   */
  test('shows no invented number beside a destination where a count would mean nothing', () => {
    render(<SideNav view={DEFAULT_VIEW} onChange={() => {}} />)
    expect(screen.getByRole('button', { name: /Architecture/ })).not.toHaveTextContent(/\d/)
  })

  test('names the group, so the three read as one thing rather than three more blocks', () => {
    render(<SideNav view={DEFAULT_VIEW} onChange={() => {}} />)
    expect(screen.getByText('Underneath')).toBeInTheDocument()
  })

  test('marks the destination the visitor is on, wherever it sits', () => {
    render(<SideNav view={{ ...DEFAULT_VIEW, destination: 'architecture' }} onChange={() => {}} />)
    expect(screen.getByRole('button', { name: /Architecture/ })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('button', { name: /Requirements & Definitions/ })).not.toHaveAttribute('aria-current')
  })

  test('going underneath clears the selection, as changing block does', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<SideNav view={{ ...DEFAULT_VIEW, selected: 'default-status' }} onChange={onChange} />)

    await user.click(screen.getByRole('button', { name: /To be built/ }))
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ destination: 'to-be-built', selected: null }))
  })

  /**
   * SIX BARE NUMBERS OVER SIX DIFFERENT POPULATIONS.
   *
   * 558, 6, 14, 179, 25, 4 — and nothing beside them saying what any of them
   * counts. Read against the dashboard, whose sourcing tile is headed *13
   * registers of record*, the 6 here looks like the same quantity counted a
   * second way, which is the one thing this environment cannot be caught doing.
   * It stays a bare number on the screen, because the nav was cut back to
   * labels and figures on purpose; what it now carries is the noun, for
   * anybody hovering and for everybody listening.
   */
  test('every counted entry names the population it counts', () => {
    render(<SideNav view={DEFAULT_VIEW} onChange={() => {}} />)

    const named: [RegExp, string][] = [
      [/Requirements & Definitions/, 'requirements raised'],
      [/Sourcing/, 'entities delivering'],
      [/Integration & Products/, 'data products and consumer data sets'],
      [/Quality, Controls & Lineage/, 'quality rules in force'],
      [/To be built/, 'capabilities still to build'],
      [/Initiatives/, 'initiatives'],
      [/What you decided/, 'decisions you have taken'],
    ]

    for (const [label, counts] of named) {
      const entry = screen.getByRole('button', { name: label })
      expect(entry).toHaveAccessibleName(new RegExp(`\\d+ ${counts}$`))
      expect(entry).toHaveAttribute('title', expect.stringContaining(counts))
    }
  })

  /** And the two that count nothing name nothing, rather than naming a nought. */
  test('the entries with nothing to count carry no name for it', () => {
    render(<SideNav view={DEFAULT_VIEW} onChange={() => {}} />)

    for (const label of [/Architecture/, /^Home$/]) {
      expect(screen.getByRole('button', { name: label })).not.toHaveAttribute('title')
    }
  })
})
