import type { Attribute, DomainId, TermStatus } from '../model/types'
import type { ViewState } from '../routes'
import { periodLabel, type Period } from '../model/periods'
import { attributes, orphanAttributes, unsourcedAttributes } from '../model/attributes'
import { termById } from '../model/terms'
import { conflicts, conflictCount } from '../derive/conflicts'
import { requirementTotal } from '../derive/counts'
import { sortByDemand } from '../derive/attributeOrder'
import { requestedAttributeCount, unrequestedAttributeCount, useCasesForAttribute } from '../model/requirements'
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
 * The empty state is the part worth defending. "We do not have this" is not a
 * failure of the search — it is one of the most valuable answers this
 * environment can give, and the one people currently wait six weeks for.
 * Today someone asks for a datum, it goes into a queue, and a month and a
 * half later the answer comes back that nothing by that name exists. So a
 * query with no matches must not dead-end in an apologetic blank panel: it
 * says plainly that nothing in the estate carries this name, which is an
 * answer, and then offers the way on. Same situation as today, minus the six
 * weeks.
 *
 * Nothing here is stored. Every column is counted at the moment it is shown,
 * from the period the visitor has chosen, which is why the coverage figures
 * move when the period does.
 */

const DOMAIN_LABELS: Record<DomainId, string> = {
  credits: 'Credits',
  consumer: 'Consumer',
  markets: 'Markets',
  accounting: 'Accounting',
}

const TERM_STATUS_LABELS: Record<TermStatus, string> = {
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

function termStatusFor(attribute: Attribute, conflicted: Set<string>): { label: string; tone: string } {
  if (attribute.orphan) return { label: 'No term', tone: 'bad' }
  if (conflicted.has(attribute.termId)) return { label: 'Conflict', tone: 'warn' }
  const term = termById(attribute.termId)
  return { label: TERM_STATUS_LABELS[term.status], tone: term.status === 'in-lexicon' ? 'good' : 'warn' }
}

export function RequirementsView({ view, onChange }: { view: ViewState; onChange: (next: ViewState) => void }) {
  const query = view.query.trim().toLowerCase()
  const matched = query ? attributes.filter((attribute) => attribute.name.toLowerCase().includes(query)) : attributes
  const rows = sortByDemand(matched)
  const conflicted = conflictedTermIds(view.period)

  return (
    <section className="list">
      <header className="list__head">
        <h1 className="list__title">Requirements &amp; Definitions</h1>
        <hr className="list__rule" />
        <p className="list__caption">
          <strong>{requirementTotal()} requirements</strong> over {requestedAttributeCount()} unique attributes — most
          of the work is the same datum asked for again.{' '}
          <span data-testid="caption-conflicts">
            {conflictCount(view.period)} of those {requestedAttributeCount()} are defined differently by more than one
            consumer as at {periodLabel(view.period)}
          </span>
          ; the rest agree.
        </p>
        {/*
          Two different totals for "attributes" used to sit on this screen at
          once: 179 in the caption, 204 rows below it, and nothing explaining
          the gap. The gap is real and it is worth more than the tidiness of
          hiding it, so both numbers are stated and the difference is named.
          Every figure here is counted; none of them is written down anywhere.
        */}
        <p className="list__caption" data-testid="caption-total">
          The table below holds all {requestedAttributeCount() + unrequestedAttributeCount()} attributes in the estate:
          the {requestedAttributeCount()} above, plus {unrequestedAttributeCount()} that no consumer asks for at all.
          Those are still sourced, still stored and still rebuilt every month. Nothing today notices that nobody wants
          them.
        </p>
        {/*
          The orphans were visible only as a "No term" marker on a row, which
          made their number something a visitor could work out by counting
          rather than something the screen said. They matter more than that:
          a consumer cannot request an attribute that carries no definition,
          so no requirement points at one, so a consumer's portfolio picture —
          the view the design puts above everything else — can structurally
          never report this degree. That is correct per consumer and it means
          the estate's most dangerous category is invisible in exactly the
          place people will look. It is counted here instead.
        */}
        <p className="list__caption" data-testid="caption-orphans">
          <strong>
            {orphanAttributes().length} of those {attributes.length} carry no lexicon term at all.
          </strong>{' '}
          They sit in the store, defined by nobody — <em>have the data, not the concept</em>, which is the degree that
          costs the most to discover, because the other six turn up when somebody goes looking for a definition and
          this one only turns up if somebody goes looking for the data. No consumer can ask for them, so they appear in
          no consumer's portfolio view; this is where they are counted. Their mirror image is in the table too:{' '}
          <strong>{unsourcedAttributes().length}</strong> attributes are modelled and agreed with no source registered
          against them, which is why those rows read 0% rather than low — there is no feed there to be incomplete
          about.
        </p>
        {query !== '' && rows.length > 0 && (
          <p className="list__filtered">
            {rows.length} of {attributes.length} attributes shown.
          </p>
        )}
      </header>

      {rows.length === 0 ? (
        <div className="list__empty">
          <p className="list__empty-line">No attribute matches “{view.query}”.</p>
          <p className="list__empty-note">
            That is an answer rather than a dead end: nothing in the estate carries this name today. Knowing that now is
            the whole point — it is the same answer as today, minus the six weeks of waiting for someone to look.
          </p>
          {/*
            The request flow itself arrives in a later plan. Until then this
            clears the selection and leaves the visitor on the list, which is
            honest: it promises a route, it does not fake having walked it.
          */}
          <button className="button" type="button" onClick={() => onChange({ ...view, selected: null })}>
            Start a request for it
          </button>
        </div>
      ) : (
        <table className="table">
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
              const status = termStatusFor(attribute, conflicted)
              const selected = view.selected === attribute.id
              const consumers = useCasesForAttribute(attribute.id).length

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
