import type { ReactNode } from 'react'
import { periodAsked, type ViewState } from '../routes'
import { AskedPeriod } from '../ui/AskedPeriod'
import type { DataProduct } from '../model/dataProducts'
import type { Rebuild } from '../model/rebuilds'
import { CURRENT_PERIOD, periodLabel, type Period } from '../model/periods'
import { attributes } from '../model/attributes'
import { unsourcedAttributes } from '../model/sources'
import { blockById, blocks, tabsFor, defaultTab } from '../model/blocks'
import {
  attributesIn,
  crossesDomains,
  dataProductById,
  dataProductsAsAt,
  domainsDrawnFrom,
} from '../model/dataProducts'
import {
  transformations,
  transformationsOutsidePlatform,
  undocumentedTransformations,
} from '../model/transformations'
import { BOOKS_CLOSE_DAY, lastRebuild, rebuildsIn } from '../model/rebuilds'
import { entities, entityById, joinedDuringTheRecord } from '../model/entities'
import { useCaseById } from '../model/useCases'
import { capabilities, capabilityById, unownedCapabilities } from '../model/capabilities'
import { blocksFor } from '../model/touchpoints'
import { initiativeById, initiatives } from '../model/initiatives'
import { DOMAIN_LABELS } from '../model/domains'
import { ObjectList } from '../ui/ObjectList'
import { useEstate } from '../ui/SessionContext'
import type { Estate } from '../derive/withSession'

/**
 * How it gets built and delivered — asked twice, because a product and a month
 * are different objects.
 *
 * *What does this platform publish* is a governed set of attributes with an
 * owner and a schedule. *How did this month go* is fourteen runs, their
 * durations, what each of them waited for, and which of them missed the close.
 * Two tabs rather than one list, for the reason the sourcing block has two: put
 * a product and a run in one table and half the columns are empty in every row.
 *
 * THIS IS THE BLOCK NO INITIATIVE COVERS, AND THE SCREEN SAYS SO ONCE.
 *
 * The other three blocks each have an owner and a programme behind them. This
 * one has neither, while being where the build actually happens and where a
 * delivery's lead time is created. The environment does not argue that this is
 * wrong: it counts it — from the initiative model, not from a sentence
 * somebody typed — and leaves the question standing, because whether it is a
 * deliberate choice or a blind spot is exactly the thing the room is there to
 * decide. It is stated on the tab a visitor lands on and nowhere else. Repeated
 * on every screen it would read as a warning, and a warning has answered the
 * question on the room's behalf.
 */

/**
 * One, and the restraint is the argument.
 *
 * This screen prints a great many figures and nearly all of them come out of
 * registers the bank already keeps: what a product holds, when it last
 * rebuilt, how long the run took, which entity delivered last. None of those
 * is declared, because the count of places is the only part of the investment
 * case nobody in the room can argue away, and it stays that way by not being
 * padded with things somebody could already go and look up.
 *
 * What is declared is the one genuinely unanswerable one. How many of the
 * steps between a register and a published figure nobody has written down —
 * a number that today requires reading the code of every job in the estate.
 *
 * IT DECLARED TWO UNTIL THE SELECTION WAS COUNTED PROPERLY.
 *
 * The second was where a close actually went: nothing measures the split
 * between waiting for a delivery and computing, so the whole of a lead time
 * gets attributed to whichever half the room was already talking about. That
 * is still true of the bank and it is still on the screen, computed here from
 * the deliveries and the durations — but the capability that stood behind it
 * was delivery monitoring, which the owners did not select, and the cut handed
 * the place to a document-drafting agent that has nothing to do with
 * instrumenting a run. A question whose capability was dropped is a question
 * with nothing behind it, and the honest thing is to stop counting it rather
 * than to find it a new home. `integrationTouchpoints.ts` carries the
 * reasoning where the declaration used to be.
 *
 * They are written one file down, and that file says why: this is the first
 * screen that both declares what it cannot answer and counts the total, and
 * one module cannot do both without an import cycle whose behaviour depends on
 * which page loaded first.
 */
export { integrationTouchpoints as touchpoints } from './integrationTouchpoints'

const BLOCK = blockById('integration')

const KIND_LABELS: Record<DataProduct['kind'], string> = {
  product: 'Data product',
  'consumer-data-set': 'Consumer data set',
}

