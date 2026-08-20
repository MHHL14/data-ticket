import type { DomainId, Touchpoint } from '../model/types'
import { touchpoints } from './dataProductTouchpoints'
import { periodLabel, recordDateLabel, type Period } from '../model/periods'
import { attributeById } from '../model/attributes'
import { agreements, agreementInForceAsAt } from '../model/agreements'
import { entityById } from '../model/entities'
import { sourceById, sourceInForceAsAt } from '../model/sources'
import { useCaseById } from '../model/useCases'
import { PROVENANCE_LABELS } from '../model/provenance'
import {
  attributesIn,
  crossesDomains,
  domainsDrawnFrom,
  drawsFromAsAt,
  existsAsAt,
  findDataProduct,
} from '../model/dataProducts'
import { chainTo } from '../model/transformations'
import { lastRebuild } from '../model/rebuilds'
import { DOMAIN_LABELS } from '../model/domains'
import { DrawerHead, ObjectDrawer } from '../ui/ObjectDrawer'
import { Assurance } from './Assurance'
import { BuildChain, chainSummary } from './BuildChain'
import { useEstate } from '../ui/SessionContext'

/**
 * One data product — or one consumer data set drawn from several — answering
 * the four questions every object in this estate answers.
 *
 * WHAT THIS DRAWER REFUSES TO DO.
 *
 * For a set drawn across domains it does not print an owner as though the
 * question were settled. Each product behind it has one; the thing that leaves
 * the building does not, and nothing in the estate records who it should be.
 * Naming the declaring domain and stopping there would answer, on a screen, a
 * question two departments have never answered in a room.
 *
 * And it does not describe what an undocumented step in its chain does. It
 * marks it and lets the step say so itself, which is the only honest place for
 * that sentence to live.
 */

/**
 * NONE, AND THAT IS A DECISION RATHER THAN AN OVERSIGHT.
 *
 * Every figure this drawer prints is either modelled here — what the product
 * holds, its chain, its last rebuild — or is a question already declared
 * somewhere it genuinely has no answer: which registers are authorised to feed
 * it is the sourcing block's agreement consistency, and what an undocumented
 * step in its chain means is declared on the step itself.
 *
 * The count of places a capability is needed is the only part of the
 * investment case nobody in the room can argue away, and the way it stays that
 * way is that a screen able to answer a question does not claim it cannot. An
 * empty list here is worth more than three plausible entries.
 */
export { touchpoints } from './dataProductTouchpoints'

function domainList(domains: DomainId[]): string {
  const labels = domains.map((domain) => DOMAIN_LABELS[domain])
  if (labels.length <= 1) return labels.join('')
  return `${labels.slice(0, -1).join(', ')} and ${labels[labels.length - 1]}`
}

