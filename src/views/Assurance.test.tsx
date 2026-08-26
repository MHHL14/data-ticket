import { render, screen } from '@testing-library/react'
import { Assurance } from './Assurance'
import { AttributeDrawer } from './AttributeDrawer'
import { SourceDrawer } from './SourceDrawer'
import { DataProductDrawer } from './DataProductDrawer'
import { assuranceOf } from '../derive/quality'
import { registrationsAsAt, registrationsForSource } from '../model/sources'
import { attributesIn } from '../model/dataProducts'
import { productHolding } from '../derive/build'
import { CURRENT_PERIOD } from '../model/periods'

/**
 * THE FOUR-WAY CHECK, AS A TEST RATHER THAN AS A BROWSER SESSION.
 *
 * Four blocks now describe one estate over the same attributes and the same 54
 * months. The place they were most likely to come apart is the fourth section
 * of every drawer, because four screens each wrote their own version of it —
 * and every one of those versions said the same thing, which is how nobody
 * noticed they were four things.
 *
 * These pin that one attribute's fourth section says the same thing wherever
 * it is read from: in the requirements block, in the register it originates in,
 * and in the product that publishes it.
 */

/*
  Days past due: a critical element, four checks, a register that is the record
  for a great many other attributes as well, and a product that publishes
  dozens. That spread is the point — the register and the product sections have
  to read in the plural while the attribute's own reads in the singular, and all
  three still have to be one calculation.
*/
const ATTRIBUTE = 'days-past-due'

function section(name: string) {
  return screen.getByRole('heading', { name, level: 3 }).parentElement as HTMLElement
}

