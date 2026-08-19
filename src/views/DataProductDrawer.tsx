import type { DomainId, Touchpoint } from '../model/types'
import { periodLabel, recordDateLabel, type Period } from '../model/periods'
import { attributeById } from '../model/attributes'
import { agreements, agreementInForceAsAt } from '../model/agreements'
import { entityById } from '../model/entities'
import { sourceById } from '../model/sources'
import { useCaseById } from '../model/useCases'
import { PROVENANCE_LABELS } from '../model/provenance'
import { attributesIn, crossesDomains, domainsDrawnFrom, findDataProduct } from '../model/dataProducts'
import { chainTo } from '../model/transformations'
import { lastRebuild } from '../model/rebuilds'
import { consumersServed, dataSetsDrawingOn, sourcesFeeding } from '../derive/build'
import { DrawerHead, ObjectDrawer } from '../ui/ObjectDrawer'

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
export const touchpoints: Touchpoint[] = []

const DOMAIN_LABELS: Record<DomainId, string> = {
  credits: 'Credits',
  consumer: 'Consumer',
  markets: 'Markets',
  accounting: 'Accounting',
}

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
}: {
  dataProductId: string
  period: Period
  onClose: () => void
  /** Opens one step of the chain, so the chain can be walked rather than only read. */
  onOpenStep?: (transformationId: string) => void
  onOpenCapability?: (capabilityId: string) => void
}) {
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

  const held = attributesIn(product.id).map((attributeId) => attributeById(attributeId))
  const critical = held.filter((attribute) => attribute.cde)
  const consumers = consumersServed(product.id, period)
  const chain = chainTo(product.id, period)
  const registers = sourcesFeeding(product.id, period).map((sourceId) => sourceById(sourceId))
  const rebuild = lastRebuild(product.id, period)
  const feeds = dataSetsDrawingOn(product.id, period)
  const crossing = crossesDomains(product.id)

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
          {product.kind === 'product' ? 'Data product' : 'Consumer data set'} · {DOMAIN_LABELS[product.domain]} ·
          existing {recordDateLabel(product.since)}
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
                    {product.drawsFromIds.length} products and holding {held.length}{' '}
                    {held.length === 1 ? 'attribute' : 'attributes'} between them as at {periodLabel(period)}. It holds
                    nothing of its own: every attribute in it is published by one of those products.
                  </>
                )}
              </p>

              {crossing && (
                <div className="callout" data-testid="ownership">
                  <p className="callout__lead">
                    Drawn from products {domainList(domainsDrawnFrom(product.id))} own between them.
                  </p>
                  <ul className="callout__list">
                    {product.drawsFromIds.map((productId) => {
                      const input = findDataProduct(productId)!
                      return (
                        <li key={productId}>
                          <strong>{input.name}</strong> — {DOMAIN_LABELS[input.domain]}
                        </li>
                      )
                    })}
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
                  Built from {registers.length} {registers.length === 1 ? 'register' : 'registers'} of record, read
                  through the chain rather than recorded against this product.
                </p>
                <ul className="consumers" data-testid="registers">
                  {registers.map((register) => (
                    <li key={register.id}>
                      {register.name} — {register.recordFor}
                    </li>
                  ))}
                </ul>
                <p className="drawer__meta" data-testid="delivering">
                  {delivering.length === 0
                    ? 'No delivery agreement in force at this period names any of those registers in its authorised source list, so nothing in the paperwork says who is authorised to send what arrives in them.'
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
              <p className="drawer__answer">
                {chain.steps.length} {chain.steps.length === 1 ? 'step' : 'steps'} as at {periodLabel(period)}, in the
                order they run.
                {chain.undocumented.length > 0 &&
                  ` ${chain.undocumented.length} of them ${
                    chain.undocumented.length === 1 ? 'has' : 'have'
                  } never been written down, so this chain cannot be read end to end — which says nothing about whether it runs. It runs every month.`}
              </p>

              <ol className="chain" data-testid="chain">
                {chain.steps.map((step) => (
                  <li key={step.id}>
                    {onOpenStep ? (
                      <button className="table__name" type="button" onClick={() => onOpenStep(step.id)}>
                        {step.name}
                      </button>
                    ) : (
                      <span className="chain__name">{step.name}</span>
                    )}
                    {!step.documented && (
                      <span className="tag tag--warn" data-testid="undocumented-step">
                        nobody wrote it down
                      </span>
                    )}
                    {step.where === 'outside-platform' && <span className="tag">outside the platform</span>}
                    <span className="chain__what">
                      {step.documented ? step.what : 'The logic exists only as code; nothing describes what it does.'}
                    </span>
                  </li>
                ))}
              </ol>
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

              <p className="drawer__meta">
                {critical.length === 0
                  ? `None of the ${held.length} attributes it publishes is a critical data element, so no control regime applies to any of them.`
                  : `${critical.length} of the ${held.length} attributes it publishes ${
                      critical.length === 1 ? 'is a critical data element' : 'are critical data elements'
                    }, so a control regime applies to ${critical.length === 1 ? 'it' : 'them'}.`}{' '}
                Which of them carry a rule is a different question, and <strong>no quality rule is modelled</strong> in
                this environment yet — rules, their runs and the controls over them belong to Quality, Controls &amp;
                Lineage.
              </p>
            </div>
          ),
        },
      }}
    />
  )
}
