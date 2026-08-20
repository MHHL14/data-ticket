import { useState } from 'react'
import type { Attribute, Term, TermStatus, Touchpoint } from '../model/types'
import { touchpoints } from './requirementsTouchpoints'
import type { ViewState } from '../routes'
import { CURRENT_PERIOD, periodLabel, periods, type Period } from '../model/periods'
import { attributes, orphanAttributes } from '../model/attributes'
import { unsourcedAttributes } from '../model/sources'
import { termById, existsAsAt } from '../model/terms'
import { entities } from '../model/entities'
import { DOMAIN_LABELS } from '../model/domains'
import { neverRequestedAttributes } from '../model/requirements'
import type { Conflict } from '../derive/conflicts'
import { ObjectList } from '../ui/ObjectList'
import type { Estate } from '../derive/withSession'
import { useEstate } from '../ui/SessionContext'
import { ToBuild } from '../ui/ObjectDrawer'

/**
 * A table, not an article. The people this is built for spend their working
 * day in spreadsheets, and a screen that reads like prose reads to them as a
 * slide deck about software rather than software. Two hundred rows with a
 * sortable-looking header and a column of percentages says "this is the
 * estate" before anyone has read a word of it; three paragraphs saying the
 * same thing says "this is a mock-up".
 *
 * The empty state is the part worth defending, and it was being defended for
 * the wrong sentence. "We do not have this" is one of the most valuable
 * answers this environment can give, and the one people currently wait six
 * weeks for — but the environment was giving it about things it had never
 * looked for. The box said "search the ecosystem" and matched attribute names
 * alone, so typing "Mainbank", an entity whose name the drawer prints in its
 * own coverage table, produced "nothing in the estate carries this name
 * today". A false statement about the estate's own contents, in the one place
 * the environment is trying hardest to be believed.
 *
 * The claim and the behaviour now agree from both ends. The search reaches
 * the three things that resolve to a subset of these rows — the attribute,
 * the lexicon term behind it, and the consumer asking for it — which is
 * honest work rather than a widened label: searching a consumer really does
 * return that consumer's demand, which is the reverse lookup the design asks
 * for. Entities are deliberately not matched, because every entity delivers
 * into every attribute and a query returning all two hundred rows is a
 * non-filter wearing the costume of an answer. Instead the empty state
 * recognises an entity name and says what it is and where it lives. An empty
 * state may say what it did not find; it may not make a claim about the
 * estate that the estate contradicts.
 *
 * Nothing here is stored. Every column is counted at the moment it is shown,
 * from the period the visitor has chosen, which is why the coverage figures
 * move when the period does.
 */

/**
 * What this screen cannot answer on its own.
 *
 * Declared here rather than annotated centrally, because the person who knows
 * that a column is standing in for a capability is the person writing the
 * column. Each entry names the place, the block whose question is being asked
 * there — not the screen it is drawn on, which is why the availability column
 * is a Sourcing touchpoint — and one sentence a reader can check against what
 * is in front of them.
 *
 * Nothing here inflates. A figure counted straight out of a register the bank
 * already keeps is not a touchpoint: the requirement totals, the coverage
 * percentages and the consumer counts all come from registers that exist, and
 * declaring them would buy a bigger number at the cost of the only thing that
 * makes the number worth anything.
 */
export { touchpoints } from './requirementsTouchpoints'

/** Exported so a test can name a status without re-typing its wording here. */
export const TERM_STATUS_LABELS: Record<TermStatus, string> = {
  'in-lexicon': 'In lexicon',
  'needs-derivation': 'Derivation',
  'new-term': 'New term',
}

/**
 * Two hundred rows each asking "does my term conflict?" would recompute the
 * whole conflict set two hundred times over. It is derived once per render
 * and looked up per row — still counted, never stored.
 */
function conflictedTermIds(conflicts: Conflict[]): Set<string> {
  return new Set(conflicts.map((conflict) => conflict.termId))
}