export function DataProductDrawer({
  dataProductId,
  period,
  onClose,
  onOpenStep,
  onOpenCapability,
  onOpenLineage,
}: {
  dataProductId: string
  period: Period
  onClose: () => void
  /** Opens one step of the chain, so the chain can be walked rather than only read. */
  onOpenStep?: (transformationId: string) => void
  onOpenCapability?: (capabilityId: string) => void
  /**
   * Opens the chain this sits in, end to end. For a consumer data set it is
   * anchored on the report the set was built for rather than on the set — the
   * question somebody arrives with is "where did this figure come from", and
   * the figure belongs to the report.
   */
  onOpenLineage?: (nodeId: string) => void
}) {
  const estate = useEstate()
  /* Its own guard, like every other drawer's: the id originates in a URL. */
  const product = findDataProduct(dataProductId)
  if (product === null) {
    return (
      <aside className="drawer" aria-label="Unknown data product">
        <DrawerHead title="Not in this estate" sub={dataProductId} onClose={onClose} />
        <section className="drawer__section">
          <p className="drawer__answer">
            No data product carries this id. The list beside this panel holds every product the estate does have, as at
            the month you are looking at.
          </p>
        </section>
      </aside>
    )
  }

  const held = attributesIn(product.id, period).map((attributeId) => attributeById(attributeId))
  const consumers = estate.consumersServed(product.id, period)
  const chain = chainTo(product.id, period)
  const registers = estate.sourcesFeeding(product.id, period).map((sourceId) => sourceById(sourceId))
  /* Registers the chain still reads after the estate retired them. See below. */
  const retired = registers.filter((register) => !sourceInForceAsAt(register, period))
  const rebuild = lastRebuild(product.id, period)
  const feeds = estate.dataSetsDrawingOn(product.id, period)
  const drawnFrom = drawsFromAsAt(product.id, period)
  const crossing = crossesDomains(product.id, period)

  /* Which entities are authorised to deliver against any of the registers this chain reads. */
  const registerIds = new Set(registers.map((register) => register.id))
  const delivering = agreements
    .filter(
      (agreement) =>
        agreementInForceAsAt(agreement, period) &&
        agreement.authorisedSourceIds.some((sourceId) => registerIds.has(sourceId)),
    )
    .map((agreement) => entityById(agreement.entityId))

  return (
    <ObjectDrawer
      title={product.name}
      sub={
        <>
          {product.kind === 'product' ? 'Data product' : 'Consumer data set'} · {DOMAIN_LABELS[product.domain]} · since{' '}
          {recordDateLabel(product.since)}
        </>
      }
      touchpoints={touchpoints}
      onClose={onClose}
      onOpenCapability={onOpenCapability}
      answers={{
        /* ---------------------------------------------------- WHAT IT MEANS */
        meaning: {
          body: (
            <>
              <p className="drawer__definition" data-testid="holds">
                {product.holds}
              </p>

              <p className="drawer__meta" data-testid="owned-by">
                {product.kind === 'product' ? (
                  <>
                    Owned by <strong>{DOMAIN_LABELS[product.domain]}</strong>, and publishing {held.length}{' '}
                    {held.length === 1 ? 'attribute' : 'attributes'} as at {periodLabel(period)}
                    {feeds.length === 0
                      ? ' into no consumer data set at all — it is rebuilt every month with nothing downstream depending on it.'
                      : ` into ${feeds.length === 1 ? 'one consumer data set' : `${feeds.length} consumer data sets`}.`}
                  </>
                ) : (
                  <>
                    Declared owned by <strong>{DOMAIN_LABELS[product.domain]}</strong>, drawn from{' '}
                    {drawnFrom.length} products and holding {held.length}{' '}
                    {held.length === 1 ? 'attribute' : 'attributes'} between them as at {periodLabel(period)}. It holds
                    nothing of its own: every attribute in it is published by one of those products.
                  </>
                )}
              </p>

              {crossing && (
                <div className="callout" data-testid="ownership">
                  <p className="callout__lead">
                    Drawn from products {domainList(domainsDrawnFrom(product.id, period))} own between them.
                  </p>
                  <ul className="callout__list">
                    {/* The products it actually had at this period — see
                        `drawsFromAsAt`. Listed unfiltered, this named a product
                        stood up in January 2025 to a reader looking at 2024. */}
                    {drawnFrom.map((input) => (
                      <li key={input.id}>
                        <strong>{input.name}</strong> — {DOMAIN_LABELS[input.domain]}
                      </li>
                    ))}
                  </ul>
                  <p className="callout__note">
                    Each of those products has an owner. Nothing in this estate records who owns the result — and the
                    result is the thing that leaves the building. The declaring domain above is where the set was built,
                    not a decision anybody took about the submission.
                  </p>
                </div>
              )}

              {consumers.length > 0 && (
                <div className="drawer__meta" data-testid="consumers">
                  <p>
                    Serving {consumers.length} consumer{consumers.length === 1 ? '' : 's'}, each carrying the provenance
                    of its own figures
                  </p>
                  <ul className="consumers">
                    {consumers.map((useCaseId) => {
                      const useCase = useCaseById(useCaseId)
                      return (
                        <li key={useCaseId}>
                          {useCase.name}{' '}
                          <span className={`tag tag--tier tag--tier-${useCase.provenance}`}>
                            {PROVENANCE_LABELS[useCase.provenance]}
                          </span>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              )}
            </>
          ),
        },

        /* ---------------------------------------------- WHERE IT COMES FROM */
        sourcing: {
          body:
            registers.length === 0 ? (
              <p className="drawer__answer">
                Nothing in the chain that builds this reads a register directly as at {periodLabel(period)} — it is
                assembled entirely from other products, and their own drawers say where those come from.
              </p>
            ) : (
              <>
                <p className="drawer__answer">
                  Built from {registers.length} {registers.length === 1 ? 'register' : 'registers'}, read through the
                  chain rather than recorded against this product.
                </p>
                <ul className="consumers" data-testid="registers">
                  {registers.map((register) => (
                    <li key={register.id}>
                      {register.name} — {register.recordFor}
                      {/*
                        THE ONE THE BROWSER CAUGHT.

                        A retired register can still be read, and one here is:
                        the legacy collateral register was decommissioned in May
                        2024 and the undocumented manual step has gone on
                        reading it every month since. Listed unmarked it looked
                        like this drawer disagreeing with the Sourcing list,
                        which stopped showing that register in May 2024 — two
                        screens apparently contradicting each other about the
                        same estate, which is the one thing this environment
                        cannot survive. Marked, it is what it actually is: a
                        finding, and one a reader can follow.
                      */}
                      {!sourceInForceAsAt(register, period) && (
                        <span className="table__sub" data-testid="retired-register">
                          retired {register.retiredAt === null ? '' : `in ${periodLabel(register.retiredAt)}`}, and
                          still read here
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
                {retired.length > 0 && (
                  <p className="drawer__meta" data-testid="reads-retired">
                    {retired.length === 1
                      ? `${retired[0]!.name.charAt(0).toUpperCase()}${retired[0]!.name.slice(1)} was retired in ${periodLabel(retired[0]!.retiredAt!)} and is not in the Sourcing list as at ${periodLabel(period)}.`
                      : `${retired.length} of them have been retired and are not in the Sourcing list as at ${periodLabel(period)}.`}{' '}
                    The chain reads {retired.length === 1 ? 'it' : 'them'} anyway, every month, through a step nobody
                    wrote down. That is a finding rather than a disagreement between two screens — and it is only
                    visible because this list is walked from the steps instead of being kept beside the product.
                  </p>
                )}
                <p className="drawer__meta" data-testid="delivering">
                  {delivering.length === 0
                    ? `No delivery agreement in force as at ${periodLabel(period)} names any of those registers in its authorised source list, so nothing in the paperwork says who is authorised to send what arrives in them.`
                    : `${delivering.map((entity) => entity.name).join(', ')} ${
                        delivering.length === 1 ? 'is' : 'are'
                      } authorised to deliver against at least one of them. What arrives from each of those, and how complete it was this month, is in Sourcing.`}
                </p>
              </>
            ),
        },

        /* -------------------------------------------------- HOW IT IS BUILT */
        build: {
          body: (
            <>
              {/*
                THREE ANSWERS, NOT ONE SENTENCE WITH TWO MEANINGS.

                This printed the chain summary whatever the month, and at the
                opening of the record that produced "nothing in this environment
                builds it" above an empty list — for a product that had not been
                stood up yet. The absence was real and the explanation was
                wrong: the reason there is no chain in January 2022 is the
                calendar, not a gap in the estate, and a reader who takes the
                second for the first has been told the environment is missing
                something it is not.

                So the three cases are told apart here, where the answer is
                known: it did not exist yet · it exists and nothing models its
                build · it exists and here is the chain. The audit in
                fourQuestions.test.tsx is what found the first two collapsed
                into one.
              */}
              {!existsAsAt(product, period) ? (
                <p className="drawer__answer" data-testid="not-yet-built">
                  It did not exist as at {periodLabel(period)}. It was stood up in{' '}
                  {recordDateLabel(product.since)}, and the chain that builds it starts there — so there is nothing
                  missing here, and nothing to walk until that month.
                </p>
              ) : (
                <p className="drawer__answer">
                  As at {periodLabel(period)}: {chainSummary(chain)}
                </p>
              )}

              {/* One component, shared with the attribute drawer, so the two
                  cannot show a reader two versions of one chain. It draws
                  nothing at all where there are no steps, rather than an empty
                  list under a heading. */}
              <BuildChain chain={chain} onOpenStep={onOpenStep} />

              {feeds.length > 0 && (
                <p className="drawer__meta" data-testid="feeds">
                  From here it goes into {feeds.map((set) => set.name).join(', ')}, assembled after every product it
                  draws from has published.
                </p>
              )}

              {/*
                The chain above stops at this product's own inputs. The way
                through to the whole of it — back to the delivering book, and
                forward to the report — is the answer an examiner actually
                asks for, and for a consumer data set it is anchored on the
                report rather than on the set.
              */}
              {onOpenLineage !== undefined && (
                <button
                  className="button"
                  type="button"
                  onClick={() =>
                    onOpenLineage(
                      product.kind === 'consumer-data-set' && product.useCaseIds.length > 0
                        ? `use-case:${product.useCaseIds[0]}`
                        : `data-product:${product.id}`,
                    )
                  }
                >
                  Follow the chain end to end
                </button>
              )}
            </>
          ),
        },

        /* ------------------------------------------ TRUST AND PROVABILITY */
        assurance: {
          body: (
            <div data-testid="assurance">
              <p className="drawer__answer">
                {rebuild === null ? (
                  <>This did not exist as at {periodLabel(period)}, so there is no rebuild to report.</>
                ) : rebuild.status === 'succeeded' ? (
                  <>
                    Last rebuilt in <strong>{periodLabel(rebuild.period)}</strong>, on working day {rebuild.ranOnDay},
                    in {rebuild.durationMinutes} minutes, and it <strong>published</strong>.
                  </>
                ) : rebuild.status === 'failed' ? (
                  <>
                    The <strong>{periodLabel(rebuild.period)}</strong> rebuild <strong>failed</strong>. {rebuild.note}
                  </>
                ) : (
                  <>
                    There was <strong>no rebuild at all</strong> in {periodLabel(rebuild.period)}. {rebuild.note}
                  </>
                )}
              </p>

              {/*
                This said that no quality rule was modelled in this environment
                and that rules, runs and controls belonged to a block with no
                screen. Both halves of that have stopped being true, so the
                sentence is replaced rather than reworded — and replaced with
                the same component the register and attribute drawers use, over
                the same arithmetic, so a visitor holding two of them open
                cannot be shown two answers to one question.
              */}
              <Assurance
                attributeIds={held.map((attribute) => attribute.id)}
                period={period}
                carries="it publishes"
              />
            </div>
          ),
        },
      }}
    />
  )
}
