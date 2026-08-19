import type { ReactNode } from 'react'
import type { DomainId, Touchpoint } from '../model/types'
import type { ViewState } from '../routes'
import type { Source } from '../model/sources'
import type { DeliveringEntity } from '../model/types'
import { periodIndex, periodLabel, type Period } from '../model/periods'
import { attributes } from '../model/attributes'
import { blockById, tabsFor, defaultTab } from '../model/blocks'
import { contestedAttributeIds, registrationsForSource, sourcesAsAt } from '../model/sources'
import { agreements, agreementFor, agreementInForceAsAt, amendmentsAsAt, scopeAsAt } from '../model/agreements'
import { entities, deliversIn, historyDepth } from '../model/entities'
import { contestedSources, dependencyOnSource, driftingAgreementCount, estateDrift, sourcingGapCount } from '../derive/sourcing'
import { entitiesBelowStandard, estateLatenessPatterns, timelinessFor } from '../derive/timeliness'
import { STEADY_STATE_MONTHS } from '../derive/availability'
import { ObjectList } from '../ui/ObjectList'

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
 * Four, and the restraint is the point. This screen shows a dozen figures and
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
 * itself, how many attributes have no register at all, and that a delivery
 * arrived short of what was signed for without anybody noticing.
 */
export const touchpoints: Touchpoint[] = [
  {
    capabilityId: 'golden-source',
    blockId: 'sourcing',
    triggerId: 'explore',
    place: 'sourcing-view:contested',
    need: 'That two registers of record both claim the same attribute, each counting it from a different event — which nothing today reports until two reports disagree.',
  },
  {
    capabilityId: 'sourcing-agreement-consistency',
    blockId: 'sourcing',
    triggerId: 'change',
    place: 'sourcing-view:agreements',
    need: 'Which delivery agreements authorise a register at all, and whether one of them still names a register whose registration was withdrawn.',
  },
  {
    capabilityId: 'coverage-analysis',
    blockId: 'sourcing',
    triggerId: 'prove',
    place: 'sourcing-view:gaps',
    need: 'How many attributes are modelled and agreed with no register of record behind them at all.',
  },
  {
    capabilityId: 'delivery-monitoring-orchestration',
    blockId: 'sourcing',
    triggerId: 'run',
    place: 'sourcing-view:delivery',
    need: 'That a delivery arrived short of what the agreement asks for, or after the deadline it sets — noticed by the system rather than by whoever happens to open the file.',
  },
]

const DOMAIN_LABELS: Record<DomainId, string> = {
  credits: 'Credits',
  consumer: 'Consumer',
  markets: 'Markets',
  accounting: 'Accounting',
}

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

/**
 * STILL ONBOARDING, OR SIMPLY EARLY IN THE RECORD.
 *
 * Twelve months is `availability`'s own line and it is read from there rather
 * than restated, so the entities this screen calls onboarding are exactly the
 * ones the requirements drawer calls onboarding.
 *
 * The clause in front of it is the one the browser caught. Two entities were
 * already delivering when this record opened: it begins in January 2022, it
 * does not begin with them arriving. Judged on the twelve months alone this
 * screen said "0 in steady state, 2 still onboarding — migration figures
 * rather than steady-state ones" directly above deliveries of 96% and 93%,
 * which is the screen contradicting its own table. It is the same
 * edge-of-the-record mistake the delivery generator made when it ramped
 * entities that never onboarded, and it is corrected the same way: an entity
 * delivering from the first period is at steady state from the first period.
 */
