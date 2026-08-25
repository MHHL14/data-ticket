import type { ReactNode } from 'react'
import type { Touchpoint } from '../model/types'
import { touchpoints } from './sourcingTouchpoints'
import { periodAsked, type ViewState } from '../routes'
import { AskedPeriod } from '../ui/AskedPeriod'
import type { Source } from '../model/sources'
import type { DeliveringEntity } from '../model/types'
import { CURRENT_PERIOD, periodLabel, periods, type Period } from '../model/periods'
import { attributes } from '../model/attributes'
import { blockById, tabsFor, defaultTab } from '../model/blocks'
import { contestedAttributeIds, registrationsForSource, sourcesAsAt } from '../model/sources'
import { agreements, agreementFor, agreementInForceAsAt, amendmentsAsAt, scopeAsAt } from '../model/agreements'
import { entities, deliversIn, historyDepth, stillOnboarding } from '../model/entities'
import { DOMAIN_LABELS, domains } from '../model/domains'
import { ObjectList } from '../ui/ObjectList'
import { useEstate } from '../ui/SessionContext'

/**
 * Where it comes from, asked twice, because it is two questions.
 *
 * *Where does this originate* is a register of record. *Who sends it to us* is
 * a legal entity with a signed agreement behind it. They share a block because
 * a reader asking one almost always asks the other in the same breath, and
 * they get two tabs rather than one list because a register and a delivering
 * entity have almost no columns in common: put them in one table and half of
 * every row is empty, which is a screen apologising for its own model.
 *
 * Two blocks would have been the other mistake — a wall between two halves of
 * one answer, and a nav entry for something nobody would call a part of the
 * estate.
 *
 * Everything on both tabs is counted at the period the visitor has chosen. A
 * register stood up in May 2024 is absent from a list drawn as at 2023 and the
 * one it replaced is absent from a list drawn today; an entity that had not
 * onboarded has no row at all, because a row of zeroes would be a delivery of
 * nothing rather than the absence of one, and the two read identically.
 */

/**
 * What these two tables cannot answer on their own.
 *
 * Three, and the restraint is the point. This screen shows a dozen figures and
 * most of them come straight out of registers the bank already keeps — how
 * many attributes a register is the record for, when an entity onboarded, how
 * many months it has delivered, how many amendments its agreement carries.
 * None of those is declared, because a bigger number bought with figures that
 * are already answerable is worth less than a smaller one nobody can argue
 * with, and the count of places is the only part of the investment case that
 * is not somebody's estimate.
 *
 * What is declared is what genuinely has no answer today: that two registers
 * claim one attribute, that the paperwork describing a delivery disagrees with
 * itself, and how many attributes have no register at all.
 *
 * A FOURTH WAS DECLARED UNTIL THE SELECTION WAS COUNTED PROPERLY.
 *
 * That a book delivered less than the scope it signed for, and that nobody
 * notices until somebody opens the file. It is still true of the bank and the
 * fraction is still counted below, from what arrived against the agreement in
 * force. What went was the capability behind it: the owners modelled watching
 * deliveries as an entry of its own, did not select it, and the cut handed its
 * places to the agent that keeps the delivery paperwork consistent — which
 * left the count of places saying that dropping a capability cost nothing.
 * `sourcingTouchpoints.ts` carries the reasoning where the declaration was,
 * and the finding says the same thing in the reader's own words.
 */
export { touchpoints } from './sourcingTouchpoints'

const BLOCK = blockById('sourcing')

function percent(fraction: number): string {
  return `${Math.round(fraction * 100)}%`
}

function months(count: number): string {
  return `${count} ${count === 1 ? 'month' : 'months'}`
}

/**
 * The registers a source is contested with, as at the period — and only where
 * this register is a party to the contest.
 *
 * The consolidated copy holds two of the contested attributes and is *not*
 * marked, which is the distinction the whole block rests on: it is not a
 * register of record, so it claims nothing, so there is nothing for it to
 * disagree with. Marking it would turn "two registers cannot both be the
 * record" into "three systems hold this", which is true of nearly everything
 * here and worth nothing.
 */
function contestedAttributesOf(source: Source, period: Period): string[] {
  if (!source.authoritative) return []
  const contested = new Set(contestedAttributeIds(period))
  return registrationsForSource(source.id, period)
    .map((registration) => registration.attributeId)
    .filter((attributeId) => contested.has(attributeId))
}

