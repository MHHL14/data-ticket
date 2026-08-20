import { render, screen } from '@testing-library/react'
import { ControlDrawer, touchpoints } from './ControlDrawer'
import { declaredTouchpoints } from './touchpointDeclarations'
import { DRAWER_QUESTIONS } from '../ui/ObjectDrawer'
import { controls, regimeLabel } from '../model/controls'
import { evidencePacks } from '../model/evidence'
import { CURRENT_PERIOD } from '../model/periods'

function section(name: string) {
  return screen.getByRole('heading', { name, level: 3 }).parentElement as HTMLElement
}

const STACKED = controls.find(
  (control) => controls.filter((other) => other.attributeId === control.attributeId).length > 1,
)!
/** A control and a period that actually has a pack — the minority case. */
const WITH_PACK = evidencePacks[0]!

describe('ControlDrawer', () => {
  test('asks the same four questions in the same order as every other object', () => {
    render(<ControlDrawer controlId={STACKED.id} period={CURRENT_PERIOD} onClose={() => {}} />)
    expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(
      DRAWER_QUESTIONS.map((entry) => entry.question),
    )
  })

  test('an id that names nothing says so rather than throwing', () => {
    render(<ControlDrawer controlId="nothing-of-the-sort" period={CURRENT_PERIOD} onClose={() => {}} />)
    expect(screen.getByRole('complementary', { name: /Unknown control/i })).toBeInTheDocument()
  })

  test('it says what counts as proof and what has to run before it is satisfied', () => {
    render(<ControlDrawer controlId={STACKED.id} period={CURRENT_PERIOD} onClose={() => {}} />)

    expect(screen.getByTestId('proof')).toHaveTextContent(STACKED.proof)
    expect(screen.getByTestId('requires')).toHaveTextContent(STACKED.requires[0]!)
  })

  /**
   * Where two frameworks stand over one element the drawer says so, because
   * neither signatory can see the other today and the same runs get assembled
   * into both packs by two different people.
   */
  test('a stacked element names the other framework and its signatory', () => {
    render(<ControlDrawer controlId={STACKED.id} period={CURRENT_PERIOD} onClose={() => {}} />)
    const other = controls.find(
      (candidate) => candidate.attributeId === STACKED.attributeId && candidate.id !== STACKED.id,
    )!

    expect(screen.getByTestId('stacked')).toHaveTextContent(regimeLabel(other.regime))
    expect(screen.getByTestId('stacked')).toHaveTextContent(other.signedBy)
  })

  /**
   * THE FINDING THE OBJECT EXISTS FOR.
   *
   * Evidence is assembled by hand, so most closes have nothing behind them —
   * and the drawer has to say that rather than showing an empty section, which
   * would make the same statement while looking like a bug.
   */
  test('a month with no pack says so, and says how unusual that is not', () => {
    render(<ControlDrawer controlId={STACKED.id} period="2026-05" onClose={() => {}} />)

    expect(screen.getByTestId('no-pack')).toHaveTextContent(/no evidence pack has been assembled/i)
    expect(screen.getByTestId('no-pack')).toHaveTextContent(/produce it on request/i)
    expect(screen.queryByTestId('not-known-assurance')).not.toBeInTheDocument()
  })

  test('a month with a pack says when it was ready, when it was complete and who signed it', () => {
    render(<ControlDrawer controlId={WITH_PACK.controlId} period={WITH_PACK.period} onClose={() => {}} />)

    expect(screen.getByTestId('pack')).toHaveTextContent(WITH_PACK.occasion)
    expect(section('Can we trust it, and can we prove it')).toHaveTextContent(WITH_PACK.signedOffBy)
    expect(section('Can we trust it, and can we prove it')).toHaveTextContent(String(WITH_PACK.signedOffOnDay))
  })

  test('assembly is dated from the rebuild rather than from the close', () => {
    render(<ControlDrawer controlId={STACKED.id} period={CURRENT_PERIOD} onClose={() => {}} />)
    expect(section('How it gets built')).toHaveTextContent(/rebuilt/i)
  })

  test('what this drawer declares it cannot answer is gathered with every other screen', () => {
    expect(touchpoints.length).toBeGreaterThan(0)
    for (const touchpoint of touchpoints) expect(declaredTouchpoints).toContainEqual(touchpoint)
  })
})
