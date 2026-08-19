import type { Touchpoint } from '../model/types'
import { periodLabel, recordDateLabel, type Period } from '../model/periods'
import { attributeById } from '../model/attributes'
import { bandById } from '../model/bands'
import { blockById } from '../model/blocks'
import { entityById } from '../model/entities'
import { agreements, agreementInForceAsAt } from '../model/agreements'
import { findSource, registrationsForSource } from '../model/sources'
import { goldenSourceAsAt } from '../derive/sourcing'
import { DrawerHead, ObjectDrawer } from '../ui/ObjectDrawer'

/**
 * One register of record, answering the four questions every object in this
 * estate answers — and answering two of them with "not here yet", in words,
 * because that is the truth and a blank section makes the same statement while
 * looking like a bug.
 *
 * WHAT THIS DRAWER REFUSES TO DO.
 *
 * Where two registers both claim an attribute it names both, prints what each
 * one claims in its own words, and stops. Choosing between them is a decision
 * a person takes — the arrears register counts from the missed instalment, the
 * collections register from acceptance into recovery, and neither is wrong —
 * so an environment that quietly picked one would be asserting an answer the
 * bank has never agreed, in the one place a reader would have no reason to
 * doubt it.
 */

/**
 * Three, and two sections carry none.
 *
 * The build section declares nothing because it answers nothing: data products
 * are a later block, and a capability marker under a sentence saying "this is
 * not modelled yet" would be claiming a need on the strength of an absence.
 * The count of places is the only figure in the investment case nobody can
 * argue with, and it stays that way by not being padded.
 */
export const touchpoints: Touchpoint[] = [
  {
    capabilityId: 'golden-source',
    blockId: 'sourcing',
    triggerId: 'explore',
    place: 'source-drawer:meaning',
    need: 'Which register is the record for an attribute as at a given month, and where two of them both claim it, what each one claims — today this is somebody’s memory of a decision nobody wrote down.',
  },
  {
    capabilityId: 'sourcing-agreement-consistency',
    blockId: 'sourcing',
    triggerId: 'explore',
    place: 'source-drawer:sourcing',
    need: 'Which entities are authorised to deliver against this register, read out of the authorised source lists rather than by opening six signed documents.',
  },
  {
    capabilityId: 'coverage-analysis',
    blockId: 'quality',
    triggerId: 'prove',
    place: 'source-drawer:assurance',
    need: 'Which of the attributes this register is the record for carry a quality rule and a control, and which carry neither.',
  },
]

const INTEGRATION = blockById('integration')