/** The delivery agreements in force that name this register in their authorised source list. */
function agreementsAuthorising(sourceId: string, period: Period): string[] {
  return agreements
    .filter((agreement) => agreementInForceAsAt(agreement, period) && agreement.authorisedSourceIds.includes(sourceId))
    .map((agreement) => agreement.id)
}

function matchesSource(source: Source, query: string): boolean {
  return (
    source.name.toLowerCase().includes(query) ||
    DOMAIN_LABELS[source.domain].toLowerCase().includes(query) ||
    source.recordFor.toLowerCase().includes(query)
  )
}

export function SourcingView({ view, onChange }: { view: ViewState; onChange: (next: ViewState) => void }) {
  const tab = view.tab ?? defaultTab('sourcing')
  const query = view.query.trim().toLowerCase()

  /*
    Changing tab drops the selection, for the reason the nav drops it when the
    destination changes: a register selected on one tab means nothing on the
    other, and carrying it across would leave the URL naming a source beside a
    table of entities.
  */
  const tabs = (
    <nav className="tabs" aria-label={`${BLOCK.label} — two questions`}>
      {tabsFor('sourcing').map((candidate) => (
        <button
          className="tabs__tab"
          type="button"
          key={candidate.id}
          aria-current={candidate.id === tab ? 'page' : undefined}
          onClick={() => onChange({ ...view, tab: candidate.id, selected: null })}
        >
          {candidate.label}
        </button>
      ))}
    </nav>
  )

  return tab === 'entities' ? (
    <EntitiesTab view={view} onChange={onChange} tabs={tabs} query={query} />
  ) : (
    <SourcesTab view={view} onChange={onChange} tabs={tabs} query={query} />
  )
}

interface TabProps {
  view: ViewState
  onChange: (next: ViewState) => void
  tabs: ReactNode
  query: string
}

