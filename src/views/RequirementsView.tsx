import { useState } from 'react'
import type { Attribute, DomainId, TermStatus, Touchpoint } from '../model/types'
import type { ViewState } from '../routes'
import { periodLabel, periods, type Period } from '../model/periods'
import { attributes, orphanAttributes, unsourcedAttributes } from '../model/attributes'
import { termById, existsAsAt, approvedAsAt } from '../model/terms'
import { useCaseById } from '../model/useCases'
import { entities } from '../model/entities'
import { conflicts, conflictCount } from '../derive/conflicts'
import { requirementTotal, termTotal, termTotalAsAt } from '../derive/counts'
import { useCases } from '../model/useCases'
import { sortByDemand } from '../derive/attributeOrder'
import {
  neverRequestedAttributes,
  requestedAttributeCount,
  unrequestedAttributeCount,
  useCasesForAttribute,
} from '../model/requirements'
import { overallCoverage } from '../derive/coverage'
import { availabilityFor, availabilityLabel } from '../derive/availability'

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
export const touchpoints: Touchpoint[] = [
  {
    capabilityId: 'structured-lexicon-index',
    blockId: 'requirements',
    triggerId: 'explore',
    place: 'requirements-view:search',
    need: 'Whether the word somebody typed is already an agreed term — which today means reading documents rather than searching anything.',
  },
  {
    capabilityId: 'term-attribute-proposal',
    blockId: 'requirements',
    triggerId: 'explore',
    place: 'requirements-view:term-status',
    need: 'Which term a row without one should be carrying, and whether the one it has still fits what is being asked for.',
  },
  {
    capabilityId: 'availability-readiness',
    blockId: 'sourcing',
    triggerId: 'explore',
    place: 'requirements-view:availability',
    need: 'Whether the bank already has this data, has part of it, or has none of it — the answer this column gives for every row, and the one people wait weeks for today.',
  },
  {
    capabilityId: 'cross-report-conflict-detection',
    blockId: 'requirements',
    triggerId: 'explore',
    place: 'requirements-view:conflicts-figure',
    need: 'Which settled terms a consumer is quietly reading its own way, and from which month.',
  },
  {
    capabilityId: 'coverage-analysis',
    blockId: 'requirements',
    triggerId: 'prove',
    place: 'requirements-view:orphans-figure',
    need: 'How many attributes sit in the store with no lexicon term against them at all.',
  },
  {
    capabilityId: 'coverage-analysis',
    blockId: 'sourcing',
    triggerId: 'prove',
    place: 'requirements-view:unsourced-figure',
    need: 'How many attributes are modelled and agreed with no source registered behind them.',
  },
  {
    capabilityId: 'coverage-analysis',
    blockId: 'requirements',
    triggerId: 'prove',
    place: 'requirements-view:unrequested-figure',
    need: 'How many attributes are still sourced, stored and rebuilt every month although nobody has asked for them in any of the 54 months — the line in the table saying nothing today notices that.',
  },
  {
    capabilityId: 'provenance-log',
    blockId: 'requirements',
    triggerId: 'change',
    place: 'requirements-view:handover',
    need: 'What was searched, what was found missing and what the person decided to do about it, kept where the next person asking the same question can find it instead of starting over.',
  },
]

const DOMAIN_LABELS: Record<DomainId, string> = {
  credits: 'Credits',
  consumer: 'Consumer',
  markets: 'Markets',
  accounting: 'Accounting',
}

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
function conflictedTermIds(period: Period): Set<string> {
  return new Set(conflicts(period).map((conflict) => conflict.termId))
}

/**
 * As at the period, like every other column. It was not: it read the term's
 * status today, so at January 2022 a row could say "In lexicon" beside an
 * availability of "Have the data, not the concept" — the two cells
 * contradicting each other across four inches of table. A term that had not
 * been requested yet was not in the lexicon, and one still in the approval
 * queue was not either.
 */
function termStatusFor(attribute: Attribute, conflicted: Set<string>, period: Period): { label: string; tone: string } {
  if (attribute.orphan) return { label: 'No term', tone: 'bad' }

  const term = termById(attribute.termId)
  if (!existsAsAt(term, period)) return { label: 'No term yet', tone: 'bad' }
  if (!approvedAsAt(term, period)) return { label: 'In approval', tone: 'warn' }
  if (conflicted.has(attribute.termId)) return { label: 'Conflict', tone: 'warn' }

  return { label: TERM_STATUS_LABELS[term.status], tone: term.status === 'in-lexicon' ? 'good' : 'warn' }
}

/**
 * The three names a visitor will type that resolve to rows in this table.
 * Anything else — a source, a data product, a rule — belongs to a block that
 * is not built, and the empty state says so rather than pretending to have
 * looked.
 */