const STATUS_LABELS: Record<Rebuild['status'], string> = {
  succeeded: 'published',
  failed: 'failed',
  'not-run': 'did not run',
}

const STATUS_TAGS: Record<Rebuild['status'], string> = {
  succeeded: 'tag tag--good',
  failed: 'tag tag--bad',
  'not-run': 'tag tag--warn',
}

/**
 * The status, in a word, plus the word. The tint carries nothing on its own:
 * somebody reading this projected, printed, or with any of the common colour
 * deficiencies has to be able to see which run missed the month, and a
 * coloured pill with no text in it says nothing to any of them.
 */
function StatusTag({ status }: { status: Rebuild['status'] }) {
  return (
    <span className={STATUS_TAGS[status]} data-testid={`status-${status}`}>
      {STATUS_LABELS[status]}
    </span>
  )
}

function days(count: number): string {
  return `${count} ${count === 1 ? 'day' : 'days'}`
}

/** How many capabilities would land in this block, counted from what the screens declare. */
function capabilitiesNeededHere(): string[] {
  return capabilities.filter((capability) => blocksFor(capability.id).includes('integration')).map((capability) => capability.id)
}

function matchesProduct(product: DataProduct, query: string): boolean {
  return (
    product.name.toLowerCase().includes(query) ||
    product.holds.toLowerCase().includes(query) ||
    KIND_LABELS[product.kind].toLowerCase().includes(query) ||
    DOMAIN_LABELS[product.domain].toLowerCase().includes(query)
  )
}

