import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AttributeDrawer } from './AttributeDrawer'
import { DataProductDrawer } from './DataProductDrawer'
import { useCasesForAttribute } from '../model/requirements'
import { useCaseById } from '../model/useCases'
import { PROVENANCE_LABELS } from '../model/provenance'
import { capabilityById } from '../model/capabilities'
import { registerById } from '../model/registers'

describe('AttributeDrawer', () => {
  test('answers all four block questions', () => {
    render(<AttributeDrawer attributeId="default-status" period="2026-06" onClose={() => {}} />)
    expect(screen.getByRole('heading', { name: 'What it means' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Where it comes from' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'How it gets built' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Can we trust it, and can we prove it' })).toBeInTheDocument()
  })

  test('shows the definition that held at the chosen period', () => {
    const { rerender } = render(<AttributeDrawer attributeId="default-status" period="2022-06" onClose={() => {}} />)
    const early = screen.getByTestId('definition').textContent

    rerender(<AttributeDrawer attributeId="default-status" period="2024-06" onClose={() => {}} />)
    expect(screen.getByTestId('definition').textContent).not.toBe(early)
  })

  /**
   * The date is the earliest deviation actually in force, so it names the
   * change that caused the divergence rather than the month the term was
   * first written down. It reads as a month a person would say out loud,
   * like every other period on screen.
   */
  test('names the conflict and dates it to the change that caused it', () => {
    render(<AttributeDrawer attributeId="default-status" period="2026-06" onClose={() => {}} />)
    expect(screen.getByTestId('conflict')).toHaveTextContent('Mar 2023')
  })

  /**
   * Set the period to June 2022 and the drawer used to read "diverging since
   * 2023-03" — dating a divergence nine months into the future of the period
   * the visitor had chosen. A deviation that has not happened yet is not a
   * conflict yet.
   */
  test('reports no conflict before the deviation happened', () => {
    render(<AttributeDrawer attributeId="default-status" period="2022-06" onClose={() => {}} />)
    expect(screen.queryByTestId('conflict')).not.toBeInTheDocument()
  })

  test('says so for a period before the term existed', () => {
    render(<AttributeDrawer attributeId="pd-ifrs9-lifetime" period="2022-01" onClose={() => {}} />)
    expect(screen.getByTestId('definition')).toHaveTextContent(/did not exist/i)
  })

  /**
   * The design requires the provenance tier to be visible per figure, with
   * the label always present. It was a field on the model and appeared on no
   * screen, while the nav said "every figure here is invented" — which
   * flattens the one publicly verifiable anchor into the same bucket as the
   * eight assumptions and spends it for nothing.
   */
  test('marks each named consumer with the provenance of its figures', () => {
    render(<AttributeDrawer attributeId="default-status" period="2026-06" onClose={() => {}} />)
    const consumers = screen.getByTestId('consumers')
    const named = useCasesForAttribute('default-status', '2026-06')

    expect(within(consumers).getAllByTestId('consumer-tier')).toHaveLength(named.length)
    for (const useCaseId of named) {
      expect(consumers).toHaveTextContent(PROVENANCE_LABELS[useCaseById(useCaseId).provenance])
    }
  })

  /*
    Scoped to the sourcing section rather than to the whole panel. The fourth
    section now names the entities a check deviated at, so an entity name is no
    longer unique in this drawer — which is not the test being wrong, it is the
    drawer having more to say.
  */
  test('lists coverage per delivering entity', () => {
    render(<AttributeDrawer attributeId="default-status" period="2026-06" onClose={() => {}} />)
    const sourcing = screen.getByRole('heading', { name: 'Where it comes from', level: 3 })
      .parentElement as HTMLElement

    expect(within(sourcing).getByText('Mainbank')).toBeInTheDocument()
    expect(within(sourcing).getByText('Clearing')).toBeInTheDocument()
  })

  /**
   * The availability answer sits directly above the table it is derived
   * from, so the two must be readable together. It is decided on the weakest
   * entity past its first year; the entities still onboarding are named
   * rather than silently left out, because an answer that skips two of six
   * entities without saying so is the same defect as one that averaged them
   * away.
   */
  test('names the entity the availability answer rests on', () => {
    render(<AttributeDrawer attributeId="forbearance-status" period="2026-06" onClose={() => {}} />)
    expect(screen.getByTestId('availability-basis')).toHaveTextContent('Neuflize')
  })

  test('names the entities still onboarding rather than dropping them', () => {
    render(<AttributeDrawer attributeId="forbearance-status" period="2026-06" onClose={() => {}} />)
    const basis = screen.getByTestId('availability-basis')
    expect(basis).toHaveTextContent('AAHG')
    expect(basis).toHaveTextContent('Clearing')
  })

  /**
   * An answer settled on meaning must not quote a coverage figure. It briefly
   * read "Have nothing · Decided on ICS, the weakest of the 2 entities past a
   * full year of delivery, at 77%" for a term that did not exist yet at that
   * period — two claims on one line that cannot both be true, and in June
   * 2022 no entity had completed a first year at all.
   */
  test('does not quote a coverage figure for an answer settled on the definition', () => {
    render(<AttributeDrawer attributeId="pd-ifrs9-lifetime" period="2022-06" onClose={() => {}} />)
    const basis = screen.getByTestId('availability-basis')
    expect(basis).toHaveTextContent(/settled on the definition/i)
    expect(basis).not.toHaveTextContent(/%/)
  })

  /**
   * This asserted the old fallback wording — "the weakest of the 2 entities
   * delivering at this period" — which was the drawer saying it had no
   * steady-state supplier to judge on in June 2022. That was the contradiction
   * itself: the sourcing screen called those same two entities steady state,
   * because they were delivering when the record opened and never onboarded at
   * all. The claim being defended has not changed and is still defended: the
   * drawer must not tell a reader that two entities have a full year behind
   * them when they have six months. It now says why they are judged anyway, in
   * the words the sourcing caption uses for the same two entities.
   */
  test('does not claim a bare full year of delivery before any entity has one', () => {
    render(<AttributeDrawer attributeId="days-past-due" period="2022-06" onClose={() => {}} />)
    const basis = screen.getByTestId('availability-basis')
    expect(basis).toHaveTextContent(/already delivering when this record opened/i)
    expect(basis).not.toHaveTextContent(/delivering at this period/i)
  })

  test('marks an onboarding entity in the coverage table', () => {
    render(<AttributeDrawer attributeId="forbearance-status" period="2026-06" onClose={() => {}} />)
    expect(screen.getAllByText(/onboarding/i).length).toBeGreaterThanOrEqual(1)
  })

  test('shows fewer entities as at an early period', () => {
    render(<AttributeDrawer attributeId="default-status" period="2022-01" onClose={() => {}} />)
    expect(screen.queryByText('Clearing')).not.toBeInTheDocument()
  })

  test('names what produced each answer and which registers do not exist yet', () => {
    render(<AttributeDrawer attributeId="default-status" period="2026-06" onClose={() => {}} />)
    expect(screen.getAllByText(/Produced by/).length).toBeGreaterThanOrEqual(4)
    expect(screen.getAllByText('to build').length).toBeGreaterThanOrEqual(1)
  })

  test('handles an attribute with no term at all', () => {
    render(<AttributeDrawer attributeId="legacy-risk-indicator" period="2026-06" onClose={() => {}} />)
    expect(screen.getByTestId('definition')).toHaveTextContent(/no lexicon term/i)
  })

  /**
   * The drawer is rendered from an id that originates in a URL, and it called
   * attributeById, which throws. The only guard was in App — so the component
   * carried a precondition invisible from the outside, and any future caller
   * that forgot it would take the whole screen down.
   */
  test('renders an explanation rather than throwing for an id the estate does not hold', () => {
    expect(() =>
      render(<AttributeDrawer attributeId="does-not-exist" period="2026-06" onClose={() => {}} />),
    ).not.toThrow()
    expect(screen.getByText(/No attribute carries this id/i)).toBeInTheDocument()
  })

  /**
   * The four footers used to be module constants, byte-identical for all 204
   * attributes down to which registers they claimed to read. The promise a
   * footer makes is that it says something about *this* answer, and a constant
   * cannot keep it. These four tests are the repair, and the third is the one
   * that matters.
   */
  test('each section names the capability that produces it, from the catalogue', () => {
    render(<AttributeDrawer attributeId="default-status" period="2026-06" onClose={() => {}} />)
    expect(screen.getByTestId('produced-by-meaning')).toHaveTextContent(capabilityById('frim-bldm-proposal').name)
    expect(screen.getByTestId('produced-by-sourcing')).toHaveTextContent(capabilityById('availability-readiness').name)
    expect(screen.getByTestId('produced-by-build')).toHaveTextContent(capabilityById('lineage-qa').name)
    expect(screen.getByTestId('produced-by-assurance')).toHaveTextContent(
      capabilityById('smart-control-framework').name,
    )
  })

  /**
   * The negative half of this test used to name the BLDM: the old hand-typed
   * constant claimed the sourcing footer read it, and the catalogue said it
   * did not. The catalogue now says it does — the cross-domain scan folded
   * into the availability agent, and looking up another domain's attribute is
   * exactly what reading the BLDM is for. A negative pinned to one register
   * was only ever standing in for the real claim, which is that this footer is
   * the catalogue and nothing else. Asserted as the whole list rather than one
   * absence, which is stricter: a hand-typed extra fails it wherever it lands.
   */
  test('the registers named are exactly the ones that capability reads, in its order', () => {
    render(<AttributeDrawer attributeId="default-status" period="2026-06" onClose={() => {}} />)
    const sourcing = screen.getByTestId('produced-by-sourcing')
    const named = within(sourcing)
      .getAllByRole('listitem')
      /* Stripped of the whole marker, which now carries a sentence as well as its two words. */
      .map((item) => item.textContent?.replace(/to build — this does not exist today/, ''))

    expect(named).toEqual(capabilityById('availability-readiness').reads.map((id) => registerById(id).name))
  })

  test('a register that does not exist is marked, and one that does is not', () => {
    render(<AttributeDrawer attributeId="default-status" period="2026-06" onClose={() => {}} />)
    const meaning = screen.getByTestId('produced-by-meaning')

    expect(
      within(meaning).getByText(registerById('structured-lexicon-index').name).closest('li'),
    ).toHaveTextContent('to build')
    expect(within(meaning).getByText(registerById('lexicon').name).closest('li')).not.toHaveTextContent('to build')
  })

  /**
   * The substantive one, restated because the thing it named stopped existing.
   *
   * It used to assert that the *capability* "cross-report conflict detection"
   * appeared on an attribute with a conflict and nowhere else. Conflict
   * detection is no longer a capability of its own — it is what the FRIM &
   * BLDM agent does with the same comparison it proposes a term with — and
   * that agent is named on every attribute, because every attribute has a
   * meaning section. Asserting the old thing could only be satisfied by
   * un-folding it.
   *
   * What the test was actually protecting is untouched and is now asserted
   * directly: the *claim* belongs where the conflict is and nowhere else. An
   * attribute nobody reads two ways must not carry a callout saying two
   * reports will not reconcile. A marker that appears on every attribute
   * regardless is a constant with extra steps, which is what these four tests
   * exist to prevent coming back.
   */
  test('an attribute with no conflict makes no claim that two readings exist', () => {
    const { rerender } = render(<AttributeDrawer attributeId="default-status" period="2026-06" onClose={() => {}} />)
    const callout = screen.getByTestId('conflict')
    expect(callout).toHaveTextContent(/definitions on one term/i)
    expect(within(callout).getByText(new RegExp(capabilityById('frim-bldm-proposal').name, 'i'))).toBeInTheDocument()

    rerender(<AttributeDrawer attributeId="counterparty-sector" period="2026-06" onClose={() => {}} />)
    expect(screen.queryByTestId('conflict')).not.toBeInTheDocument()
    expect(screen.queryByText(/definitions on one term/i)).not.toBeInTheDocument()
  })

  /**
   * And the other half of the same fold: the callout names the agent without
   * offering a second way through to it. One section, one door — a reader who
   * finds two buttons carrying one name has been shown two capabilities.
   */
  test('the conflict callout names the agent behind it without opening a second door to it', async () => {
    const user = userEvent.setup()
    const onOpenCapability = vi.fn()
    render(
      <AttributeDrawer
        attributeId="default-status"
        period="2026-06"
        onClose={() => {}}
        onOpenCapability={onOpenCapability}
      />,
    )

    /* Named for the robot and then the agent — see `ui/icons.tsx`. */
    const name = `Agent ${capabilityById('frim-bldm-proposal').name}`
    expect(screen.getAllByRole('button', { name })).toHaveLength(1)
    expect(within(screen.getByTestId('conflict')).queryByRole('button', { name })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name }))
    expect(onOpenCapability).toHaveBeenCalledWith('frim-bldm-proposal')
  })

  test('the capability named is reachable', async () => {
    const user = userEvent.setup()
    const onOpenCapability = vi.fn()
    render(
      <AttributeDrawer
        attributeId="default-status"
        period="2026-06"
        onClose={() => {}}
        onOpenCapability={onOpenCapability}
      />,
    )
    await user.click(screen.getByRole('button', { name: `Agent ${capabilityById('frim-bldm-proposal').name}` }))
    expect(onOpenCapability).toHaveBeenCalledWith('frim-bldm-proposal')
  })

  test('closes', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<AttributeDrawer attributeId="default-status" period="2026-06" onClose={onClose} />)
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalled()
  })

  /**
   * THE FORWARD REFERENCE, CLOSED — AND PINNED SHUT.
   *
   * This section used to say the attribute was "written to the data product"
   * without ever naming one, because none was modelled. It names one now, and
   * the risk that replaces the old vagueness is worse than it was: two screens
   * describing one attribute's build, drifting apart. So the two are asserted
   * against each other directly. They share a component and a derivation, so
   * they cannot disagree — and this test is what says so out loud, in the
   * place where somebody would otherwise write a second renderer.
   */
  test('how it gets built names the product, and says exactly what the product drawer says', () => {
    const { unmount } = render(
      <AttributeDrawer attributeId="collateral-value" period="2026-06" onClose={() => {}} />,
    )
    const fromAttribute = screen.getByTestId('chain').textContent

    expect(screen.getByTestId('published-by')).toHaveTextContent('the collateral and security product')
    expect(screen.getByTestId('published-by')).toHaveTextContent(/Credits/)
    unmount()

    render(<DataProductDrawer dataProductId="collateral-and-security" period="2026-06" onClose={() => {}} />)
    expect(screen.getByTestId('chain').textContent).toBe(fromAttribute)
  })

  test('the chain it prints moves with the period, like everything else here', () => {
    const { rerender } = render(
      <AttributeDrawer attributeId="collateral-value" period="2026-06" onClose={() => {}} />,
    )
    expect(screen.getByTestId('chain')).toHaveTextContent(/Realign the pledge identifiers/)

    rerender(<AttributeDrawer attributeId="collateral-value" period="2023-06" onClose={() => {}} />)
    expect(screen.getByTestId('chain')).not.toHaveTextContent(/Realign the pledge identifiers/)
  })

  /**
   * Eighteen attributes land in no product at all. The section says which of
   * the two reasons applies rather than printing an empty chain, because
   * "nothing names it" and "there is nothing to build it from" cost completely
   * different things to fix.
   */
  test('an attribute no product publishes says so, and says why', () => {
    render(<AttributeDrawer attributeId="legacy-risk-indicator" period="2026-06" onClose={() => {}} />)

    expect(screen.getByTestId('no-product')).toHaveTextContent(/no data product publishes it/i)
    expect(screen.getByTestId('no-product')).toHaveTextContent(/no lexicon term names it/i)
    expect(screen.queryByTestId('chain')).not.toBeInTheDocument()

    // And no capability marker under it: there is no transformation here to
    // read, so claiming the bridge would be a need argued from an absence.
    expect(screen.queryByTestId('produced-by-build')).not.toBeInTheDocument()
  })
  /**
   * The chain summarised in the build section is three steps of a longer one,
   * and the way through to the whole of it has to be here: this is where a
   * reader is standing when they ask where a figure came from.
   */
  test('the chain can be followed end to end from here', async () => {
    const user = userEvent.setup()
    const onOpenLineage = vi.fn()
    render(
      <AttributeDrawer
        attributeId="collateral-value"
        period="2026-06"
        onClose={() => {}}
        onOpenLineage={onOpenLineage}
      />,
    )

    await user.click(screen.getByRole('button', { name: /Follow the chain end to end/ }))
    expect(onOpenLineage).toHaveBeenCalledWith('attribute:collateral-value')
  })

  test('without somewhere to send them, no such control is drawn', () => {
    render(<AttributeDrawer attributeId="collateral-value" period="2026-06" onClose={() => {}} />)
    expect(screen.queryByRole('button', { name: /Follow the chain end to end/ })).not.toBeInTheDocument()
  })

  /**
   * A PERCENTAGE WITHOUT A DENOMINATOR IS NOT A FIGURE, IT IS A MOOD.
   *
   * Read by somebody who was in none of the conversations that built this, the
   * coverage column is a number between 60 and 99 with a per-cent sign and no
   * statement of what it is a share of. Records? Months? Entities? Attributes?
   * Each of those would be a different claim, and two of them would make the
   * seven-degree answer above the table read as nonsense.
   *
   * It is one sentence, and it goes where the table is rather than where the
   * column is: the landing screen was deliberately cut back to a table rather
   * than an essay, and this is the screen a reader who cares about the number
   * has already clicked into.
   */
  test('says what the coverage percentages are a share of', () => {
    render(<AttributeDrawer attributeId="days-past-due" period="2026-06" onClose={() => {}} />)

    const says = screen.getByTestId('coverage-denominator')
    expect(says).toHaveTextContent(/share of/i)
    /* Named: what arrives populated, out of what was in scope for that entity. */
    expect(says).toHaveTextContent(/populated/i)
    expect(says).toHaveTextContent(/in scope/i)
  })

  test('says it beside the table rather than only when there is a table', () => {
    render(<AttributeDrawer attributeId="days-past-due" period="2026-06" onClose={() => {}} />)

    const table = screen.getByTestId('coverage-denominator').parentElement!
    expect(within(table).getByRole('table')).toBeInTheDocument()
  })
})