function matchesQuery(attribute: Attribute, query: string, period: Period): boolean {
  if (attribute.name.toLowerCase().includes(query)) return true
  if (!attribute.orphan && termById(attribute.termId).name.toLowerCase().includes(query)) return true
  return useCasesForAttribute(attribute.id, period).some((useCaseId) =>
    useCaseById(useCaseId).name.toLowerCase().includes(query),
  )
}

export function RequirementsView({ view, onChange }: { view: ViewState; onChange: (next: ViewState) => void }) {
  const query = view.query.trim().toLowerCase()
  const matched = query ? attributes.filter((attribute) => matchesQuery(attribute, query, view.period)) : attributes
  const rows = sortByDemand(matched, view.period)
  const conflicted = conflictedTermIds(view.period)
  const namedEntity = query ? (entities.find((entity) => entity.name.toLowerCase().includes(query)) ?? null) : null

  /**
   * The only piece of state in this environment that does not live in the
   * URL. It is a disclosure on a dead-end screen, not a finding: nobody needs
   * to send a colleague a link to a panel that is open.
   */
  const [handoverOpen, setHandoverOpen] = useState(false)

  /** Counted, not stated: the terms two consumers each read their own way. */
  const twoSided = conflicts(view.period).filter((conflict) => conflict.deviations.length > 1).length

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
      what: `Read by at least one consumer in a way that departs from the agreed definition as at ${periodLabel(view.period)}`,
      figure: `${conflictCount(view.period)} of the ${termTotalAsAt(view.period)} terms then in force`,
      note: `A deviating consumer is a second definition on a settled term: the consumer’s reading, and the lexicon’s${
        twoSided > 0
          ? `. ${twoSided} of them ${twoSided === 1 ? 'carries' : 'carry'} a third, read by two consumers at once`
          : ''
      }.`,
    },
  ]

  return (
    <section className="list">
      {/*
        TWO SENTENCES, AND THEN THE TABLE.

        This grew to four paragraphs. Every sentence in them was true and
        every figure was counted, and that is exactly why it was hard to cut —
        but four paragraphs of prose above a table is the failure this screen
        was built to avoid. On a 1440×860 laptop the header alone filled half
        the viewport, so the first thing a management team saw was an essay
        about a spreadsheet rather than the spreadsheet. Nothing was deleted:
        the rest moved into the disclosure below, where a reader meets it
        after the table has already said what it is.

        The first sentence is the one the screen exists to make. The second
        earns its place by reconciling it with the row count underneath —
        without it the screen shows 167 in the caption and 204 rows below,
        two totals for "attributes" and nothing explaining the gap, which was
        a finding here once already.
      */}
      <header className="list__head">
        <h1 className="list__title">Requirements &amp; Definitions</h1>
        <hr className="list__rule" />
        {/*
          "Most of the work is the same datum asked for again" was asserted
          rather than counted, and now that the register is period-aware it
          stopped being true at the early periods: 23 requirements over 16
          attributes is not "most". The claim is the arithmetic instead, so it
          is right in every one of the 54 months and stronger in the one a
          visitor lands on.
        */}
        <p className="list__caption" data-testid="caption-demand">
          <strong>{requirementTotal(view.period)} requirements</strong> raised as at {periodLabel(view.period)} resolve
          to {requestedAttributeCount(view.period)} distinct attributes:{' '}
          {requirementTotal(view.period) - requestedAttributeCount(view.period)} of them ask for a datum somebody else
          had already asked for.
        </p>
        {/*
          "The table below holds all 204" was also a promise the empty state
          could not keep: search for something absent and the sentence stayed,
          above no table at all. It is a statement about the estate now, which
          is true in both states and reconciles the caption above with the
          rows below in either.

          Two figures, not one, since demand became period-aware. "Not asked
          for as at March 2022" and "never asked for by anybody" are different
          claims, and printing only the first would have this screen say that
          188 attributes were built for nobody in January 2022, when what had
          actually happened is that the record had only just opened. That is
          the same error as ramping an entity that never onboarded — so the
          second figure is counted too, one line down.
        */}
        <p className="list__caption" data-testid="caption-total">
          The estate holds {requestedAttributeCount(view.period) + unrequestedAttributeCount(view.period)} attributes in
          all — the {requestedAttributeCount(view.period)} asked for by at least one consumer as at{' '}
          {periodLabel(view.period)}, and {unrequestedAttributeCount(view.period)} nobody had asked for.
        </p>
        {query !== '' && rows.length > 0 && (
          <p className="list__filtered">
            {rows.length} of {attributes.length} attributes shown — matched on the attribute name, the lexicon term
            behind it, or the consumer asking for it.
          </p>
        )}
      </header>

      {/*
        The four findings that used to sit above the table, counted the same
        way and folded into one line. A table rather than paragraphs, because
        that is what the rest of this screen is and because the figure and the
        thing it counts belong in adjacent cells rather than in the middle of
        a sentence. Closed by default: a reader who came to look at the estate
        gets the estate, and a reader who wants to know what else the rows say
        is one click away.
      */}
      {rows.length > 0 && (
        <details className="findings">
          {/*
            "counted from the same 204 rows" would have been the neater line
            and it is not true of all four: the conflict figure counts terms,
            not attributes, which is the exact mistake this screen made once
            before when it set 9 terms against 179 attributes in one fraction.
            The unit belongs in each row, and the summary claims nothing about
            what is being counted.
          */}
          <summary className="findings__summary">{findings.length} more figures behind this table</summary>
          {/*
            Named, because there are two tables on this screen now and an
            unnamed one is indistinguishable from the other to anything not
            looking at pixels — a screen reader, or a test.
          */}
          <table className="minitable findings__table" aria-label="Figures counted from the same rows">
            <thead>
              <tr>
                <th scope="col">What</th>
                <th scope="col">How many</th>
                <th scope="col">Why it is worth counting</th>
              </tr>
            </thead>
            <tbody>
              {findings.map((finding) => (
                <tr key={finding.id} data-testid={finding.id}>
                  <td>{finding.what}</td>
                  <td className="findings__figure">
                    <strong>{finding.figure}</strong>
                  </td>
                  <td className="findings__note">{finding.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}

      {rows.length === 0 ? (
        <div className="list__empty" data-testid="empty">
          {namedEntity !== null ? (
            <>
              <p className="list__empty-line">
                “{view.query}” is not an attribute — it is one of the {entities.length} entities delivering into this
                estate.
              </p>
              <p className="list__empty-note">
                {namedEntity.name} has been delivering since {periodLabel(namedEntity.onboardedAt)}. What it sends, how
                completely and how late belongs to Sourcing, which is not built yet — but every attribute in this table
                carries {namedEntity.name} in its own coverage table, month by month. This box searches attribute
                names, the lexicon terms behind them and the consumers asking for them; it does not search entities,
                because every entity delivers into every attribute and the answer would be all{' '}
                {attributes.length} rows.
              </p>
            </>
          ) : (
            <>
              <p className="list__empty-line">Nothing matches “{view.query}”.</p>
              <p className="list__empty-note">
                No attribute, no lexicon term and no consumer carries this name as at {periodLabel(view.period)}. That
                is an answer rather than a dead end — the same answer as today, minus the six weeks of waiting for
                someone to look. What this box does not reach yet: sources, data products, transformation logic and
                quality rules, each of which lives in a block that has no screen behind it.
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
              <p className="handover__lead">
                What would be carried into the request, so none of it is typed twice
              </p>
              <ul className="handover__list">
                <li>
                  <strong>The wording</strong> — “{view.query}”
                </li>
                <li>
                  <strong>The reporting period</strong> — {periodLabel(view.period)}
                </li>
                <li>
                  <strong>What was already searched</strong> — {attributes.length} attributes, {termTotal()} lexicon
                  terms and {useCases.length} consumers, none of them carrying this name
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
                Requires · the intake flow<span className="tag tag--build">to build</span>
              </p>
            </div>
          ) : (
            <button className="button" type="button" onClick={() => setHandoverOpen(true)}>
              Start a request for it
            </button>
          )}
        </div>
      ) : (
        <table className="table" aria-label="Attributes in the estate">
          <thead>
            <tr>
              <th scope="col">Attribute</th>
              <th scope="col">Term status</th>
              <th scope="col" className="table__num">
                Requested by
              </th>
              <th scope="col" className="table__num">
                Coverage
              </th>
              <th scope="col">Availability</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((attribute) => {
              const status = termStatusFor(attribute, conflicted, view.period)
              const selected = view.selected === attribute.id
              const consumers = useCasesForAttribute(attribute.id, view.period).length

              return (
                <tr key={attribute.id} aria-selected={selected} className={selected ? 'table__row--on' : undefined}>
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
                    A bare 0 in this column reads as a broken row rather than
                    an answer. It is neither: it is the twenty-five attributes
                    the caption accounts for, and naming them here is what
                    keeps the two figures above reconciling in front of the
                    reader instead of on trust.
                  */}
                  <td className="table__num">
                    {consumers === 0 ? <span className="table__none">0 · asked for by nobody</span> : consumers}
                  </td>
                  <td className="table__num" data-testid="coverage-cell">
                    {Math.round(overallCoverage(attribute.id, view.period) * 100)}%
                  </td>
                  <td>{availabilityLabel(availabilityFor(attribute.id, view.period))}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
    </section>
  )
}