/**
 * As at the period, like every other column. It was not: it read the term's
 * status today, so at January 2022 a row could say "In lexicon" beside an
 * availability of "Have the data, not the concept" — the two cells
 * contradicting each other across four inches of table. A term that had not
 * been requested yet was not in the lexicon, and one still in the approval
 * queue was not either.
 *
 * EXPORTED, BECAUSE THE STATES IT DECIDES BELONG TO MONTHS THIS SCREEN NO
 * LONGER RENDERS. The table reads the latest close — what somebody needs and
 * what it means is not an event in a month — so the three states this walks
 * through across a term's life are asked of it directly rather than of three
 * renderings of a screen that can only be in one of them. It is the same
 * function the table calls, which is what keeps that a test of the column
 * rather than of a restatement of it.
 */
export function termStatusFor(
  attribute: Attribute,
  conflicted: Set<string>,
  period: Period,
  approved: (term: Term, period: Period) => boolean,
): { label: string; tone: string } {
  if (attribute.orphan) return { label: 'No term', tone: 'bad' }

  const term = termById(attribute.termId)
  if (!existsAsAt(term, period)) return { label: 'No term yet', tone: 'bad' }
  if (!approved(term, period)) return { label: 'In approval', tone: 'warn' }
  if (conflicted.has(attribute.termId)) return { label: 'Conflict', tone: 'warn' }

  return { label: TERM_STATUS_LABELS[term.status], tone: term.status === 'in-lexicon' ? 'good' : 'warn' }
}

/**
 * The three names a visitor will type that resolve to rows in this table.
 * Anything else — a source, a data product, a rule — belongs to a block that
 * is not built, and the empty state says so rather than pretending to have
 * looked.
 */
function matchesQuery(attribute: Attribute, query: string, period: Period, estate: Estate): boolean {
  if (attribute.name.toLowerCase().includes(query)) return true
  if (!attribute.orphan && termById(attribute.termId).name.toLowerCase().includes(query)) return true
  /*
    Through the session layer, so a consumer the visitor raised themselves is
    searchable by name exactly like the ten that shipped. Reading the record
    directly here would leave one consumer in this environment that the one
    screen listing demand cannot find.
  */
  return estate
    .useCasesForAttribute(attribute.id, period)
    .some((useCaseId) => estate.useCaseById(useCaseId, period).name.toLowerCase().includes(query))
}

