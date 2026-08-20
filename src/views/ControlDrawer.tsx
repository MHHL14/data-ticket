import type { Touchpoint } from '../model/types'
import { periodLabel, periods, recordDateLabel, type Period } from '../model/periods'
import { attributeById } from '../model/attributes'
import { findControl, missingChecks, regimeLabel, rulesRequiredBy } from '../model/controls'
import { controlsForAttribute } from '../model/controls'
import { runsIn } from '../model/dqRuns'
import {
  entitiesDeliveringIn,
  medianDaysToEvidence,
  packFor,
  packsForControl,
  periodsWithoutEvidence,
  SIGN_OFF_DAYS,
} from '../model/evidence'
import { registrationsAsAt, sourceById } from '../model/sources'
import { lastRebuild } from '../model/rebuilds'
import { useCaseById } from '../model/useCases'
import { useCasesForAttribute } from '../model/requirements'
import { buildFor } from '../derive/build'
import { DrawerHead, ObjectDrawer } from '../ui/ObjectDrawer'

/**
 * One control regime — what has to run, what counts as proof, and whose name is
 * on it.
 *
 * A control is not a check. A rule says what is true of the data; a control
 * says what has to be shown and who signs for it, which is why controls exist
 * over critical data elements and nowhere else. The fourth section is the whole
 * point of the object and it is usually empty: in this estate evidence is
 * assembled by hand, so a pack exists only where somebody made one, and most of
 * the closes in the record have nothing behind them at all.
 */

/**
 * One, and it is the block's own capability at the block's own place.
 *
 * What a pack contains — the runs, the outcomes, the chain behind the figure —
 * is all modelled here. What does not exist is anybody putting it together
 * without a person spending a fortnight on it, which is exactly why the months
 * with no pack outnumber the months with one.
 */
export const touchpoints: Touchpoint[] = [
  {
    capabilityId: 'control-evidence-assembly',
    blockId: 'quality',
    triggerId: 'prove',
    place: 'control-drawer:assurance',
    need: 'The pack behind a sign-off — what ran, on what data, with what result, over what chain — assembled rather than rebuilt by hand each time somebody asks.',
  },
]