function SourcesTab({ view, onChange, tabs, query }: TabProps) {
  /*
    The registers as they stand. A register of record is not an event in a
    month — it is where a datum is established — so this screen asks no
    period and names the close its figures are counted at instead.
  */
  const period = CURRENT_PERIOD
  const estate = useEstate()
  const standing = sourcesAsAt(period)
  const rows = query ? standing.filter((source) => matchesSource(source, query)) : standing

  const registersOfRecord = standing.filter((source) => source.authoritative)
  const copies = standing.length - registersOfRecord.length
  const sourced = attributes.length - estate.sourcingGapCount()
  const contested = estate.contestedSources(period)
  const authorised = standing.filter((source) => agreementsAuthorising(source.id, period).length > 0)
  const withdrawn = estate.estateDrift(period).filter((drift) => drift.kind === 'authorised-source-withdrawn')

  return (
    <ObjectList
      title={BLOCK.label}
      tabs={tabs}
      captions={[
        {
          id: 'caption-sources',
          body: (
            <>
              <strong>{registersOfRecord.length} registers of record</strong> stood as at {periodLabel(period)},
              across the {domains.length} domains — the places these data were established, as opposed to the dozen each of them is
              also stored in.
              {copies > 0 && (
                <>
                  {' '}
                  {copies === 1 ? 'One more store is listed' : `${copies} more stores are listed`} that {copies === 1 ? 'is' : 'are'}{' '}
                  the record of nothing, because reading a copy is what people actually do.
                </>
              )}
            </>
          ),
        },
        {
          /*
            ONE FUNCTION, TWO READERS. The requirements block prints this same
            population beside its orphans; this counts it with the same call
            rather than a second one that agrees today. The first figure two
            blocks count differently is the day this environment stops being
            worth showing.
          */
          id: 'caption-sourced',
          body: (
            <>
              <strong>{sourced} of the {attributes.length} attributes</strong> have a register behind them.{' '}
              {estate.sourcingGapCount()} do not: modelled, agreed, and nobody ever went and got them — the same{' '}
              {estate.sourcingGapCount()} the requirements block counts as unsourced.
            </>
          ),
        },
      ]}
      note={
        query !== '' && rows.length > 0 ? (
          <>
            {rows.length} of {standing.length} registers shown — matched on the register’s name, its domain and what it
            is the record for.
          </>
        ) : undefined
      }
      findings={[
        {
          id: 'finding-contested',
          what: 'Claimed by two registers of record at once',
          figure: `${contested.length} ${contested.length === 1 ? 'attribute' : 'attributes'}`,
          note: 'Neither register is wrong: one counts from the missed instalment, the other from acceptance into recovery. Nobody has ever decided which one answers, and nothing reports the disagreement until two reports fail to tie out.',
        },
        {
          id: 'finding-gaps',
          what: 'Carrying no register of record at all',
          figure: `${estate.sourcingGapCount()} attributes`,
          note: 'Modelled and agreed, with nothing arriving from anybody — which is why they read 0% coverage rather than low: there is no feed there to be incomplete about.',
        },
        {
          id: 'finding-copies',
          what: 'Listed here and the record of nothing',
          figure: `${copies} of ${standing.length}`,
          note: 'A consolidated store half the estate is read from. Reading it is often the fastest thing to do, which is how a copy comes to be treated as a source and how two reports disagree without either being wrong about where they got the number.',
        },
        {
          id: 'finding-authorised',
          what: 'Named in at least one authorised source list',
          figure: `${authorised.length} of ${standing.length}`,
          note: 'The rest are the record for attributes that arrive every month regardless, with nothing in the paperwork saying who is authorised to send them.',
        },
        {
          id: 'finding-withdrawn',
          what: 'Authorised source lists still naming a withdrawn register',
          figure: `${withdrawn.length}`,
          note: withdrawn.length
            ? withdrawn.map((drift) => drift.what).join(' ')
            : 'Every authorised source list names registers that still hold what is in scope. Counted by comparing each list against the registrations, which is the reading nobody does today.',
        },
      ]}
      tableLabel="Registers of record"
      wide
      columns={[
        { key: 'source', header: 'Register' },
        { key: 'domain', header: 'Domain' },
        { key: 'record-for', header: 'The record for' },
        { key: 'attributes', className: 'table__num', header: 'Attributes' },
        { key: 'contested', header: 'Contested' },
        { key: 'agreements', className: 'table__num', header: 'Agreements' },
      ]}
      rows={rows}
      rowKey={(source) => source.id}
      period={period}
      selected={view.selected}
      onSelect={(source) => onChange({ ...view, selected: source.id })}
      query={view.query}
      renderRow={(source) => {
        /*
          The attribute count is the column that carries meaning, and the
          consumer count deliberately is not a column at all. Counted through
          the attributes it lands between nine and ten for every register in
          the estate — truthful, and a column whose every row says the same
          thing spends width on nothing while telling a reader nothing.
        */
        const attributeCount = estate.dependencyOnSource(source.id, period).attributeCount
        const contestedHere = contestedAttributesOf(source, period)
        const authorising = agreementsAuthorising(source.id, period).length

        return (
          <>
            <td>
              <button className="table__name" type="button" onClick={() => onChange({ ...view, selected: source.id })}>
                {source.name}
              </button>
              {!source.authoritative && <span className="table__sub">the record of nothing</span>}
            </td>
            <td>{DOMAIN_LABELS[source.domain]}</td>
            <td className="table__prose">{source.recordFor}</td>
            <td className="table__num">{attributeCount}</td>
            <td>
              {contestedHere.length > 0 ? (
                <span className="tag tag--warn" data-testid="contested">
                  {contestedHere.length === 1 ? '1 attribute' : `${contestedHere.length} attributes`}
                </span>
              ) : (
                <span className="table__none">—</span>
              )}
            </td>
            <td className="table__num">{authorising === 0 ? <span className="table__none">None</span> : authorising}</td>
          </>
        )
      }}
      empty={(searching) =>
        searching ? (
          <>
            <p className="list__empty-line">No register standing as at {periodLabel(period)} matches “{view.query}”.</p>
            <p className="list__empty-note">
              {/*
                Twice now. This said data products belonged to a block with no
                screen behind it, and then said the same of quality rules. Both
                have screens now, so the sentence points at them instead of
                apologising for them — a forward reference left standing after
                the thing it points at exists is the one kind of claim an empty
                state must never make, and it is the second time this exact
                sentence has had to be corrected for it.
              */}
              This tab searches the register’s name, its domain and what it is the record for. Attributes, lexicon terms
              and the consumers asking for them are in Requirements &amp; Definitions; the data products built out of
              these registers, the steps between and the monthly rebuild are in Integration &amp; Products; the checks
              over what arrives, the controls above them and the chain from here to a report are in Quality, Controls
              &amp; Lineage.
            </p>
          </>
        ) : (
          <p className="list__empty-line">
            No register of record stood as at {periodLabel(period)}, which the estate underneath this screen cannot
            actually produce — if you are reading this, the period filter and the register list have come apart.
          </p>
        )
      }
    />
  )
}