export function RequirementsView({ view, onChange }: { view: ViewState; onChange: (next: ViewState) => void }) {
  const estate = useEstate()
  const query = view.query.trim().toLowerCase()
  const matched = query ? attributes.filter((attribute) => matchesQuery(attribute, query, CURRENT_PERIOD, estate)) : attributes
  const rows = estate.sortByDemand(matched, CURRENT_PERIOD)
  const conflicted = conflictedTermIds(estate.conflicts(CURRENT_PERIOD))
  const namedEntity = query ? (entities.find((entity) => entity.name.toLowerCase().includes(query)) ?? null) : null

  /**
   * The only piece of state in this environment that does not live in the
   * URL. It is a disclosure on a dead-end screen, not a finding: nobody needs
   * to send a colleague a link to a panel that is open.
   */
  const [handoverOpen, setHandoverOpen] = useState(false)

  /** Counted, not stated: the terms two consumers each read their own way. */
  const twoSided = estate.conflicts(CURRENT_PERIOD).filter((conflict) => conflict.deviations.length > 1).length

  /**
   * What the table holds that reading down it will not show. Each of these
   * was a paragraph above the table until the header had grown to four of
   * them; none of the facts changed and none of the figures became a written
   * number, they moved to where a reader meets them after the table rather
   * than in front of it.
   *
   * The id is the test hook as well as the React key, so a fact that gets
   * quietly dropped from this list takes a failing test with it.
   */
  const findings = [
    /**
     * THE RECONCILIATION, MOVED OUT OF THE READER'S WAY.
     *
     * This was the second paragraph above the table, and it earned that place
     * honestly: without it the header claims 167 attributes over a table of
     * 204 rows, two totals for one word and nothing accounting for the gap.
     *
     * What it could not survive was being read by somebody who had never seen
     * this environment. The first two things they met were both arithmetic
     * about a noun — *attribute* — that neither sentence defines, and the
     * second was arithmetic reconciling the first. A reconciliation answers a
     * question a reader has not asked yet. So it is here, with the other
     * counted figures, one click from the caption it reconciles: the same
     * three numbers, still on the screen, still checkable, no longer standing
     * between a stranger and the estate.
     */
    {
      id: 'caption-total',
      what: `In the estate, and asked for by nobody as at ${periodLabel(CURRENT_PERIOD)}`,
      figure: `${estate.unrequestedAttributeCount(CURRENT_PERIOD)} of ${
        estate.requestedAttributeCount(CURRENT_PERIOD) + estate.unrequestedAttributeCount(CURRENT_PERIOD)
      }`,
      note: `That is the whole of the difference between the ${estate.requestedAttributeCount(
        CURRENT_PERIOD,
      )} attributes the caption above counts and the rows in this table. They are sourced, stored and rebuilt every month like the rest.`,
    },
    {
      id: 'caption-unrequested',
      what: `Asked for by nobody, in any of the ${periods.length} months`,
      figure: `${neverRequestedAttributes().length} attributes`,
      note: 'Still sourced, still stored and still rebuilt every month, and nothing today notices that nobody wants them.',
    },
    /**
     * The orphans were visible only as a "No term" marker on a row, which
     * made their number something a visitor could work out by counting rather
     * than something the screen said. They matter more than that: a consumer
     * cannot request an attribute that carries no definition, so no
     * requirement points at one, so a consumer's portfolio picture — the view
     * the design puts above everything else — can structurally never report
     * this degree. That is correct per consumer, and it means the estate's
     * most dangerous category is invisible in exactly the place people will
     * look. It is counted here instead.
     */
    {
      id: 'caption-orphans',
      what: 'Carrying no lexicon term at all',
      figure: `${orphanAttributes().length} of ${attributes.length}`,
      note: 'They sit in the store, defined by nobody — have the data, not the concept, the degree that costs the most to discover: the other six turn up when somebody goes looking for a definition, and this one only turns up if somebody goes looking for the data. No consumer can ask for them, so they appear in no consumer’s portfolio view.',
    },
    {
      id: 'caption-unsourced',
      what: 'Modelled and agreed, with no source registered',
      figure: `${unsourcedAttributes().length} attributes`,
      note: 'The mirror image of the row above, and why those rows read 0% rather than low — there is no feed there to be incomplete about.',
    },
    /**
     * This read "9 of those 179 are defined differently by more than one
     * consumer", and it was wrong twice. 9 counts terms and 179 counts
     * attributes, so the fraction set two different populations against each
     * other. And "more than one consumer" was false of eight of the nine:
     * each carries exactly one deviating consumer, and the second reading is
     * the lexicon's — which is not a consumer. The drawer had it right all
     * along ("N definitions on one term"); this is the list catching up.
     */
    {
      id: 'caption-conflicts',
      what: `Read by at least one consumer in a way that departs from the agreed definition as at ${periodLabel(CURRENT_PERIOD)}`,
      figure: `${estate.conflictCount(CURRENT_PERIOD)} of the ${estate.termTotalAsAt(CURRENT_PERIOD)} terms then in force`,
      note: `A deviating consumer is a second definition on a settled term: the consumer’s reading, and the lexicon’s${
        twoSided > 0
          ? `. ${twoSided} of them ${twoSided === 1 ? 'carries' : 'carry'} a third, read by two consumers at once`
          : ''
      }.`,
    },
  ]

  return (
    <ObjectList
      title="Requirements & Definitions"
      /*
        ONE SENTENCE, AND THEN THE TABLE.

        This grew to four paragraphs. Every sentence in them was true and
        every figure was counted, and that is exactly why it was hard to cut —
        but four paragraphs of prose above a table is the failure this screen
        was built to avoid. On a 1440×860 laptop the header alone filled half
        the viewport, so the first thing a management team saw was an essay
        about a spreadsheet rather than the spreadsheet. Nothing was deleted:
        the rest moved into the disclosure below, where a reader meets it
        after the table has already said what it is.

        Then two became one, and this is the landing screen, so it is worth
        saying which one went and why. The second reconciled the 167 above with
        the 204 rows below — true, counted, and the second consecutive sentence
        of arithmetic that a stranger with no guide had to get through before
        seeing any of the estate. A reconciliation answers a question nobody
        has asked yet. It is a row in the disclosure now, three lines down and
        still carrying all three figures.

        What is left is the one sentence the screen exists to make.
      */
      captions={[
        {
          /*
            "Most of the work is the same datum asked for again" was asserted
            rather than counted, and now that the register is period-aware it
            stopped being true at the early periods: 23 requirements over 16
            attributes is not "most". The claim is the arithmetic instead, so
            it is right in every one of the 54 months and stronger in the one
            a visitor lands on.
          */
          id: 'caption-demand',
          body: (
            <>
              <strong>{estate.requirementTotal(CURRENT_PERIOD)} requirements</strong> raised as at {periodLabel(CURRENT_PERIOD)}{' '}
              resolve to {estate.requestedAttributeCount(CURRENT_PERIOD)} distinct attributes:{' '}
              {estate.requirementTotal(CURRENT_PERIOD) - estate.requestedAttributeCount(CURRENT_PERIOD)} of them ask for a datum somebody
              else had already asked for.
            </>
          ),
        },
      ]}
      note={
        query !== '' && rows.length > 0 ? (
          <>
            {rows.length} of {attributes.length} attributes shown — matched on the attribute name, the lexicon term
            behind it, or the consumer asking for it.
          </>
        ) : undefined
      }
      findings={findings}
      tableLabel="Attributes in the estate"
      columns={[
        { key: 'attribute', header: 'Attribute' },
        { key: 'term-status', header: 'Term status' },
        /*
          The header carries the unit, because the cell is a bare number and a
          bare number in a column called "Requested by" is nine of something a
          stranger has to guess at — nine people, nine requests, nine teams.
          It is nine consumers, and the column says so rather than leaving it
          to the drawer to explain one click later.
        */
        { key: 'requested-by', className: 'table__num', header: 'Consumers asking' },
        { key: 'coverage', className: 'table__num', header: 'Coverage' },
        { key: 'availability', header: 'Availability' },
      ]}
      rows={rows}
      rowKey={(attribute) => attribute.id}
      period={CURRENT_PERIOD}
      selected={view.selected}
      onSelect={(attribute) => onChange({ ...view, selected: attribute.id })}
      query={view.query}
      renderRow={(attribute) => {
        const status = termStatusFor(attribute, conflicted, CURRENT_PERIOD, estate.approvedAsAt)
        const consumers = estate.useCasesForAttribute(attribute.id, CURRENT_PERIOD).length

        return (
          <>
            <td>
              <button
                className="table__name"
                type="button"
                onClick={() => onChange({ ...view, selected: attribute.id })}
              >
                {attribute.name}
              </button>
              <span className="table__sub">
                {DOMAIN_LABELS[attribute.domain]}
                {attribute.derived && ' · derived'}
                {attribute.cde && ' · critical'}
              </span>
            </td>
            <td>
              <span className={`tag tag--${status.tone}`}>{status.label}</span>
            </td>
            {/*
              A bare 0 in this column reads as a broken row rather than an
              answer. It is neither: it is the twenty-five attributes the
              caption accounts for, and naming them here is what keeps the two
              figures above reconciling in front of the reader instead of on
              trust.
            */}
            <td className="table__num">
              {consumers === 0 ? <span className="table__none">0 · asked for by nobody</span> : consumers}
            </td>
            <td className="table__num" data-testid="coverage-cell">
              {Math.round(estate.overallCoverage(attribute.id, CURRENT_PERIOD) * 100)}%
            </td>
            <td>{estate.availabilityLabel(estate.availabilityFor(attribute.id, CURRENT_PERIOD))}</td>
          </>
        )
      }}
      empty={() => (
        <>
          {namedEntity !== null ? (
            <>
              <p className="list__empty-line">
                “{view.query}” is not an attribute — it is one of the {entities.length} entities delivering into this
                estate.
              </p>
              {/*
                This said that what an entity sends "belongs to Sourcing, which
                is not built yet". Sourcing is built now, so the sentence had
                become the one thing this empty state exists to prevent: a
                claim about the estate that the estate contradicts. It does not
                merely point at the block either — it carries the visitor
                there, to that entity, with the query dropped, because the
                reader typed a name and the environment now knows where the
                answer is.
              */}
              <p className="list__empty-note">
                {namedEntity.name} has been delivering since {periodLabel(namedEntity.onboardedAt)}. What it sends, how
                completely and how late is in Sourcing, one click away — and every attribute in this table carries{' '}
                {namedEntity.name} in its own coverage table, month by month. This box searches attribute names, the
                lexicon terms behind them and the consumers asking for them; it does not search entities, because every
                entity delivers into every attribute and the answer would be all {attributes.length} rows.
              </p>
              <button
                className="button"
                type="button"
                onClick={() =>
                  onChange({
                    ...view,
                    destination: 'sourcing',
                    tab: 'entities',
                    selected: namedEntity.id,
                    query: '',
                  })
                }
              >
                Open {namedEntity.name} in Sourcing
              </button>
            </>
          ) : (
            <>
              <p className="list__empty-line">Nothing matches “{view.query}”.</p>
              <p className="list__empty-note">
                No attribute, no lexicon term and no consumer carries this name as at {periodLabel(CURRENT_PERIOD)}. That
                is an answer rather than a dead end — the same answer as today, minus the six weeks of waiting for
                someone to look. What this box does not reach: the registers a datum originates in and the entities
                that deliver it, which have their own screen in Sourcing; the data products, the steps between them and
                the monthly rebuild, which have their own screen in Integration &amp; Products; and the quality rules,
                the controls over them and the chain back to a source, which have their own screen in Quality, Controls
                &amp; Lineage — every block in this environment has one now.
              </p>
            </>
          )}
          {/*
            This used to call onChange with selected: null, and in the empty
            state selected is already null — so the one call to action on the
            one dead-end screen produced no visible change whatsoever. A
            button that visibly does nothing does not read as candid, it reads
            as broken, and on the screen where the environment is asking for
            the most trust.

            The intake flow itself arrives in a later plan. What exists now is
            the handover: the button shows exactly what would be carried into
            it, so nothing the visitor has already told the environment would
            have to be typed again. That is a real answer to a real question —
            "and then what?" — and it is marked to build rather than dressed
            up as working.
          */}
          {handoverOpen ? (
            <div className="handover" data-testid="handover">
              <p className="handover__lead">What would be carried into the request, so none of it is typed twice</p>
              <ul className="handover__list">
                <li>
                  <strong>The wording</strong> — “{view.query}”
                </li>
                <li>
                  <strong>The reporting period</strong> — {periodLabel(CURRENT_PERIOD)}
                </li>
                <li>
                  <strong>What was already searched</strong> — {attributes.length} attributes, {estate.termTotal()} lexicon
                  terms and {estate.consumers(CURRENT_PERIOD).length} consumers, none of them carrying this name
                </li>
                <li>
                  <strong>Who would pick it up</strong> — the term proposal queue, if it turns out to need a new
                  definition, and Data Sourcing if it needs a delivery agreement
                </li>
              </ul>
              <p className="handover__note">
                The intake itself is the next thing to be built. Saying so costs less than a button that quietly does
                nothing.
              </p>
              <p className="callout__requires">
                Requires · the intake flow<ToBuild />
              </p>
            </div>
          ) : (
            <button className="button" type="button" onClick={() => setHandoverOpen(true)}>
              Start a request for it
            </button>
          )}
          {/*
            And the way out of the block altogether. This box filters *this
            table*, which is browsing and is worth keeping — but a name absent
            from two hundred attributes may well be a consumer, an entity or a
            register, and the seven-degree answer with the near miss stated is
            a question rather than a filter. Explore is where that is asked,
            and the wording goes with the visitor so nothing is typed twice.
          */}
          <button
            className="button button--quiet"
            type="button"
            onClick={() => onChange({ ...view, destination: 'requirements', do: 'explore', selected: null })}
          >
            Ask the whole estate instead
          </button>
        </>
      )}
    />
  )
}