describe('Assurance', () => {
  test('an object with nothing behind it says so rather than printing zeroes', () => {
    render(<Assurance attributeIds={[]} period={CURRENT_PERIOD} carries="this register is the record for" />)
    expect(screen.getByTestId('assurance-summary')).toHaveTextContent(/nothing here for a check to read/i)
  })

  /**
   * A DEVIATION IS A RUN, AND A CHECK IS NOT A RUN.
   *
   * The plural sentence read *25 checks between them, of which 37 deviated
   * this month* — thirty-seven of twenty-five, on a screen whose entire claim
   * is that every figure on it was counted. Neither figure was wrong. A check
   * is written once and runs once per delivering entity per month, so a book
   * of twenty-five checks over six entities produces a hundred and fifty runs
   * and can perfectly well deviate thirty-seven times. What was wrong was *of
   * which*, which makes the second figure a part of the first.
   *
   * The singular branch three lines above had this right all along — *and 6 of
   * the runs behind them deviated this month* — so this was one sentence out
   * of step with its own neighbour, printed on every register drawer and every
   * product drawer in the estate.
   *
   * The fixture is chosen for the property rather than the property picked to
   * suit the fixture: the assertion above the sentence is that this really is
   * a set where the runs outnumber the checks, so a later record in which they
   * did not would fail here rather than quietly stop testing anything.
   */
  test('a month’s deviations are counted as runs rather than as a part of the checks', () => {
    const carried = registrationsForSource('arrears-register', CURRENT_PERIOD).map(
      (registration) => registration.attributeId,
    )
    const summary = assuranceOf(carried, CURRENT_PERIOD)

    expect(summary.guarded).toBeGreaterThan(1)
    expect(summary.deviations).toBeGreaterThan(summary.rules)

    render(<Assurance attributeIds={carried} period={CURRENT_PERIOD} carries="this register is the record for" />)

    expect(screen.getByTestId('assurance-summary')).toHaveTextContent(
      `${summary.deviations} of the runs behind them deviated this month`,
    )
  })

  test('one attribute reads in the singular and counts its own checks', () => {
    render(<Assurance attributeIds={[ATTRIBUTE]} period={CURRENT_PERIOD} carries="this attribute is" />)
    const summary = assuranceOf([ATTRIBUTE], CURRENT_PERIOD)

    expect(screen.getByTestId('assurance-checked')).toHaveTextContent(`${summary.rules} checks guard it`)
    expect(screen.getByTestId('assurance-controls')).toHaveTextContent(/critical data element/i)
  })

  test('an attribute nothing checks says so rather than reporting zero checks', () => {
    render(
      <Assurance attributeIds={['subordination-level-adjusted']} period={CURRENT_PERIOD} carries="this attribute is" />,
    )
    // It has a rule, and it has never run — so what the section must not do is
    // claim nothing checks it. The absence it reports is further down the
    // chain, in the sourcing section, which is where the cause is.
    expect(screen.getByTestId('assurance-checked')).not.toHaveTextContent(/nothing checks it/i)
  })

  /**
   * THE ONE THAT MATTERS. The same attribute, read from three different blocks,
   * has to be described by one calculation — so all three sections come from
   * one component over one function, and the figures each of them prints are
   * the figures that function gives for its own set.
   */
  test('the same attribute reads the same way from all three blocks it appears in', () => {
    const register = registrationsAsAt(ATTRIBUTE, CURRENT_PERIOD)[0]!.sourceId
    const product = productHolding(ATTRIBUTE)!

    const fromRequirements = assuranceOf([ATTRIBUTE], CURRENT_PERIOD)
    const fromSourcing = assuranceOf(
      registrationsForSource(register, CURRENT_PERIOD).map((row) => row.attributeId),
      CURRENT_PERIOD,
    )
    const fromIntegration = assuranceOf(attributesIn(product.id, CURRENT_PERIOD), CURRENT_PERIOD)

    // The attribute is one of the guarded ones wherever it is counted from.
    expect(fromRequirements.guarded).toBe(1)
    expect(fromSourcing.guarded).toBeGreaterThan(0)
    expect(fromIntegration.guarded).toBeGreaterThan(0)

    // And the three sections are one component, so none of them can invent a
    // sentence the other two do not have.
    const { unmount: closeOne } = render(
      <AttributeDrawer attributeId={ATTRIBUTE} period={CURRENT_PERIOD} onClose={() => {}} />,
    )
    expect(section('Can we trust it, and can we prove it')).toHaveTextContent(
      `${fromRequirements.rules} checks guard it`,
    )
    closeOne()

    const { unmount: closeTwo } = render(
      <SourceDrawer sourceId={register} period={CURRENT_PERIOD} onClose={() => {}} />,
    )
    expect(section('Can we trust it, and can we prove it')).toHaveTextContent(
      `${fromSourcing.guarded} of the ${fromSourcing.attributes} attributes`,
    )
    closeTwo()

    render(<DataProductDrawer dataProductId={product.id} period={CURRENT_PERIOD} onClose={() => {}} />)
    expect(section('Can we trust it, and can we prove it')).toHaveTextContent(
      `${fromIntegration.guarded} of the ${fromIntegration.attributes} attributes`,
    )
  })

  test('every one of the three is the same component rather than three lookalikes', () => {
    const register = registrationsAsAt(ATTRIBUTE, CURRENT_PERIOD)[0]!.sourceId
    const product = productHolding(ATTRIBUTE)!

    for (const drawer of [
      <AttributeDrawer key="a" attributeId={ATTRIBUTE} period={CURRENT_PERIOD} onClose={() => {}} />,
      <SourceDrawer key="s" sourceId={register} period={CURRENT_PERIOD} onClose={() => {}} />,
      <DataProductDrawer key="p" dataProductId={product.id} period={CURRENT_PERIOD} onClose={() => {}} />,
    ]) {
      const { unmount } = render(drawer)
      expect(screen.getByTestId('assurance-summary')).toBeInTheDocument()
      expect(screen.getByTestId('assurance-chain')).toBeInTheDocument()
      expect(screen.getByTestId('assurance-controls')).toBeInTheDocument()
      unmount()
    }
  })
})