function EntitiesTab({ view, onChange, tabs, query }: TabProps) {
  /*
    THE ONE TAB IN THIS BLOCK WHOSE EVERY COLUMN IS AN EVENT IN A MONTH.

    What arrived, how completely, how late, against which scope: none of it
    means anything without a month, so the month is asked for here, inside
    this screen's own question, and travels no further than this tab.
  */
  const period = periodAsked(view)
  const estate = useEstate()
  const live = entities.filter((entity) => deliversIn(entity, period))
  const rows = query ? live.filter((entity) => entity.name.toLowerCase().includes(query)) : live

  /*
    `stillOnboarding` is the model's, not this screen's: twelve months, and not
    against the edge of the record. Every attribute drawer prints the same word
    from the same function, which is why the two screens cannot disagree about
    who is onboarding — they did, for the whole of 2022, when each worked it out
    for itself.
  */
  const steady = live.filter((entity) => !stillOnboarding(entity, period))
  const onboarding = live.length - steady.length
  const below = estate.entitiesBelowStandard(period)
  const late = live.filter((entity) => (estate.timelinessFor(entity.id, period)?.daysLate ?? 0) > 0)
  const recurring = estate.estateLatenessPatterns(period).filter((pattern) => pattern.kind !== 'isolated')

  return (
    <ObjectList
      title={BLOCK.label}
      tabs={tabs}
      ask={<AskedPeriod view={view} onChange={onChange} label="Delivering in" />}
      captions={[
        {
          id: 'caption-entities',
          body: (
            <>
              <strong>
                {live.length} of the {entities.length} entities
              </strong>{' '}
              were delivering as at {periodLabel(period)}
              {live.length < entities.length
                ? `; the other ${entities.length - live.length} had not onboarded yet, so they have no row rather than a row of zeroes.`
                : ', each through the standard source feed and against a signed agreement.'}
            </>
          ),
        },
        {
          id: 'caption-steady',
          body: (
            <>
              <strong>
                {steady.length} {steady.length === 1 ? 'is' : 'are'} in steady state
              </strong>
              , past a full year of delivery or already delivering when this record opened, and{' '}
              <strong>{onboarding} still onboarding</strong>
              {onboarding > 0
                ? ' — whose figures below are migration figures rather than steady-state ones, and are not what any judgement about the estate should rest on.'
                : '. Every figure below is a steady-state figure.'}
            </>
          ),
        },
      ]}
      note={
        query !== '' && rows.length > 0 ? (
          <>
            {rows.length} of {live.length} entities shown — matched on the entity’s name.
          </>
        ) : undefined
      }
      findings={[
        {
          id: 'finding-below-standard',
          what: `Delivering less than they signed up to, as at ${periodLabel(period)}`,
          figure: `${below.length} of ${live.length}`,
          /*
            THE ONE FINDING ON THIS SCREEN WITH NOBODY BEHIND IT, AND IT SAYS
            SO RATHER THAN LEAVING THE READER TO ASSUME OTHERWISE.

            This fraction used to be a declared place, against the agent that
            holds the delivery paperwork consistent with itself — which had
            inherited it from the capability the owners modelled for watching
            deliveries and then did not select. Reading an arrival against a
            signed scope is a defensible thing to call agreement work, and it
            is still not what the owners bought. So the declaration went, and
            without a sentence here the fraction would have gone back to
            looking like a figure somebody is already funded to act on.
          */
          note: (
            <>
              Counted by reading what arrived against the completeness the agreement asks for, as amended — not
              against a target anybody wrote down beside the delivery.{' '}
              <span data-testid="delivery-unanswered">
                Counted here, and watched nowhere: a book arriving short of the scope it signed for is found by
                whoever opens this screen in the week it matters. Nothing on the selected list changes that — the
                capability the owners modelled to read every arrival against its agreement was not among the
                thirteen, and the agent that keeps the paperwork consistent has never been asked what turned up.
              </span>
            </>
          ),
        },
        {
          id: 'finding-late',
          what: `Arriving after the deadline the agreement sets, in ${periodLabel(period)}`,
          figure: `${late.length} of ${live.length}`,
          note: 'One month answers whether this one was late. It cannot answer the question a reporting calendar is run on, which is whether it is the same close slipping every year.',
        },
        {
          id: 'finding-patterns',
          what: 'Lateness that recurs rather than happens',
          figure: `${recurring.length} ${recurring.length === 1 ? 'pattern' : 'patterns'}`,
          note: recurring.length
            ? `${recurring.map((pattern) => pattern.what).join(' ')} Found by reading the deliveries, not written down beside them — open the entity to see every month it happened in.`
            : 'Nothing recurs across the history so far. Three occurrences is the floor for calling something a pattern, because a detector allowed to round two up is worse than none.',
        },
        {
          id: 'finding-drift',
          what: 'Agreements disagreeing with another document describing the same delivery',
          figure: `${estate.driftingAgreementCount(period)} of ${live.length}`,
          note: 'Three artefacts describe one delivery — the agreement, the authorised source list and the feed definition — kept by hand by three people. The disagreement is derived by comparing them, never recorded, which is why it moves with the period.',
        },
      ]}
      tableLabel="Entities delivering into the estate"
      wide
      columns={[
        { key: 'entity', header: 'Entity' },
        { key: 'since', header: 'Delivering since' },
        /* Named rather than 'In scope': sixteen of something is not a figure. */
        { key: 'scope', className: 'table__num', header: 'Attributes in scope' },
        { key: 'completeness', className: 'table__num', header: 'Completeness' },
        { key: 'late', className: 'table__num', header: 'Days late' },
        { key: 'history', className: 'table__num', header: 'History' },
        { key: 'amendments', className: 'table__num', header: 'Amendments' },
      ]}
      rows={rows}
      rowKey={(entity) => entity.id}
      period={period}
      selected={view.selected}
      onSelect={(entity) => onChange({ ...view, selected: entity.id })}
      query={view.query}
      renderRow={(entity: DeliveringEntity) => {
        const agreement = agreementFor(entity.id)
        const timeliness = estate.timelinessFor(entity.id, period)
        const depth = historyDepth(entity, period)

        return (
          <>
            <td>
              <button className="table__name" type="button" onClick={() => onChange({ ...view, selected: entity.id })}>
                {entity.name}
              </button>
              {stillOnboarding(entity, period) && <span className="table__sub">onboarding</span>}
            </td>
            <td>{periodLabel(entity.onboardedAt)}</td>
            <td className="table__num">{scopeAsAt(agreement, period).length}</td>
            <td className="table__num">
              {timeliness === null ? (
                <span className="table__none">—</span>
              ) : (
                <>
                  {percent(timeliness.completeness)}
                  <span className="table__sub">
                    {timeliness.meetsStandard ? 'agreed' : 'below the agreed'} {percent(timeliness.agreedCompleteness)}
                  </span>
                </>
              )}
            </td>
            <td className="table__num">
              {timeliness === null || timeliness.onTime ? (
                <span className="table__none">on time</span>
              ) : (
                timeliness.daysLate
              )}
            </td>
            <td className="table__num">{months(depth)}</td>
            <td className="table__num">{amendmentsAsAt(agreement, period).length}</td>
          </>
        )
      }}
      empty={(searching) =>
        searching ? (
          <>
            <p className="list__empty-line">
              No entity delivering as at {periodLabel(period)} carries the name “{view.query}”.
            </p>
            <p className="list__empty-note">
              {/*
                Counted, like every other figure on this screen. It was written
                out as a word, which is the one sentence here a reader could not
                check and the one that would still say six after a seventh
                entity arrived.
              */}
              {entities.length} entities deliver into this estate and this tab searches their names. An entity that had
              not onboarded as at {periodLabel(period)} is absent rather than empty — try a later month, or the registers tab for
              where a datum originates rather than who sends it.
            </p>
          </>
        ) : (
          <p className="list__empty-line">
            No entity had onboarded as at {periodLabel(period)}. The record opens with{' '}
            {entities.filter((entity) => deliversIn(entity, periods[0]!)).length} of them already delivering, so this is
            not a month the estate can reach.
          </p>
        )
      }
    />
  )
}