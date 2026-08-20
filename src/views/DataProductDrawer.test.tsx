import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DataProductDrawer, touchpoints } from './DataProductDrawer'
import { attributesIn } from '../model/dataProducts'
import { assuranceOf } from '../derive/quality'
import { lastRebuild } from '../model/rebuilds'
import { chainTo } from '../model/transformations'
import { DRAWER_QUESTIONS } from '../ui/ObjectDrawer'

function section(name: string) {
  return screen.getByRole('heading', { name, level: 3 }).parentElement as HTMLElement
}

describe('DataProductDrawer', () => {
  /**
   * A SECTION THAT SHRUGS IS NOT AN ANSWER, AND AN EMPTY LIST IS NOT EITHER.
   *
   * Found by auditing all four questions across every object in the estate at
   * both ends of the record — see `fourQuestions.test.tsx`. At the opening
   * month two products have no chain, and the section said "nothing in this
   * environment builds it, so there is no chain to walk" and then rendered an
   * empty ordered list underneath it.
   *
   * Both halves are wrong in the same way. The sentence states an absence
   * without saying *why* there is one, which reads as a gap in the environment
   * rather than a fact about the month — and the fact is not a gap at all: the
   * product did not exist yet. And an empty `<ol>` is precisely the blank panel
   * this whole task exists to remove; a reader sees a heading, a shrug, and
   * white space.
   *
   * A visitor moving the period switch to the far left is the first thing
   * anybody does with it, so this is not a corner.
   */
  test('a product that did not exist yet says so, rather than shrugging at an empty chain', () => {
    render(<DataProductDrawer dataProductId="forbearance-and-workout" period="2022-01" onClose={() => {}} />)
    const built = section('How it gets built')

    expect(built).toHaveTextContent(/did not exist/i)
    expect(built).toHaveTextContent(/Jul 2022/)
    expect(built).not.toHaveTextContent(/no chain to walk/i)
    /* And no empty list where the chain would have been. */
    expect(within(built).queryByTestId('chain')).not.toBeInTheDocument()
  })

  /**
   * And the other kind of empty: the product stands, and nothing in this
   * environment models the steps between its inputs and it. That is a real gap
   * rather than a fact about the calendar, so it says what it would take.
   */
  test('a product that stands with nothing modelling its build says what would be needed', () => {
    render(<DataProductDrawer dataProductId="lifetime-loss-parameters" period="2026-06" onClose={() => {}} />)
    const built = section('How it gets built')

    if (chainTo('lifetime-loss-parameters', '2026-06').steps.length > 0) {
      expect(within(built).getByTestId('chain')).toBeInTheDocument()
      return
    }

    expect(built).toHaveTextContent(/nothing in this environment models/i)
    expect(built).toHaveTextContent(/would/i)
    expect(within(built).queryByTestId('chain')).not.toBeInTheDocument()
  })

  test('asks the same four questions in the same order as every other object', () => {
    render(<DataProductDrawer dataProductId="ledger-position" period="2026-06" onClose={() => {}} />)
    const asked = screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)

    expect(asked).toEqual(DRAWER_QUESTIONS.map((entry) => entry.question))
  })

  test('an id that names nothing says so rather than throwing', () => {
    render(<DataProductDrawer dataProductId="nothing-of-the-sort" period="2026-06" onClose={() => {}} />)
    expect(screen.getByRole('complementary', { name: /Unknown data product/i })).toBeInTheDocument()
  })

  test('what it means says what it holds and who owns it', () => {
    render(<DataProductDrawer dataProductId="ledger-position" period="2026-06" onClose={() => {}} />)
    const meaning = section('What it means')

    expect(meaning).toHaveTextContent(/booked position/i)
    expect(meaning).toHaveTextContent(/Accounting/)
    expect(meaning).toHaveTextContent(String(attributesIn('ledger-position', '2026-06').length))
  })

  /**
   * Each product behind a crossing set has an owner; the thing that leaves the
   * building does not. The drawer states that rather than printing one domain
   * as though the question were settled.
   */
  test('a data set drawn across domains says nobody owns the result', () => {
    render(<DataProductDrawer dataProductId="anacredit-delivery" period="2026-06" onClose={() => {}} />)

    expect(screen.getByTestId('ownership')).toHaveTextContent(/Credits/)
    expect(screen.getByTestId('ownership')).toHaveTextContent(/Consumer/)
    expect(screen.getByTestId('ownership')).toHaveTextContent(/who owns the result/i)
  })

  /**
   * The one the browser caught. Read as at June 2024 this drawer said the ECL
   * set was drawn from five products, listed one stood up in January 2025, and
   * counted its attribute into the total.
   */
  test('a set does not list a product it did not have yet, or count its attributes', () => {
    const { rerender } = render(
      <DataProductDrawer dataProductId="ecl-calculation-set" period="2026-06" onClose={() => {}} />,
    )
    const now = screen.getByTestId('owned-by').textContent
    expect(screen.getByTestId('ownership')).toHaveTextContent('the lifetime loss parameter product')

    rerender(<DataProductDrawer dataProductId="ecl-calculation-set" period="2024-06" onClose={() => {}} />)
    expect(screen.getByTestId('ownership')).not.toHaveTextContent('the lifetime loss parameter product')
    expect(screen.getByTestId('owned-by')).toHaveTextContent('drawn from 4 products')
    expect(screen.getByTestId('owned-by').textContent).not.toBe(now)
  })

  test('a set drawn from one domain does not raise the ownership question', () => {
    render(<DataProductDrawer dataProductId="credit-portfolio-mi" period="2026-06" onClose={() => {}} />)
    expect(screen.queryByTestId('ownership')).not.toBeInTheDocument()
  })

  test('where it comes from names the registers the chain reads, and the entities behind them', () => {
    render(<DataProductDrawer dataProductId="ledger-position" period="2026-06" onClose={() => {}} />)
    const sourcing = section('Where it comes from')

    expect(sourcing).toHaveTextContent('the general ledger')
    expect(sourcing).toHaveTextContent('the payments register')
    expect(sourcing).toHaveTextContent('Mainbank')
  })

  /**
   * A retired register that is still being read is a finding, and it has to
   * look like one. Listed unmarked it read as this drawer disagreeing with the
   * Sourcing list, which stopped showing that register in May 2024 — two
   * screens apparently contradicting each other about one estate.
   */
  test('a register the chain still reads after it was retired is marked as such', () => {
    render(<DataProductDrawer dataProductId="collateral-and-security" period="2026-06" onClose={() => {}} />)
    const registers = screen.getByTestId('registers')

    expect(registers).toHaveTextContent('the legacy collateral register')
    expect(screen.getByTestId('retired-register')).toHaveTextContent(/retired in May 2024, and still read here/i)
    expect(screen.getByTestId('reads-retired')).toHaveTextContent(/not in the Sourcing list for this period/i)
    expect(screen.getByTestId('reads-retired')).toHaveTextContent(/finding rather than a disagreement/i)
  })

  test('a register still standing is not marked as retired', () => {
    render(<DataProductDrawer dataProductId="ledger-position" period="2026-06" onClose={() => {}} />)
    expect(screen.queryByTestId('retired-register')).not.toBeInTheDocument()
    expect(screen.queryByTestId('reads-retired')).not.toBeInTheDocument()
  })

  test('how it gets built lists the chain in order, marking the steps nobody wrote down', () => {
    render(<DataProductDrawer dataProductId="collateral-and-security" period="2026-06" onClose={() => {}} />)
    const build = section('How it gets built')
    const steps = within(build).getAllByRole('listitem')

    expect(steps.map((step) => step.textContent)).toHaveLength(chainTo('collateral-and-security', '2026-06').steps.length)
    expect(build).toHaveTextContent(/Realign the pledge identifiers/)
    expect(within(build).getAllByTestId('undocumented-step').length).toBe(
      chainTo('collateral-and-security', '2026-06').undocumented.length,
    )
  })

  test('the chain moves with the period', () => {
    const { rerender } = render(
      <DataProductDrawer dataProductId="collateral-and-security" period="2026-06" onClose={() => {}} />,
    )
    expect(section('How it gets built')).toHaveTextContent(/Realign the pledge identifiers/)

    rerender(<DataProductDrawer dataProductId="collateral-and-security" period="2023-06" onClose={() => {}} />)
    expect(section('How it gets built')).not.toHaveTextContent(/Realign the pledge identifiers/)
    expect(section('How it gets built')).toHaveTextContent(/legacy collateral values/i)
  })

  test('a step in the chain opens it, so the chain can be walked rather than only read', async () => {
    const user = userEvent.setup()
    const onOpenStep = vi.fn()
    render(
      <DataProductDrawer
        dataProductId="collateral-and-security"
        period="2026-06"
        onClose={() => {}}
        onOpenStep={onOpenStep}
      />,
    )

    await user.click(screen.getByRole('button', { name: /Realign the pledge identifiers/ }))
    expect(onOpenStep).toHaveBeenCalledWith('align-legacy-collateral-keys')
  })

  test('can we trust it names the last rebuild and whether it published', () => {
    render(<DataProductDrawer dataProductId="ecl-calculation-set" period="2026-06" onClose={() => {}} />)
    const assurance = section('Can we trust it, and can we prove it')
    const rebuild = lastRebuild('ecl-calculation-set', '2026-06')!

    expect(rebuild.status).toBe('failed')
    expect(assurance).toHaveTextContent(/failed/i)
    expect(assurance).toHaveTextContent(/Clearing/)
    expect(assurance).toHaveTextContent(/Jun 2026/)
  })

  /**
   * WHAT THIS TEST ASSERTED IS NOW FALSE, SO IT ASSERTS THE OPPOSITE.
   *
   * It pinned the sentence "no quality rule is modelled in this environment
   * yet". That was true for four plans and is not true now, and a test holding
   * a screen to a claim the model contradicts is worse than no test at all: it
   * would have kept the contradiction in place. The property it stands for —
   * that this section counts what it knows rather than gesturing at another
   * block — is unchanged, and it now checks the arithmetic that replaced it,
   * against the one function three drawers read it from.
   */
  test('can we trust it counts the checks, the controls and the chain over what it publishes', () => {
    render(<DataProductDrawer dataProductId="exposure-and-arrears" period="2026-06" onClose={() => {}} />)
    const assurance = section('Can we trust it, and can we prove it')
    const summary = assuranceOf(attributesIn('exposure-and-arrears', '2026-06'), '2026-06')

    expect(assurance).toHaveTextContent(/critical data element/i)
    expect(assurance).toHaveTextContent(String(summary.guarded))
    expect(assurance).toHaveTextContent(String(summary.rules))
    expect(assurance).not.toHaveTextContent(/no quality rule is modelled/i)
  })

  /**
   * DECLARING NOTHING IS A DECISION, AND IT IS THE RIGHT ONE HERE.
   *
   * Every figure this drawer prints — what a product holds, which registers
   * feed it, what its chain is, when it last rebuilt — is either modelled here
   * or already declared somewhere the question genuinely has no answer. The
   * count of places is the only part of the investment case nobody can argue
   * with, and it stays that way by not being padded.
   */
  test('this drawer declares nothing, on purpose', () => {
    expect(touchpoints).toEqual([])
  })
  /**
   * And from a report. The set that goes to the regulator is the nearest thing
   * in this estate to a reported figure, so the chain it opens is anchored on
   * the consumer it was built for rather than on the set itself.
   */
  test('the chain can be followed end to end from a report, anchored on the consumer', async () => {
    const user = userEvent.setup()
    const onOpenLineage = vi.fn()
    render(
      <DataProductDrawer
        dataProductId="anacredit-delivery"
        period="2026-06"
        onClose={() => {}}
        onOpenLineage={onOpenLineage}
      />,
    )

    await user.click(screen.getByRole('button', { name: /Follow the chain end to end/ }))
    expect(onOpenLineage).toHaveBeenCalledWith('use-case:anacredit')
  })

  test('a product with no consumer of its own anchors the chain on itself', async () => {
    const user = userEvent.setup()
    const onOpenLineage = vi.fn()
    render(
      <DataProductDrawer
        dataProductId="exposure-and-arrears"
        period="2026-06"
        onClose={() => {}}
        onOpenLineage={onOpenLineage}
      />,
    )

    await user.click(screen.getByRole('button', { name: /Follow the chain end to end/ }))
    expect(onOpenLineage).toHaveBeenCalledWith('data-product:exposure-and-arrears')
  })
})