export function IntegrationView({ view, onChange }: { view: ViewState; onChange: (next: ViewState) => void }) {
  const tab = view.tab ?? defaultTab('integration')
  const query = view.query.trim().toLowerCase()

  /* Changing tab drops the selection, as it does in Sourcing: a product picked
     on one tab is a rebuild row on the other, and carrying the id across would
     leave the URL naming a product beside a table of runs it is not in. */
  const tabs = (
    <nav className="tabs" aria-label={`${BLOCK.label} — two questions`}>
      {tabsFor('integration').map((candidate) => (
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

  return tab === 'period' ? (
    <PeriodTab view={view} onChange={onChange} tabs={tabs} query={query} />
  ) : (
    <ProductsTab view={view} onChange={onChange} tabs={tabs} query={query} />
  )
}

interface TabProps {
  view: ViewState
  onChange: (next: ViewState) => void
  tabs: ReactNode
  query: string
}

function ProductsTab({ view, onChange, tabs, query }: TabProps) {
  /*
    The products as they stand. A data product is a thing that exists, not
    something that happens in a month, so this tab asks no period — and the
    caption names the close it was counted at.
  */
  const period = CURRENT_PERIOD
  const estate = useEstate()
  const standing = dataProductsAsAt(period)
  const rows = query ? standing.filter((product) => matchesProduct(product, query)) : standing

  /*
    Counted once each and reused, rather than one half counted and the other
    subtracted. Two expressions for one quantity is the whole thing this
    environment is arguing about, and it does not stop being two because they
    are three lines apart.
  */
  const standingProducts = standing.filter((product) => product.kind === 'product')
  const standingSets = standing.filter((product) => product.kind === 'consumer-data-set')
  const productCount = standingProducts.length
  const setCount = standingSets.length
  const undocumented = undocumentedTransformations()
  const outside = transformationsOutsidePlatform()
  const both = undocumented.filter((step) => step.where === 'outside-platform')
  const broken = estate.chainsNotDocumented(period)
  const orphanedProducts = estate.productsFeedingNoDataSet(period)
  const crossing = standingSets.filter((set) => crossesDomains(set.id, period))
  const served = estate.consumersWithADataSet(period)
  const outsideAnyProduct = estate.attributesInNoProduct()

  /* Counted from the initiative model and the declarations, never typed. */
  const uncovered = estate.blocksNoInitiativeCovers()
  const needed = capabilitiesNeededHere()
  /*
    "Owned by nobody" is one predicate with one home, and this wrote it out
    again for its own subset. unownedCapabilities takes the list to look in for
    exactly this.
  */
  const unowned = unownedCapabilities(needed.map((id) => capabilityById(id)))
  const coveredBlocks = blocks.length - uncovered.length
  /*
    Who answers the questions asked here, counted from the same declarations
    rather than named in a sentence. Every capability landing in this block is
    somebody else's; listing the people is what turns "no owner" from an
    absence into the finding that the block is worked by its neighbours.
  */
  const neighbours = [
    ...new Set(needed.flatMap((id) => capabilityById(id).initiativeIds.map((entry) => initiativeById(entry).owner))),
  ]

  return (
    <ObjectList
      title={BLOCK.label}
      tabs={tabs}
      captions={[
        {
          id: 'caption-steps',
          body: (
            <>
              <strong>
                {productCount} data products and {setCount} consumer data sets
              </strong>{' '}
              stood as at {periodLabel(period)}. Between the registers and what they publish are{' '}
              <strong>{transformations.length} transformation steps</strong>, of which{' '}
              <strong>{undocumented.length} have never been written down</strong> and <strong>{outside.length}</strong>{' '}
              run outside the platform by hand — {both.length} of them both.
            </>
          ),
        },
        {
          /*
            The block's own finding, and the only place in the environment it
            is stated. Counted from the initiatives and from what the screens
            have declared they cannot answer, so it moves when either does —
            and left as a question, because answering it is the room's job.
          */
          id: 'caption-no-owner',
          body: (
            <>
              <strong>No initiative covers this block.</strong> The other {coveredBlocks} each name an owner among the{' '}
              {initiatives.length} initiatives; this one names none, while being where the build happens and where a
              delivery’s lead time is made. <strong>{needed.length} capabilities</strong> would land here on what the
              screens have declared so far.{' '}
              {/*
                The sharper half of the finding, and it has moved twice — once
                when the catalogue was cut to twenty use cases and five
                preconditions, and again when the owners selected thirteen and
                six. This block used to be the home of two capabilities nobody
                owned, which is how it came to be uncovered. Neither survived
                either cut as an unowned entry, and what is left is a stronger
                statement rather than a weaker one: every question asked here
                is answered by an agent belonging to somebody whose own block
                is elsewhere. The block has no work of its own — it is served
                by its neighbours. Counted, both halves, so neither can quietly
                stop being true.
              */}
              {unowned.length > 0 ? (
                <>
                  {unowned.length} of those belong to no initiative either.{' '}
                </>
              ) : (
                <>
                  Not one of them belongs here: every one is owned by somebody whose own home block is elsewhere —{' '}
                  {neighbours.join(' · ')}. The block is served by its neighbours.{' '}
                </>
              )}
              Whether that is a decision or a blind spot is a question for the room; this environment counts it and does
              not answer it.
            </>
          ),
        },
      ]}
      note={
        query !== '' && rows.length > 0 ? (
          <>
            {rows.length} of {standing.length} shown — matched on the name, what it holds, its kind and the domain that
            owns it.
          </>
        ) : undefined
      }
      findings={[
        {
          id: 'finding-no-product',
          what: 'Attributes no data product publishes',
          /*
            The estate total comes from `attributes`, which is where it comes
            from on the requirements and sourcing screens too. It was being
            recomposed here out of what is in a product plus what is not —
            true today, and only while no attribute sits in two products, at
            which point this screen would print 205 beside two screens
            printing 204.
          */
          figure: `${outsideAnyProduct.length} of ${attributes.length}`,
          /*
            AND THE SECOND CLAUSE POINTS AT ANOTHER SCREEN'S FIGURE, SO IT HAS
            TO BE THAT SCREEN'S FIGURE.

            It read *the other 6 are the attributes the sourcing block counts
            as having no register at all*. Sourcing counts nine, and says so on
            its own screen, on the requirements screen and on the front door.
            These six are nine minus the three that no register feeds and a
            product publishes anyway — a subset, and the sentence claimed an
            identity. Naming a count another screen holds and then not being it
            is worse than not pointing at all, because a reader who follows the
            pointer finds the environment disagreeing with itself.

            So the denominator is asked of sourcing's own list rather than
            written down, and the six are *among* the nine rather than the nine.
          */
          note: `${outsideAnyProduct.filter((attribute) => attribute.orphan).length} arrive every month with no lexicon term against them, so nobody ever built anything from them; the other ${outsideAnyProduct.filter((attribute) => !attribute.orphan).length} are among the ${unsourcedAttributes().length} the sourcing block counts as having no register at all, seen from this end — there is nothing to build them from.`,
        },
        {
          id: 'finding-broken-chains',
          what: `Chains nobody can read end to end, as at ${periodLabel(period)}`,
          figure: `${broken.length} of ${standing.length}`,
          note: 'Every one of these runs, every month, and has done for years. What it means is that somewhere between the register and the published figure there is a stretch that exists only as code — which is the answer an examiner gets today, and what a definition change has to be reasoned through blind.',
        },
        {
          id: 'finding-crossing',
          what: 'Consumer data sets drawn across more than one domain',
          figure: `${crossing.length} of ${setCount}`,
          note: crossing.length
            ? `${crossing.map((set) => `${set.name} draws from ${domainsDrawnFrom(set.id, period).map((domain) => DOMAIN_LABELS[domain]).join(' and ')}`).join('; ')}. Each product has an owner; the thing that leaves the building does not, and nothing in the estate records who it should be.`
            : 'Every set is drawn from products one domain owns, so the result has an owner in every case.',
        },
        {
          id: 'finding-served',
          what: 'Consumers with a data set built for them',
          figure: `${served.length} of ${estate.consumers(period).length}`,
          note: `The other ${estate.consumers(period).length - served.length} take extracts from the products directly, each shaped by whoever needed it. That is where a figure acquires its seventh definition, and it is invisible from any one of them.`,
        },
        {
          id: 'finding-orphan-products',
          what: 'Products no consumer data set draws from',
          figure: `${orphanedProducts.length} of ${productCount}`,
          note: orphanedProducts.length
            ? `${orphanedProducts.map((product) => product.name).join(', ')} — rebuilt every month with nothing downstream depending on it, which is exactly why the month it was not rebuilt went unnoticed until the next one.`
            : 'Every product feeds at least one consumer data set.',
        },
      ]}
      tableLabel="Data products and the sets drawn from them"
      wide
      columns={[
        { key: 'product', header: 'Product' },
        { key: 'kind', header: 'Kind' },
        { key: 'domain', header: 'Owned by' },
        { key: 'attributes', className: 'table__num', header: 'Attributes' },
        { key: 'consumers', className: 'table__num', header: 'Consumers' },
        { key: 'rebuilt', header: 'Last rebuilt' },
        { key: 'status', header: 'Status' },
      ]}
      rows={rows}
      rowKey={(product) => product.id}
      period={period}
      selected={view.selected}
      onSelect={(product) => onChange({ ...view, selected: product.id })}
      query={view.query}
      renderRow={(product: DataProduct) => {
        const held = attributesIn(product.id, period).length
        const consumers = estate.consumersServed(product.id, period)
        const rebuild = lastRebuild(product.id, period)
        const crossesHere = crossesDomains(product.id, period)

        return (
          <>
            <td>
              <button className="table__name" type="button" onClick={() => onChange({ ...view, selected: product.id })}>
                {product.name}
              </button>
            </td>
            <td>{KIND_LABELS[product.kind]}</td>
            <td>
              {DOMAIN_LABELS[product.domain]}
              {crossesHere && (
                <span className="table__sub">drawn across {domainsDrawnFrom(product.id, period).length} domains</span>
              )}
            </td>
            <td className="table__num">{held}</td>
            <td className="table__num">
              {consumers.length === 0 ? <span className="table__none">None</span> : consumers.length}
            </td>
            <td>{rebuild === null ? <span className="table__none">—</span> : periodLabel(rebuild.period)}</td>
            <td>{rebuild === null ? <span className="table__none">—</span> : <StatusTag status={rebuild.status} />}</td>
          </>
        )
      }}
      empty={(searching) =>
        searching ? (
          <>
            <p className="list__empty-line">
              Nothing standing as at {periodLabel(period)} matches “{view.query}”.
            </p>
            <p className="list__empty-note">
              This tab searches the product’s name, what it holds, its kind and the domain that owns it. The
              transformation steps are reached by opening a product; attributes and their definitions are in
              Requirements &amp; Definitions, and registers and delivering entities in Sourcing.
            </p>
          </>
        ) : (
          <p className="list__empty-line">
            No data product existed as at {periodLabel(period)}, which the model underneath this screen cannot
            actually produce — if you are reading this, the period filter and the product list have come apart.
          </p>
        )
      }
    />
  )
}

function PeriodTab({ view, onChange, tabs, query }: TabProps) {
  /*
    A month's rebuilds, which is a question with a month in it. The control
    is this screen's own and is labelled with this screen's own question.
  */
  const period = periodAsked(view)
  const estate = useEstate()
  const all = rebuildsIn(period)
  const rows = query
    ? all.filter((rebuild) => matchesProduct(dataProductById(rebuild.productId), query))
    : all

  const lead = estate.leadTimeFor(period)
  const published = all.filter((rebuild) => rebuild.status === 'succeeded')
  const failed = all.filter((rebuild) => rebuild.status === 'failed')
  const missed = all.filter((rebuild) => rebuild.status === 'not-run')
  const minutes = all.reduce((total, rebuild) => total + rebuild.durationMinutes, 0)
  const offPlatform = transformationsOutsidePlatform().length

  return (
    <ObjectList
      title={BLOCK.label}
      tabs={tabs}
      ask={<AskedPeriod view={view} onChange={onChange} label="Rebuilds in" />}
      captions={[
        {
          /*
            The two halves stay apart here as they do in the model. Added
            together they are the figure everybody quotes and nobody can act
            on: one half is a conversation with a supplier and a contract
            change, the other is the build itself, and they are not paid for by
            the same people.

            AND THE LAST SENTENCE IS THERE BECAUSE THE DECLARATION IS NOT.

            This split used to be one of the two questions this screen declared
            it could not answer, against the capability that watched deliveries
            month after month. The owners did not select it, and the cut moved
            the declaration onto an agent that drafts documents rather than
            instrumenting runs — which made the count of places say the
            selection cost nothing. The declaration is gone; the split is still
            derived here and still measured nowhere else, so the screen says so
            in words instead of counting a place it has no agent for.
          */
          id: 'caption-lead-time',
          body:
            lead === null ? (
              <>Nothing had been delivered as at {periodLabel(period)}, so there is no close to account for.</>
            ) : (
              <>
                The {periodLabel(period)} close took <strong>{days(lead.totalDays)}</strong> from the first delivery
                landing to the last product publishing: <strong>{days(lead.waitingDays)} waiting</strong> — from{' '}
                {entityById(lead.firstEntityId).name} on working day {lead.firstDeliveryDay} to{' '}
                {entityById(lead.lastEntityId).name} on day {lead.lastDeliveryDay} — and{' '}
                <strong>{days(lead.computingDays)} computing</strong> once everything had arrived. Derived here from
                when the deliveries landed and what the runs took — nothing outside this environment measures the
                split, and nothing on the selected list is being built to measure it.
              </>
            ),
        },
        {
          id: 'caption-rebuilds',
          body: (
            <>
              <strong>
                {published.length} of the {all.length} rebuilds published
              </strong>
              {failed.length > 0 && `, ${failed.length} failed`}
              {missed.length > 0 && `, ${missed.length} did not run at all`}. The waiting is made in Sourcing, where an
              initiative and an owner are named; the {minutes} minutes of computing are made here, where neither is.
            </>
          ),
        },
      ]}
      note={
        query !== '' && rows.length > 0 ? (
          <>
            {rows.length} of {all.length} runs shown — matched on the product’s name, what it holds, its kind and the
            domain that owns it.
          </>
        ) : undefined
      }
      findings={[
        {
          id: 'finding-close',
          what: `Runs that finished after the books closed on working day ${BOOKS_CLOSE_DAY}`,
          figure: `${estate.runsAfterTheClose(period).length} of ${all.length}`,
          note: 'Derived from when the deliveries landed and how long the queue took, never recorded against the run. A month where nothing arrived late publishes inside the window with the same durations, which is how you can tell the two apart.',
        },
        {
          id: 'finding-waiting',
          what: 'What the whole month waited on',
          figure: lead === null ? '—' : entityById(lead.lastEntityId).name,
          note:
            lead === null
              ? `Nothing had been delivered as at ${periodLabel(period)}.`
              : `Nothing could start until the last delivery landed on working day ${lead.lastDeliveryDay}. Every product below therefore waited on one entity, and which entity that is moves month by month with the deadlines their agreements set and whether they were met.`,
        },
        {
          id: 'finding-off-platform',
          what: 'Steps in this month’s build that ran outside the platform',
          figure: `${offPlatform} of ${transformations.length}`,
          note: 'Each of these is a person doing something by hand between two automated stages. One of them is written up and signed off; the rest are not, and none of them is visible from a scheduler.',
        },
        {
          id: 'finding-duration',
          what: 'Machine time the period cost',
          figure: `${minutes} minutes`,
          note: `The sum of what every run took, which is what a serial batch actually costs. It has grown by roughly two thirds across this record as the book grew and ${
            entities.filter(joinedDuringTheRecord).length
          } more entities onboarded — and nothing in the investment agenda makes it any shorter.`,
        },
      ]}
      tableLabel="Rebuilds"
      wide
      columns={[
        { key: 'product', header: 'Product' },
        { key: 'ran', header: 'Rebuilt on' },
        { key: 'duration', className: 'table__num', header: 'Duration' },
        { key: 'status', header: 'Status' },
        /*
          WHY THIS COLUMN REPEATS ITSELF, WHERE THE SOURCING BLOCK DROPPED ONE
          THAT DID.

          Eleven of the fourteen rows name the same entity, and the sourcing
          block deleted a column for exactly that. The two cases are not the
          same. There, the consumer count came out at nine or ten for every
          register because the ten consumers between them ask for nearly
          everything — the repetition was an artefact of counting and carried
          nothing. Here the repetition *is* the finding: one entity's delivery
          held up every product in the month, which is what makes two days of
          lateness cost a close. It also moves — ICS in 2022, New10 in a Q4,
          Clearing today — and the three data sets do not repeat it at all,
          because they waited on a product rather than on a delivery.
        */
        { key: 'waited', header: 'Waited for' },
      ]}
      rows={rows}
      rowKey={(rebuild) => rebuild.productId}
      period={period}
      selected={view.selected}
      onSelect={(rebuild) => onChange({ ...view, selected: rebuild.productId })}
      query={view.query}
      renderRow={(rebuild: Rebuild) => {
        const product = dataProductById(rebuild.productId)

        return (
          <>
            <td>
              <button className="table__name" type="button" onClick={() => onChange({ ...view, selected: product.id })}>
                {product.name}
              </button>
              {rebuild.note !== '' && <span className="table__sub">{rebuild.note}</span>}
            </td>
            <td>
              {rebuild.ranOnDay === null ? (
                <span className="table__none">never started</span>
              ) : (
                `working day ${rebuild.ranOnDay}`
              )}
            </td>
            <td className="table__num">
              {rebuild.durationMinutes === 0 ? (
                <span className="table__none">—</span>
              ) : (
                `${rebuild.durationMinutes} min`
              )}
            </td>
            <td>
              <StatusTag status={rebuild.status} />
            </td>
            <td>{waitedForLabel(rebuild, period, estate)}</td>
          </>
        )
      }}
      empty={(searching) =>
        searching ? (
          <>
            <p className="list__empty-line">
              No run in {periodLabel(period)} matches “{view.query}”.
            </p>
            <p className="list__empty-note">
              This tab searches the product each run built. Every product standing as at {periodLabel(period)} has a row, including
              the ones that failed and the one month a product was not rebuilt at all.
            </p>
          </>
        ) : (
          <p className="list__empty-line">
            Nothing was rebuilt in {periodLabel(period)}, which the model underneath this screen cannot actually
            produce — if you are reading this, the period filter and the rebuild record have come apart.
          </p>
        )
      }
    />
  )
}

/** What held this run up, in the words of whichever of the two kinds it was. */
function waitedForLabel(rebuild: Rebuild, period: Period, estate: Estate): ReactNode {
  if (rebuild.waitedFor.kind === 'delivery') {
    const entity = entityById(rebuild.waitedFor.entityId)
    return (
      <>
        {entity.name}
        <span className="table__sub">the last delivery of the month</span>
      </>
    )
  }

  if (rebuild.waitedFor.kind === 'data-product') {
    const product = dataProductById(rebuild.waitedFor.productId)
    const consumers = estate.consumersServed(rebuild.productId, period)
    return (
      <>
        {product.name}
        <span className="table__sub">
          {consumers.length === 0 ? 'the last product it draws from' : `so ${useCaseById(consumers[0]!).name} waits on it`}
        </span>
      </>
    )
  }

  return <span className="table__none">nothing — it did not start</span>
}
