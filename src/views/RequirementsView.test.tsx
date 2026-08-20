import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RequirementsView, TERM_STATUS_LABELS, termStatusFor } from './RequirementsView'
import { DEFAULT_VIEW } from '../routes'
import { attributes, orphanAttributes } from '../model/attributes'
import { unsourcedAttributes } from '../model/sources'
import { approvedAsAt, settledInsideTheRecord, termById } from '../model/terms'
import { periods, recordIndex, type Period } from '../model/periods'
import {
  useCasesForAttribute,
  requirementsForUseCase,
  uniqueAttributeCount,
  requestedAttributeCount,
  unrequestedAttributeCount,
  neverRequestedAttributes,
} from '../model/requirements'
import { conflictCount, conflicts } from '../derive/conflicts'
import { requirementTotal, termTotal, termTotalAsAt } from '../derive/counts'
import { CURRENT_PERIOD } from '../model/periods'

/**
 * Two tables share this screen since the four caption paragraphs became one
 * disclosure — the estate itself, and the figures counted from the same rows
 * — so a query by role alone is ambiguous. Both carry a name; this asks for
 * the one that is the screen.
 */
function estateTable() {
  return screen.getByRole('table', { name: 'Attributes in the estate' })
}

describe('RequirementsView', () => {
  /**
   * "Most of the work is the same datum asked for again" was asserted rather
   * than counted, and once the register became period-aware it stopped being
   * true early on — 23 requirements over 16 attributes is not "most". The
   * claim is now the subtraction, so it holds in all 54 months.
   */
  test('states the duplication as arithmetic rather than as a claim', () => {
    render(<RequirementsView view={DEFAULT_VIEW} onChange={() => {}} />)
    const caption = screen.getByTestId('caption-demand')
    const total = requirementTotal(CURRENT_PERIOD)
    const distinct = requestedAttributeCount(CURRENT_PERIOD)

    expect(caption).toHaveTextContent(String(total))
    expect(caption).toHaveTextContent(String(distinct))
    expect(caption).toHaveTextContent(String(total - distinct))
  })

  /**
   * The caption test above builds its expectation from the same two functions
   * the component calls, so it would pass if both of them returned zero. What
   * catches that — and what would have caught the caption saying 179 above a
   * table of 204 rows — is tying the caption's figure to what is actually
   * rendered underneath it. The count of rows carrying a consumer is the
   * caption's "distinct attributes", by definition, so the two must agree in
   * the DOM and not merely in the module.
   */
  test('the caption’s distinct-attribute figure is the number of rows with a consumer', () => {
    render(<RequirementsView view={DEFAULT_VIEW} onChange={() => {}} />)
    const table = estateTable()
    const rows = within(table).getAllByRole('row').slice(1)
    const withConsumer = rows.filter((row) => !within(row).queryByText(/asked for by nobody/i))

    expect(withConsumer.length).toBeGreaterThan(0)
    expect(withConsumer).toHaveLength(requestedAttributeCount(CURRENT_PERIOD))
    expect(screen.getByTestId('caption-demand')).toHaveTextContent(String(withConsumer.length))
    expect(rows).toHaveLength(attributes.length)
  })

  /**
   * raisedAt was generated and read by nothing, so the requirement total
   * stood at 558 in all 54 periods while the coverage column beside it moved.
   */
  /*
    THE TOTAL STILL CLIMBS ACROSS THE RECORD; THIS SCREEN READS THE LATEST CLOSE.

    raisedAt was generated and read by nothing, so the requirement total stood
    at 558 in all 54 periods while the coverage column beside it moved. That is
    still the thing worth pinning, and it is pinned of the derivation — the
    requirements block asks no month now, because what somebody needs and what
    it means is not an event in a month. What the screen owes instead is to say
    which close it counted at, which is asserted here too.
  */
  test('the requirement total climbs across the record, and the caption names the close it read', () => {
    expect(requirementTotal('2023-06')).toBeLessThan(requirementTotal(CURRENT_PERIOD))

    render(<RequirementsView view={DEFAULT_VIEW} onChange={() => {}} />)
    const caption = screen.getByTestId('caption-demand')

    expect(caption).toHaveTextContent(String(requirementTotal(CURRENT_PERIOD)))
    expect(caption).toHaveTextContent('as at Jun 2026')
  })

  /**
   * The sentence read "9 of those 179 are defined differently by more than
   * one consumer". Two things were wrong with it. 9 counts terms and 179
   * counts attributes, so the fraction compared two different populations.
   * And "more than one consumer" was false of eight of the nine: they carry
   * exactly one deviating consumer, and the second reading is the lexicon's,
   * which is not a consumer. Only default-status has two.
   */
  test('the conflict figure counts in one unit and states the relationship truthfully', () => {
    render(<RequirementsView view={DEFAULT_VIEW} onChange={() => {}} />)
    const caption = screen.getByTestId('caption-conflicts')

    expect(caption).toHaveTextContent(
      new RegExp(`${conflictCount(CURRENT_PERIOD)} of the ${termTotalAsAt(CURRENT_PERIOD)} terms`),
    )
    expect(caption).not.toHaveTextContent(String(uniqueAttributeCount(CURRENT_PERIOD)))
  })

  /**
   * Both ends of the fraction are as at the period, and the denominator was
   * not: it printed the size of the lexicon file. Once the lexicon stopped
   * starting from zero that became visibly wrong — "0 of the 192 terms as at
   * Jan 2022", in a month when 151 terms were in force. A denominator from a
   * different month than its own numerator is not a ratio.
   */
  test('the conflict figure is out of the terms in force at the close, not the whole file', () => {
    render(<RequirementsView view={DEFAULT_VIEW} onChange={() => {}} />)
    const caption = screen.getByTestId('caption-conflicts')

    /* Still a real difference at the latest close: 178 in force out of a file of 192. */
    expect(termTotalAsAt(CURRENT_PERIOD)).toBeLessThan(termTotal())
    expect(caption).toHaveTextContent(String(termTotalAsAt(CURRENT_PERIOD)))
    expect(caption).not.toHaveTextContent(new RegExp(`of the ${termTotal()} terms`))
  })

  test('the disclosure names how many terms carry two deviating consumers, not just one', () => {
    render(<RequirementsView view={DEFAULT_VIEW} onChange={() => {}} />)
    const twoSided = conflicts(CURRENT_PERIOD).filter((conflict) => conflict.deviations.length > 1)

    expect(twoSided).toHaveLength(1)
    expect(screen.getByTestId('caption-conflicts')).toHaveTextContent(new RegExp(`${twoSided.length} of (them|those)`))
  })

  /**
   * It counts the conflicts open at the chosen period, not the nine that are
   * open today. In mid-2022 no consumer had yet departed from a lexicon
   * definition, and the screen has to be able to say so.
   */
  /*
    In mid-2022 no consumer had yet departed from a lexicon definition, and the
    count has to be able to say so. The screen reads the latest close, so the
    growth is asserted of the derivation and the caption is checked against the
    close it names.
  */
  test('the conflict count grows across the record, and the caption states the close', () => {
    expect(conflictCount('2022-06')).toBeLessThan(conflictCount(CURRENT_PERIOD))

    render(<RequirementsView view={DEFAULT_VIEW} onChange={() => {}} />)
    const caption = screen.getByTestId('caption-conflicts')
    expect(caption).toHaveTextContent(String(conflictCount(CURRENT_PERIOD)))
    expect(caption).toHaveTextContent('as at Jun 2026')
  })

  /**
   * The caption said 167 distinct attributes above a table of 204 rows. The
   * 37-row gap is real and it is a finding: those attributes sit in the estate
   * and no consumer asks for them. Nothing on this screen may be left
   * unexplained, so all three figures are counted and the difference is
   * accounted for.
   *
   * It is no longer the second paragraph above the table. A reconciliation is
   * something a reader checks *after* being given a claim, and putting it
   * second meant the first two things a stranger read were both arithmetic. It
   * is a row in the disclosure with the other counted figures now — the same
   * three numbers, one click down, still on the screen and still checkable.
   */
  test('every row in the table is accounted for, in the figures behind it', () => {
    render(<RequirementsView view={DEFAULT_VIEW} onChange={() => {}} />)
    const table = estateTable()
    const rows = within(table).getAllByRole('row').slice(1)

    expect(requestedAttributeCount(CURRENT_PERIOD) + unrequestedAttributeCount(CURRENT_PERIOD)).toBe(rows.length)
    expect(screen.getByTestId('caption-total')).toHaveTextContent(String(rows.length))
    expect(screen.getByTestId('caption-total')).toHaveTextContent(String(requestedAttributeCount(CURRENT_PERIOD)))
    expect(screen.getByTestId('caption-total')).toHaveTextContent(String(unrequestedAttributeCount(CURRENT_PERIOD)))
    /* And it is behind the disclosure rather than above the table. */
    expect(screen.getByTestId('caption-total').closest('details')).not.toBeNull()
  })

  /**
   * requirements.ts excludes orphans from the pool it draws from, correctly:
   * a consumer cannot request an attribute that carries no definition. The
   * consequence is that portfolioAvailability — the view the design puts at
   * the top — can structurally never report degree 6, the one it calls the
   * most dangerous of the seven. The orphans were in the table, but their
   * presence was only inferable from counting "No term" markers by eye. It is
   * stated, and counted, where a visitor meets it.
   */
  test('counts the attributes carrying no term at all, rather than leaving them to be inferred', () => {
    render(<RequirementsView view={DEFAULT_VIEW} onChange={() => {}} />)
    const orphans = screen.getByTestId('caption-orphans')
    const table = estateTable()

    expect(orphanAttributes().length).toBeGreaterThan(0)
    expect(orphans).toHaveTextContent(String(orphanAttributes().length))
    expect(orphans).toHaveTextContent(/have the data, not the concept/i)
    expect(within(table).getAllByText('No term')).toHaveLength(orphanAttributes().length)
  })

  /**
   * THE SCREEN IS A TABLE, NOT AN ARTICLE.
   *
   * The header grew to four paragraphs — every sentence true, every figure
   * counted, and together they filled half a 1440×860 viewport before a
   * single row of the estate was visible. The people this is built for spend
   * their day in spreadsheets; a screen that opens with an essay reads as a
   * slide deck about software rather than software.
   *
   * The filter line is not counted here on purpose: it appears only while a
   * search is running, and it is a status readout for the table rather than
   * anything said about the estate.
   */
  test('the screen leads with the table rather than with an essay', () => {
    const { container } = render(<RequirementsView view={DEFAULT_VIEW} onChange={() => {}} />)
    /*
      Counted from the DOM rather than from a list of ids, which is the
      difference between pinning the ceiling and pinning today's captions: a
      third caption added later has to fall over here rather than be added to
      an array alongside the assertion that there are only two.
    */
    const above = [...container.querySelectorAll('.list__caption')]
    const sentences = above
      .map((caption) => caption.textContent ?? '')
      .join(' ')
      .split('.')
      .filter((part) => part.trim() !== '')

    /*
      One. It was two, and the second was the reconciliation between the 167 in
      the first and the 204 rows below — true, counted, and the second thing a
      stranger with no guide had to read. It is a row in the disclosure now.
    */
    expect(above).toHaveLength(1)
    expect(sentences).toHaveLength(1)
  })

  /**
   * And the other half of that cut: the facts did not go anywhere. Each one
   * is still counted from the model and still on this screen, one click down
   * rather than in front of the table.
   */
  test('every fact that left the header is still counted on the screen', () => {
    render(<RequirementsView view={DEFAULT_VIEW} onChange={() => {}} />)

    expect(screen.getByTestId('caption-unrequested')).toHaveTextContent(String(neverRequestedAttributes().length))
    expect(screen.getByTestId('caption-orphans')).toHaveTextContent(String(orphanAttributes().length))
    expect(screen.getByTestId('caption-unsourced')).toHaveTextContent(String(unsourcedAttributes().length))
    expect(screen.getByTestId('caption-conflicts')).toHaveTextContent(String(conflictCount(CURRENT_PERIOD)))
  })

  test('the disclosure holding them starts closed, so the table is what the screen opens on', () => {
    const { container } = render(<RequirementsView view={DEFAULT_VIEW} onChange={() => {}} />)
    const disclosure = container.querySelector('details')

    expect(disclosure).not.toBeNull()
    expect(disclosure!.open).toBe(false)
    expect(disclosure!.compareDocumentPosition(estateTable())).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })

  test('keeps the attributes nobody asks for in the list, marked as such', () => {
    render(<RequirementsView view={DEFAULT_VIEW} onChange={() => {}} />)
    const table = estateTable()
    expect(within(table).getAllByText(/asked for by nobody/i)).toHaveLength(unrequestedAttributeCount(CURRENT_PERIOD))
  })

  test('lists the most-requested attributes first, not in authoring order', () => {
    render(<RequirementsView view={DEFAULT_VIEW} onChange={() => {}} />)
    const table = estateTable()
    const rows = within(table).getAllByRole('row').slice(1)
    const firstName = within(rows[0]!).getByRole('button').textContent
    const secondName = within(rows[1]!).getByRole('button').textContent
    const firstAttribute = attributes.find((attribute) => attribute.name === firstName)!
    const secondAttribute = attributes.find((attribute) => attribute.name === secondName)!
    expect(useCasesForAttribute(firstAttribute.id, CURRENT_PERIOD).length).toBeGreaterThanOrEqual(
      useCasesForAttribute(secondAttribute.id, CURRENT_PERIOD).length,
    )
  })

  test('renders a row per attribute', () => {
    render(<RequirementsView view={DEFAULT_VIEW} onChange={() => {}} />)
    const table = estateTable()
    expect(within(table).getByText('Default status of the instrument')).toBeInTheDocument()
  })

  test('filters rows by the query', () => {
    render(<RequirementsView view={{ ...DEFAULT_VIEW, query: 'default status' }} onChange={() => {}} />)
    const table = estateTable()
    expect(within(table).getByText('Default status of the instrument')).toBeInTheDocument()
    expect(within(table).queryByText('Counterparty sector')).not.toBeInTheDocument()
  })

  /**
   * The search claimed to cover "the ecosystem" and matched attribute names
   * only. Searching a consumer or a lexicon term — both printed on screen —
   * found nothing. The three that resolve to a subset of these rows are
   * searched; the claim now says so.
   */
  test('finds the attributes a named consumer asks for', () => {
    render(<RequirementsView view={{ ...DEFAULT_VIEW, query: 'AnaCredit' }} onChange={() => {}} />)
    const table = estateTable()
    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows).toHaveLength(requirementsForUseCase('anacredit', CURRENT_PERIOD).length)
  })

  test('finds an attribute through the lexicon term behind it', () => {
    render(<RequirementsView view={{ ...DEFAULT_VIEW, query: 'Unlikely to pay' }} onChange={() => {}} />)
    const table = estateTable()
    expect(within(table).getByText('Unlikely-to-pay flag')).toBeInTheDocument()
  })

  /**
   * The finding this replaces: searching "Mainbank" — an entity whose name
   * the drawer prints in its own coverage table — answered "nothing in the
   * estate carries this name today". That is demonstrably false about the
   * environment's own contents, and it was the sentence a ten-line comment
   * defended as the most valuable answer the environment gives. An empty
   * state may say what it did not find. It may not make a claim about the
   * estate that the estate contradicts.
   */
  test('does not deny the existence of something the estate plainly holds', () => {
    render(<RequirementsView view={{ ...DEFAULT_VIEW, query: 'Mainbank' }} onChange={() => {}} />)
    const empty = screen.getByTestId('empty')
    expect(empty).not.toHaveTextContent(/nothing in the estate carries this name/i)
    expect(empty).toHaveTextContent(/Mainbank/)
    expect(empty).toHaveTextContent(/entit/i)
  })

  /**
   * And now that the block it names exists, it does not merely name it. The
   * sentence used to say Sourcing "is not built yet", which was true when it
   * was written and would have become exactly the kind of claim this empty
   * state exists to prevent.
   */
  test('an entity name carries the visitor to that entity in Sourcing', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<RequirementsView view={{ ...DEFAULT_VIEW, query: 'Mainbank' }} onChange={onChange} />)

    expect(screen.getByTestId('empty')).not.toHaveTextContent(/not built yet/i)
    await user.click(screen.getByRole('button', { name: /Open Mainbank in Sourcing/ }))

    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ destination: 'sourcing', tab: 'entities', selected: 'mainbank', query: '' }),
    )
  })

  test('says what it searched when a name really is absent, and offers the way on', () => {
    render(<RequirementsView view={{ ...DEFAULT_VIEW, query: 'zzzz-nothing' }} onChange={() => {}} />)
    const empty = screen.getByTestId('empty')
    expect(empty).toHaveTextContent(/attribute/i)
    expect(empty).toHaveTextContent(/term/i)
    expect(empty).toHaveTextContent(/consumer/i)
    expect(screen.getByRole('button', { name: /Start a request/ })).toBeInTheDocument()
  })

  /**
   * The button used to call onChange with selected: null, and in the empty
   * state selected is already null — so clicking the one call to action on
   * the one dead-end screen produced no visible change at all. A button that
   * visibly does nothing reads as broken, not as candid.
   */
  test('the way on does something visible and does not overstate what it is', async () => {
    const user = userEvent.setup()
    render(<RequirementsView view={{ ...DEFAULT_VIEW, query: 'zzzz-nothing' }} onChange={() => {}} />)

    expect(screen.queryByTestId('handover')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Start a request/ }))

    const handover = screen.getByTestId('handover')
    expect(handover).toHaveTextContent('zzzz-nothing')
    expect(handover).toHaveTextContent(/to build/i)
  })

  /**
   * The dead end hands over rather than ending. This box filters this table,
   * which is browsing; asking the whole estate — consumers, entities,
   * registers, and the seven-degree answer with the near miss named — is a
   * different question with a screen of its own, and the query goes with the
   * visitor so nothing is typed twice.
   */
  test('the empty state offers the whole estate, carrying what was typed', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<RequirementsView view={{ ...DEFAULT_VIEW, query: 'zzzz-nothing' }} onChange={onChange} />)

    await user.click(screen.getByRole('button', { name: /Ask the whole estate/ }))

    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ destination: 'requirements', do: 'explore', query: 'zzzz-nothing', selected: null }),
    )
  })

  test('selecting a row reports it', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<RequirementsView view={DEFAULT_VIEW} onChange={onChange} />)

    await user.click(screen.getByRole('button', { name: /Default status of the instrument/ }))
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ selected: 'default-status' }))
  })

  test('marks an attribute whose term carries a conflict', () => {
    render(<RequirementsView view={{ ...DEFAULT_VIEW, query: 'default status' }} onChange={() => {}} />)
    expect(screen.getByText('Conflict')).toBeInTheDocument()
  })

  /**
   * The term status column read the term's status today while every other
   * column read the chosen period, so at January 2022 a row said "In lexicon"
   * beside an availability of "Have the data, not the concept" — two cells on
   * one row contradicting each other.
   *
   * The row this walks is chosen from the model rather than named here. It
   * used to be the SME indicator, which was requested in April 2022 and
   * approved in February 2023 — the lexicon starting from zero, which is the
   * defect this run fixed. Terms the record itself approved are generated, so
   * naming one would tie this test to a seed; what has to hold is that all
   * three states appear on the same row as the period moves.
   */
  test('the term status is as at the period, like every other column', () => {
    const settled = settledInsideTheRecord()
    const attribute = attributes.find(
      (candidate) =>
        !candidate.orphan &&
        settled.some((term) => term.id === candidate.termId) &&
        // A query that matched two rows would make each assertion below
        // ambiguous, so walk an attribute whose name no other attribute
        // contains.
        attributes.filter((other) => other.name.includes(candidate.name)).length === 1,
    )!
    const term = termById(attribute.termId)
    const requested = recordIndex(term.requestedAt)
    const approved = recordIndex(term.approvedAt!)
    /*
      The screen reads the latest close, so the three states are asked of the
      function that decides them rather than of three renderings. It is the
      same function the table calls, which is what keeps this a test of the
      column rather than of a restatement of it.
    */
    const status = (period: Period) => termStatusFor(attribute, new Set<string>(), period, approvedAsAt).label

    expect(status(periods[requested - 1]!)).toBe('No term yet')
    expect(status(periods[approved - 1]!)).toBe('In approval')
    expect(status(term.approvedAt as Period)).toBe(TERM_STATUS_LABELS[term.status])

    render(<RequirementsView view={{ ...DEFAULT_VIEW, query: attribute.name }} onChange={() => {}} />)
    expect(screen.getByText(TERM_STATUS_LABELS[term.status])).toBeInTheDocument()
  })

  /**
   * The complement, and the finding this run is about: at January 2022 every
   * row read "In approval" over a coverage column showing 80–90 per cent
   * arriving — a bank with data that had agreed nothing. The terms the bank
   * has always had are in force in the first month of the record.
   */
  test('the settled vocabulary is not in the approval queue in the first month', () => {
    /*
      Asked of the column's own function at January 2022, because the screen
      reads the latest close and there is no longer a way to render it there.
      The rule is unchanged and so is the month it is about.
    */
    const labels = attributes.map(
      (attribute) => termStatusFor(attribute, new Set<string>(), '2022-01', approvedAsAt).label,
    )
    const inApproval = labels.filter((label) => label === 'In approval')
    const settled = labels.filter((label) => label === 'In lexicon' || label === 'Derivation')

    expect(settled.length).toBeGreaterThan(inApproval.length * 10)
  })

  test('marks an attribute with no term at all', () => {
    render(<RequirementsView view={{ ...DEFAULT_VIEW, query: 'legacy risk' }} onChange={() => {}} />)
    expect(screen.getByText('No term')).toBeInTheDocument()
  })

  test('the coverage column does not report the same figure for every row', () => {
    render(<RequirementsView view={DEFAULT_VIEW} onChange={() => {}} />)
    const cells = screen.getAllByTestId('coverage-cell').map((cell) => cell.textContent)
    expect(new Set(cells).size).toBeGreaterThan(3)
  })
})