export function SourceDrawer({
  sourceId,
  period,
  onClose,
  onOpenCapability,
}: {
  sourceId: string
  period: Period
  onClose: () => void
  onOpenCapability?: (capabilityId: string) => void
}) {
  /*
    Its own guard, like the attribute drawer's: the id originates in a URL, and
    a URL is typed, truncated, forwarded and hand-edited. The caller filtering
    it first is belt; this is braces.
  */
  const source = findSource(sourceId)
  if (source === null) {
    return (
      <aside className="drawer" aria-label="Unknown register">
        <DrawerHead title="Not in this estate" sub={sourceId} onClose={onClose} />
        <section className="drawer__section">
          <p className="drawer__answer">
            No register carries this id. The list beside this panel holds every register of record the estate does have,
            as at the month you are looking at.
          </p>
        </section>
      </aside>
    )
  }

  const registrations = registrationsForSource(source.id, period)
  const attributesHere = registrations.map((registration) => attributeById(registration.attributeId))
  const criticalHere = attributesHere.filter((attribute) => attribute.cde)

  /*
    The contest, read per attribute rather than recorded against the register.
    Only the attributes this register itself claims, and only where a second
    registered source claims them in the same month.
  */
  const contests = registrations
    .map((registration) => goldenSourceAsAt(registration.attributeId, period))
    .filter((answer) => answer.status === 'contested' && source.authoritative)

  /* Which entities are authorised to deliver against it, and since when. */
  const feeding = agreements
    .filter((agreement) => agreementInForceAsAt(agreement, period) && agreement.authorisedSourceIds.includes(source.id))
    .map((agreement) => ({ agreement, entity: entityById(agreement.entityId) }))

  const band = bandById(source.bandId)

  return (
    <ObjectDrawer
      title={source.name}
      sub={
        <>
          {band.label}
          {source.authoritative ? ' · register of record' : ' · the record of nothing'}
        </>
      }
      touchpoints={touchpoints}
      onClose={onClose}
      onOpenCapability={onOpenCapability}
      answers={{
        /* ---------------------------------------------------- WHAT IT MEANS */
        meaning: {
          place: 'source-drawer:meaning',
          body: (
            <>
              <p className="drawer__definition" data-testid="record-for">
                {source.recordFor}
              </p>

              <p className="drawer__meta" data-testid="designation">
                {source.authoritative ? (
                  <>
                    Registered as an authoritative source {recordDateLabel(source.registeredAt)}, and the record for{' '}
                    {attributesHere.length} {attributesHere.length === 1 ? 'attribute' : 'attributes'} as at{' '}
                    {periodLabel(period)}.
                    {source.retiredAt !== null && ` Retired in ${periodLabel(source.retiredAt)}.`}
                  </>
                ) : (
                  <>
                    <strong>Not registered as an authoritative source.</strong> It holds a consolidated copy of{' '}
                    {attributesHere.length} {attributesHere.length === 1 ? 'attribute' : 'attributes'} that originated
                    elsewhere. Reading it is often the fastest thing to do, which is how a copy comes to be treated as a
                    source and how two reports disagree without either being wrong about where they got the number.
                  </>
                )}
              </p>

              {contests.map((contest) => (
                <div className="callout" data-testid={`contest-${contest.attributeId}`} key={contest.attributeId}>
                  <p className="callout__lead">
                    {contest.candidates.length} registers claim {attributeById(contest.attributeId).name.toLowerCase()},
                    as at {periodLabel(period)}.
                  </p>
                  <ul className="callout__list">
                    {contest.candidates.map((candidate) => (
                      <li key={candidate.source.id}>
                        <strong>{candidate.source.name}</strong>, registered {recordDateLabel(candidate.from)} —{' '}
                        {candidate.claim}
                      </li>
                    ))}
                  </ul>
                  <p className="callout__note">
                    Both registrations stand. Neither register is wrong about what it counts, and nobody has ever
                    decided which one answers — so this panel names both rather than choosing, because choosing is not
                    a thing a screen is entitled to do.
                  </p>
                </div>
              ))}
            </>
          ),
        },

        /* ---------------------------------------------- WHERE IT COMES FROM */
        sourcing: {
          place: 'source-drawer:sourcing',
          body:
            feeding.length > 0 ? (
              <>
                <p className="drawer__answer">
                  {feeding.length} of the {agreements.length} delivery agreements name this register in their authorised
                  source list, as at {periodLabel(period)}.
                </p>
                <ul className="consumers" data-testid="feeding-entities">
                  {feeding.map(({ agreement, entity }) => (
                    <li key={entity.id}>
                      {entity.name} — delivering since {periodLabel(entity.onboardedAt)}, authorised{' '}
                      {recordDateLabel(agreement.from)}
                    </li>
                  ))}
                </ul>
                <p className="drawer__meta">
                  Read out of the authorised source lists, which are prose attached to signed documents. Nothing
                  compares them against the registrations above, which is how one of them comes to go on naming a
                  register whose registration was withdrawn.
                </p>
              </>
            ) : (
              <p className="drawer__answer" data-testid="no-authorisation">
                No delivery agreement in force at {periodLabel(period)} names this register in its authorised source
                list — and it is the record for {attributesHere.length}{' '}
                {attributesHere.length === 1 ? 'attribute' : 'attributes'} that arrive every month regardless. Nothing
                in the paperwork says who is authorised to send them.
              </p>
            ),
        },

        /* -------------------------------------------------- HOW IT IS BUILT */
        build: {
          /*
            No capability declared here on purpose. This section states an
            absence — the products are not modelled — and a marker under an
            absence would be claiming a need the screen has not demonstrated.
          */
          unknown: (
            <>
              Which data products draw on this register is <strong>not modelled</strong> in this environment yet. Data
              products, the transformation steps between them and the monthly rebuilds belong to{' '}
              {INTEGRATION.label}, which has no screen behind it — so the honest answer is that this cannot be followed
              downstream from here today. What the model does know is where the register sits: the {band.label} band of
              the architecture the bank already has.
            </>
          ),
        },

        /* ------------------------------------------ TRUST AND PROVABILITY */
        assurance: {
          place: 'source-drawer:assurance',
          body: (
            <div data-testid="assurance">
              <p className="drawer__answer">
                {criticalHere.length === 0
                  ? `None of the ${attributesHere.length} attributes this register carries is a critical data element as at ${periodLabel(period)}, so no control regime applies to any of them.`
                  : `${criticalHere.length} of the ${attributesHere.length} attributes this register carries ${
                      criticalHere.length === 1 ? 'is a critical data element' : 'are critical data elements'
                    }, so a control regime applies to ${criticalHere.length === 1 ? 'it' : 'them'}.`}
              </p>
              <p className="drawer__meta">
                Which of them carry a rule is a different question, and <strong>no quality rule is modelled</strong> in
                this environment yet — rules, their runs and the controls over them belong to Quality, Controls &amp;
                Lineage. Nor is the lineage from this register to a report: whether that chain is documented at all is
                exactly what nobody can answer today, and it is the question an examiner asks first.
              </p>
            </div>
          ),
        },
      }}
    />
  )
}