function stillOnboarding(entity: DeliveringEntity, period: Period): boolean {
  if (periodIndex(entity.onboardedAt) <= 0) return false
  return historyDepth(entity, period) < STEADY_STATE_MONTHS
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
  const standing = sourcesAsAt(view.period)
  const rows = query ? standing.filter((source) => matchesSource(source, query)) : standing

  const registersOfRecord = standing.filter((source) => source.authoritative)
  const copies = standing.length - registersOfRecord.length
  const sourced = attributes.length - sourcingGapCount()
  const contested = contestedSources(view.period)
  const authorised = standing.filter((source) => agreementsAuthorising(source.id, view.period).length > 0)
  const withdrawn = estateDrift(view.period).filter((drift) => drift.kind === 'authorised-source-withdrawn')

  return (
    <ObjectList
      title={BLOCK.label}
      tabs={tabs}
      captions={[
        {
          id: 'caption-sources',
          body: (
            <>
              <strong>{registersOfRecord.length} registers of record</strong> stood as at {periodLabel(view.period)},
              across the four domains — the places these data were established, as opposed to the dozen each of them is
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
              {sourcingGapCount()} do not: modelled, agreed, and nobody ever went and got them — the same{' '}
              {sourcingGapCount()} the requirements block counts as unsourced.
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
          figure: `${sourcingGapCount()} attributes`,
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
      selected={view.selected}
      query={view.query}
      renderRow={(source) => {
        /*
          The attribute count is the column that carries meaning, and the
          consumer count deliberately is not a column at all. Counted through
          the attributes it lands between nine and ten for every register in
          the estate — truthful, and a column whose every row says the same
          thing spends width on nothing while telling a reader nothing.
        */
        const attributeCount = dependencyOnSource(source.id, view.period).attributeCount
        const contestedHere = contestedAttributesOf(source, view.period)
        const authorising = agreementsAuthorising(source.id, view.period).length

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
            <p className="list__empty-line">No register standing as at {periodLabel(view.period)} matches “{view.query}”.</p>
            <p className="list__empty-note">
              {/*
                This said data products belonged to a block with no screen
                behind it. They have one now, so the sentence points at it
                instead of apologising for it — a forward reference left
                standing after the thing it points at exists is the one kind of
                claim an empty state must never make.
              */}
              This tab searches the register’s name, its domain and what it is the record for. Attributes, lexicon terms
              and the consumers asking for them are in Requirements &amp; Definitions; the data products built out of
              these registers, the steps between and the monthly rebuild are in Integration &amp; Products; quality
              rules belong to the one block that still has no screen behind it.
            </p>
          </>
        ) : (
          <p className="list__empty-line">
            No register of record stood as at {periodLabel(view.period)}, which the estate underneath this screen cannot
            actually produce — if you are reading this, the period filter and the register list have come apart.
          </p>
        )
      }
    />
  )
}

function EntitiesTab({ view, onChange, tabs, query }: TabProps) {
  const live = entities.filter((entity) => deliversIn(entity, view.period))
  const rows = query ? live.filter((entity) => entity.name.toLowerCase().includes(query)) : live

  /* See `stillOnboarding`: twelve months, and not against the edge of the record. */
  const steady = live.filter((entity) => !stillOnboarding(entity, view.period))
  const onboarding = live.length - steady.length
  const below = entitiesBelowStandard(view.period)
  const late = live.filter((entity) => (timelinessFor(entity.id, view.period)?.daysLate ?? 0) > 0)
  const recurring = estateLatenessPatterns(view.period).filter((pattern) => pattern.kind !== 'isolated')

  return (
    <ObjectList
      title={BLOCK.label}
      tabs={tabs}
      captions={[
        {
          id: 'caption-entities',
          body: (
            <>
              <strong>
                {live.length} of the {entities.length} entities
              </strong>{' '}
              were delivering as at {periodLabel(view.period)}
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
          what: `Delivering less than they signed up to, as at ${periodLabel(view.period)}`,
          figure: `${below.length} of ${live.length}`,
          note: 'Counted by reading what arrived against the completeness the agreement asks for, as amended — not against a target anybody wrote down beside the delivery.',
        },
        {
          id: 'finding-late',
          what: `Arriving after the deadline the agreement sets, in ${periodLabel(view.period)}`,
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
          figure: `${driftingAgreementCount(view.period)} of ${live.length}`,
          note: 'Three artefacts describe one delivery — the agreement, the authorised source list and the feed definition — kept by hand by three people. The disagreement is derived by comparing them, never recorded, which is why it moves with the period.',
        },
      ]}
      tableLabel="Entities delivering into the estate"
      wide
      columns={[
        { key: 'entity', header: 'Entity' },
        { key: 'since', header: 'Delivering since' },
        { key: 'scope', className: 'table__num', header: 'In scope' },
        { key: 'completeness', className: 'table__num', header: 'Completeness' },
        { key: 'late', className: 'table__num', header: 'Days late' },
        { key: 'history', className: 'table__num', header: 'History' },
        { key: 'amendments', className: 'table__num', header: 'Amendments' },
      ]}
      rows={rows}
      rowKey={(entity) => entity.id}
      selected={view.selected}
      query={view.query}
      renderRow={(entity: DeliveringEntity) => {
        const agreement = agreementFor(entity.id)
        const timeliness = timelinessFor(entity.id, view.period)
        const depth = historyDepth(entity, view.period)

        return (
          <>
            <td>
              <button className="table__name" type="button" onClick={() => onChange({ ...view, selected: entity.id })}>
                {entity.name}
              </button>
              {stillOnboarding(entity, view.period) && <span className="table__sub">onboarding</span>}
            </td>
            <td>{periodLabel(entity.onboardedAt)}</td>
            <td className="table__num">{scopeAsAt(agreement, view.period).length}</td>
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
            <td className="table__num">{amendmentsAsAt(agreement, view.period).length}</td>
          </>
        )
      }}
      empty={(searching) =>
        searching ? (
          <>
            <p className="list__empty-line">
              No entity delivering as at {periodLabel(view.period)} carries the name “{view.query}”.
            </p>
            <p className="list__empty-note">
              Six entities deliver into this estate and this tab searches their names. An entity that had not onboarded
              as at this period is absent rather than empty — try a later month, or the registers tab for where a datum
              originates rather than who sends it.
            </p>
          </>
        ) : (
          <p className="list__empty-line">
            No entity had onboarded as at {periodLabel(view.period)}. The record opens with two of them already
            delivering, so this is not a month the estate can reach.
          </p>
        )
      }
    />
  )
}