export function ControlDrawer({
  controlId,
  period,
  onClose,
  onOpenCapability,
}: {
  controlId: string
  period: Period
  onClose: () => void
  onOpenCapability?: (capabilityId: string) => void
}) {
  /* Its own guard, like every other drawer's: the id originates in a URL. */
  const control = findControl(controlId)
  if (control === null) {
    return (
      <aside className="drawer" aria-label="Unknown control">
        <DrawerHead title="Not in this estate" sub={controlId} onClose={onClose} />
        <section className="drawer__section">
          <p className="drawer__answer">
            No control carries this id. Controls are reached from the coverage tab, beside the critical data element
            each one stands over.
          </p>
        </section>
      </aside>
    )
  }

  const attribute = attributeById(control.attributeId)
  const required = rulesRequiredBy(control)
  const missing = missingChecks(control)
  const requiredIds = new Set(required.map((rule) => rule.id))
  const runs = runsIn(period).filter((run) => requiredIds.has(run.ruleId))
  const deviated = runs.filter((run) => run.outcome === 'deviated')
  const pack = packFor(control.id, period)
  const packs = packsForControl(control.id)
  const without = periodsWithoutEvidence(control.id)
  const registrations = registrationsAsAt(control.attributeId, period)
  const build = buildFor(control.attributeId, period)
  const rebuild = build.product === null ? null : lastRebuild(build.product.id, period)
  const alsoOver = controlsForAttribute(control.attributeId).filter((other) => other.id !== control.id)
  const consumers = useCasesForAttribute(control.attributeId, period)

  return (
    <ObjectDrawer
      title={regimeLabel(control.regime)}
      label={`Control — ${attribute.name}`}
      sub={
        <>
          Standing over {attribute.name} · signed by {control.signedBy} · since {recordDateLabel(control.since)}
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
              <p className="drawer__definition" data-testid="proof">
                {control.proof}
              </p>
              <p className="drawer__meta" data-testid="requires">
                It asks for <strong>{control.requires.join(', ')}</strong> checks over {attribute.name.toLowerCase()},{' '}
                {control.cadence.toLowerCase()}.{' '}
                {missing.length === 0
                  ? `All ${control.requires.length} are written.`
                  : `${missing.join(' and ')} ${missing.length === 1 ? 'is' : 'are'} not written for this element at all — which is neither a failure of this control nor of the catalogue, but the space between the two.`}
              </p>
              {alsoOver.length > 0 && (
                <p className="drawer__meta" data-testid="stacked">
                  {alsoOver.length === 1 ? 'A second framework' : `${alsoOver.length} further frameworks`} also{' '}
                  {alsoOver.length === 1 ? 'stands' : 'stand'} over this element —{' '}
                  {alsoOver.map((other) => regimeLabel(other.regime)).join(', ')}, signed by{' '}
                  {alsoOver.map((other) => other.signedBy).join(' and ')}. Neither is aware of the other, and the same
                  runs are assembled into both packs by two different people.
                </p>
              )}
            </>
          ),
        },

        /* ---------------------------------------------- WHERE IT COMES FROM */
        sourcing: {
          body: (
            <>
              <p className="drawer__answer">
                {registrations.length === 0 ? (
                  <>
                    Nothing is registered to deliver {attribute.name.toLowerCase()} as at {periodLabel(period)}, so
                    there is nothing for the checks under this control to read.
                  </>
                ) : (
                  <>
                    What it stands over arrives from{' '}
                    <strong>{registrations.map((registration) => sourceById(registration.sourceId).name).join(' and ')}</strong>
                    , and runs against every entity delivering in the month.
                  </>
                )}
              </p>
              <p className="drawer__meta" data-testid="claimed-by">
                {consumers.length === 0
                  ? 'No consumer had asked for this element as at this period.'
                  : `${consumers.length} consumers ask for it, and this framework claims it on the strength of ${consumers
                      .slice(0, 3)
                      .map((useCaseId) => useCaseById(useCaseId).name)
                      .join(', ')}${consumers.length > 3 ? ' among others' : ''}. Which regime claims a datum is read from who asks for it; nothing is assigned by hand.`}
              </p>
            </>
          ),
        },

        /* -------------------------------------------------- HOW IT IS BUILT */
        build: {
          body:
            build.product === null ? (
              <p className="drawer__answer" data-testid="no-product">
                <strong>No data product publishes what it stands over.</strong> {build.absence} Assembly could not start
                from a publication date, because there is none.
              </p>
            ) : (
              <>
                <p className="drawer__answer">
                  Assembling a pack cannot start before the month is published, and the month is published when{' '}
                  <strong>{build.product.name}</strong> is rebuilt —{' '}
                  {rebuild === null || rebuild.ranOnDay === null
                    ? `and it was not rebuilt in ${periodLabel(period)} at all`
                    : `working day ${rebuild.ranOnDay} in ${periodLabel(rebuild.period)}`}
                  .
                </p>
                <p className="drawer__meta">
                  From there it is a gathering job: {runs.length} runs this month, at{' '}
                  {entitiesDeliveringIn(period)} entities, each to be found, printed and explained one at a time — then{' '}
                  {SIGN_OFF_DAYS} working days waiting for a signature. Nothing in this environment says “weeks”; weeks
                  is what falls out, and it moves when the estate does.
                </p>
              </>
            ),
        },

        /* ------------------------------------------ TRUST AND PROVABILITY */
        assurance: {
          place: 'control-drawer:assurance',
          body: (
            <div data-testid="assurance">
              {pack === null ? (
                <div className="callout" data-testid="no-pack">
                  <p className="callout__lead">
                    No evidence pack has been assembled for {periodLabel(period)}, and none is unusual.
                  </p>
                  <p className="callout__note">
                    {packs.length === 0
                      ? 'Nothing has ever been assembled under this control.'
                      : `${packs.length} of the ${periods.length} closes in this record have a pack behind them, and ${without.length} do not.`}{' '}
                    A pack gets made on two occasions and no third: the annual attestation, because the calendar forces
                    it, and a quarter in which somebody was asked to explain. Every other month would have to be
                    reconstructed from scratch, and that is what “we can produce it on request” means in practice.
                  </p>
                </div>
              ) : (
                <>
                  <p className="drawer__answer" data-testid="pack">
                    A pack exists for {periodLabel(pack.period)}. {pack.occasion}
                  </p>
                  <p className="drawer__meta">
                    The data was ready on working day {pack.dataReadyOnDay}, the pack was complete on day{' '}
                    {pack.assembledOnDay} and signed by {pack.signedOffBy} on day {pack.signedOffOnDay} — {' '}
                    {pack.signedOffOnDay} working days after the close, against a median of {medianDaysToEvidence()}{' '}
                    across everything ever assembled here.
                  </p>
                </>
              )}

              <p className="drawer__meta" data-testid="this-month">
                {runs.length === 0
                  ? `Nothing this control requires ran in ${periodLabel(period)}.`
                  : `${runs.length} runs under it in ${periodLabel(period)}, of which ${deviated.length} deviated${
                      deviated.length === 0 ? '' : ` — each one an explanation somebody would have to write`
                    }.`}{' '}
                {required.length === 0
                  ? 'No check on this element is in a category this framework asks about.'
                  : `${required.length} of the checks on this element are in the categories it asks about.`}
              </p>
            </div>
          ),
        },
      }}
    />
  )
}
