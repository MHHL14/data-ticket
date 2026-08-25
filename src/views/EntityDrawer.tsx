import type { Touchpoint } from '../model/types'
import { touchpoints } from './entityTouchpoints'
import { periodLabel, periods, recordDateLabel, type Period } from '../model/periods'
import { entities, joinedDuringTheRecord } from '../model/entities'
import { historyDepth } from '../model/entities'
import { agreementFor, amendmentsAsAt, scopeAsAt, standardAsAt } from '../model/agreements'
import { sourceById } from '../model/sources'
import { useCases } from '../model/useCases'
import { deliveryWindow } from '../model/rebuilds'
import { ONBOARDING_RAMP_MONTHS } from '../model/deliveries'
import type { TimelinessRow } from '../derive/timeliness'
import { DrawerHead, ObjectDrawer } from '../ui/ObjectDrawer'
import { useEstate } from '../ui/SessionContext'

/**
 * One delivering entity, answering the four questions — plus the one thing
 * only an entity has, which is a history.
 *
 * WHY THE STRIP IS HERE AT ALL.
 *
 * Every figure elsewhere in this block is a figure for one month: 93% arrived,
 * two days late. Those answer "was this one bad". They cannot answer the
 * question a reporting calendar is actually run on — is this the same close
 * slipping every year, or was it once — and the two answers cost completely
 * different things: one is a conversation with an entity, the other is a
 * change to the calendar. Fifty-four cells answer it at a glance, and a reader
 * who does not believe the sentence underneath can count the months in the
 * strip themselves.
 *
 * One cell per period the entity was live, and none before. A strip padded to
 * a fixed fifty-four would show four years of nothing for an entity acquired
 * last year, which reads as four years of failure rather than as an
 * acquisition — the same edge-of-the-record mistake the delivery ramp made
 * when it was applied to entities that never onboarded.
 */

/**
 * Three, one on each section but *how it gets built*, which answers entirely
 * from what the bank already holds: how an entity delivers and when it
 * onboarded are facts somebody can look up today.
 *
 * A fourth stood on the history strip and no longer does. It asked whether
 * anything is watching the series — whether the same close slips every year
 * rather than whether this month was late — and it belonged to a capability
 * the owners did not select. The strip still draws the pattern and now says
 * out loud that nothing on the list is being built to watch it; the reasoning
 * is in `entityTouchpoints.ts` and beside the callout itself.
 */
export { touchpoints } from './entityTouchpoints'

/** The consumers that develop on history rather than on a position. */
const MODEL_CONSUMERS = useCases.filter((useCase) => useCase.kind === 'model' || useCase.kind === 'model-governance')

function percent(fraction: number): string {
  return `${Math.round(fraction * 100)}%`
}

function months(count: number): string {
  return `${count} ${count === 1 ? 'month' : 'months'}`
}

function days(count: number): string {
  return `${count} ${count === 1 ? 'day' : 'days'} late`
}

function yearOf(period: Period): number {
  return Number(period.split('-')[0])
}

function monthOf(period: Period): number {
  return Number(period.split('-')[1])
}

/**
 * Three tones and no more. A cell is either a delivery that met what was
 * agreed, one that arrived late, or one that arrived short — and where a month
 * is both late and short, late wins the colour, because a late delivery is the
 * one somebody downstream was sitting waiting for.
 */
function toneOf(row: TimelinessRow): string {
  if (row.daysLate > 0) return 'late'
  return row.meetsStandard ? 'met' : 'short'
}

/** One cell's whole answer, in the words the tooltip used to keep to itself. */
function cellSays(row: TimelinessRow): string {
  return `${periodLabel(row.period)} · ${percent(row.completeness)} of what is in scope · ${
    row.daysLate > 0 ? days(row.daysLate) : 'on time'
  }`
}

/**
 * FIFTY-FOUR MONTHS, AND NOT ONE OF THEM ONLY A COLOUR.
 *
 * This was fifty-four empty spans in three fills, each carrying its sentence in
 * a `title` attribute. That is a picture of an answer rather than an answer: a
 * tooltip needs a mouse, never appears on a touch screen, does not print, and
 * is not in the accessibility tree — so the strip said nothing at all to a
 * reader using a screen reader, and said three indistinguishable things to a
 * reader who cannot separate the green from the yellow.
 *
 * It is a list now, and every cell carries its month, its completeness and its
 * lateness as text. The text is placed off-screen rather than drawn, because
 * fifty-four sentences in a fourteen-pixel band is not a strip — but it is in
 * the document, so it is read aloud, it is found by find-in-page, and it is
 * what a reader gets when they copy the drawer into a mail.
 *
 * The tone also stops being only a fill: `data-tone` drives a pattern as well
 * as a colour, so the three states survive a greyscale print and a projector
 * three rooms away. That is the same argument the chain drawing makes about its
 * dashed edges, applied to the one figure in the environment that had not had
 * it made about it.
 */
function HistoryStrip({ history, entityName }: { history: TimelinessRow[]; entityName: string }) {
  const years = [...new Set(history.map((row) => yearOf(row.period)))]

  return (
    <ul className="strip" data-testid="history-strip" aria-label={`Every month ${entityName} has delivered`}>
      {years.map((year) => (
        <li className="strip__year" key={year}>
          <span className="strip__label">{year}</span>
          <ul className="strip__months" aria-label={`${entityName} in ${year}`}>
            {history
              .filter((row) => yearOf(row.period) === year)
              .map((row) => (
                <li
                  className={`strip__cell strip__cell--${toneOf(row)}`}
                  data-testid="history-cell"
                  data-tone={toneOf(row)}
                  key={row.period}
                  /*
                    The month decides the column, so a year the entity joined
                    halfway through starts halfway across rather than at the
                    left — which would put its July delivery under January and
                    make the strip lie about when it arrived.
                  */
                  style={{ gridColumnStart: monthOf(row.period) }}
                  /*
                    Kept as well, not instead. The tooltip is the fastest way to
                    read one cell with a mouse, and it costs nothing now that
                    the same sentence is in the document underneath it.
                  */
                  title={cellSays(row)}
                >
                  <span className="shell__sr-only">{cellSays(row)}</span>
                </li>
              ))}
          </ul>
        </li>
      ))}
    </ul>
  )
}

export function EntityDrawer({
  entityId,
  period,
  onClose,
  onOpenCapability,
}: {
  entityId: string
  period: Period
  onClose: () => void
  onOpenCapability?: (capabilityId: string) => void
}) {
  const estate = useEstate()
  /* Its own guard: the id originates in a URL, and a URL is hand-edited. */
  const entity = entities.find((candidate) => candidate.id === entityId) ?? null
  if (entity === null) {
    return (
      <aside className="drawer" aria-label="Unknown entity">
        <DrawerHead title="Not in this estate" sub={entityId} onClose={onClose} />
        <section className="drawer__section">
          <p className="drawer__answer">
            No delivering entity carries this id. {entities.length} entities deliver into this estate, and the list
            beside this panel holds the ones that had onboarded by the month you are looking at.
          </p>
        </section>
      </aside>
    )
  }

  const agreement = agreementFor(entity.id)
  const scope = scopeAsAt(agreement, period)
  const standard = standardAsAt(agreement, period)
  const amendments = amendmentsAsAt(agreement, period)
  const now = estate.timelinessFor(entity.id, period)
  const history = estate.timelinessHistory(entity.id, period)
  const patterns = estate.latenessPatterns(entity.id, period)
  const depth = historyDepth(entity, period)
  const model = estate.modelHistory(entity.id, period)
  /* One function, two readers: the quality block prints the same two summaries. */
  const checks = estate.qualityForEntity(entity.id, period)
  const wholeEstate = estate.qualityAsAt(period)

  /*
    What this entity's delivery reaches downstream, counted by walking the
    chains from the registers its agreement authorises rather than recorded
    against the entity. An entity delivers into registers; the products read
    those registers; nothing has to be kept in step between the two.
  */
  const fedProducts = [
    ...new Map(
      agreement.authorisedSourceIds
        .flatMap((sourceId) => estate.productsFedBy(sourceId, period))
        .map((product) => [product.id, product]),
    ).values(),
  ]
  /*
    Whether this entity is the one the month's build actually waited on, and
    whether it was late. Both are needed before any claim about a failed
    rebuild can be attached to it.
  */
  const window = deliveryWindow(period)
  const lateBy = now?.daysLate ?? 0
  const overran = estate.runsAfterTheClose(period)
  const heldTheMonthUp = window?.lastEntityId === entity.id && lateBy > 0 && overran.length > 0

  /* Which of its authorised registers no longer hold anything in scope. */
  const withdrawn = new Set(
    estate.agreementDrift(entity.id, period)
      .filter((drift) => drift.kind === 'authorised-source-withdrawn')
      .map((drift) => drift.sourceId),
  )

  return (
    <ObjectDrawer
      title={entity.name}
      sub={
        <>
          Delivering since {periodLabel(entity.onboardedAt)} · {months(depth)}
        </>
      }
      touchpoints={touchpoints}
      onClose={onClose}
      onOpenCapability={onOpenCapability}
      answers={{
        /* ---------------------------------------------------- WHAT IT MEANS */
        meaning: {
          place: 'entity-drawer:meaning',
          body: (
            <>
              <p className="drawer__definition">
                A legal entity of the group delivering into the estate through the standard source feed, under a
                delivery agreement in force {recordDateLabel(agreement.from)}.
              </p>

              <p className="drawer__meta" data-testid="scope">
                {scope.length} attributes in scope as at {periodLabel(period)}, delivered {agreement.frequency}, due
                within {standard.deadlineDays} working days of the close, at {percent(standard.completenessStandard)}{' '}
                completeness.
              </p>

              <p className="drawer__meta">{agreement.heldAs}</p>

              {amendments.length > 0 ? (
                <div className="drawer__meta">
                  <p>
                    {amendments.length} {amendments.length === 1 ? 'amendment' : 'amendments'} in force as at{' '}
                    {periodLabel(period)}
                  </p>
                  <ul className="consumers" data-testid="amendments">
                    {amendments.map((amendment) => (
                      <li key={amendment.at}>
                        <strong>{periodLabel(amendment.at)}</strong> — {amendment.what}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="drawer__meta" data-testid="no-amendments">
                  No amendment had been signed as at {periodLabel(period)}. The agreement says what it said on the day
                  it was signed.
                </p>
              )}
            </>
          ),
        },

        /* ---------------------------------------------- WHERE IT COMES FROM */
        sourcing: {
          place: 'entity-drawer:sourcing',
          body: (
            <>
              <p className="drawer__answer">
                Its authorised source list names {agreement.authorisedSourceIds.length} registers it may deliver
                against.
              </p>
              <ul className="consumers" data-testid="authorised-sources">
                {agreement.authorisedSourceIds.map((sourceId) => (
                  <li key={sourceId} data-testid={withdrawn.has(sourceId) ? 'withdrawn-source' : undefined}>
                    {sourceById(sourceId).name}
                    {withdrawn.has(sourceId) && <span className="tag tag--warn">registration withdrawn</span>}
                  </li>
                ))}
              </ul>
              <p className="drawer__meta">
                {withdrawn.size > 0
                  ? 'The list is a prose annexe to a signed document, and nothing compares it against the registrations. It still names a register that holds none of what is in scope — which only shows up when the two are read together, and nothing reads them together.'
                  : `A prose annexe to a signed document. Every register it names still holds something in scope as at ${periodLabel(period)}, which is a comparison nothing performs today: it is made here, at read time, and it is why the answer changes with the month.`}
              </p>
            </>
          ),
        },

        /* -------------------------------------------------- HOW IT IS BUILT */
        build: {
          /*
            No capability declared. Everything this section says is already
            visible in the deliveries the bank has, and a marker over an
            answer the estate can already give is a number bought cheaply.
          */
          body: (
            <>
              <p className="drawer__answer">
                Everything it sends arrives through the standard source feed, in one delivery per month against the
                scope above.
              </p>
              <p className="drawer__meta">
                {!joinedDuringTheRecord(entity)
                  ? 'It was already delivering when this record opened, so there is no onboarding ramp to see: the record begins in January 2022, it does not begin with this entity arriving.'
                  : `It joined during the record, in ${periodLabel(
                      entity.onboardedAt,
                    )}, and came up over its first ${months(
                      ONBOARDING_RAMP_MONTHS,
                    )} rather than arriving whole — the ramp is the first ${ONBOARDING_RAMP_MONTHS} cells of the strip below.`}
              </p>
              {/*
                The clause that used to end this paragraph said what happens to
                a delivery afterwards was not modelled. It is now, so the
                sentence points downstream instead — and what genuinely remains
                outside this environment, what happens inside the entity before
                the feed, is said as its own statement rather than folded in
                with something that has since been built.
              */}
              {/*
                THE CAUSAL CLAIM IS MADE ONLY WHERE IT IS TRUE.

                This said "a late delivery from here is a late delivery there:
                N products did not publish", with N counted from every failure
                in the month. In June 2026 that reads correctly by accident —
                both failures are this entity's two days — and in March 2025 it
                would have told every one of five entities that its delivery
                broke two rebuilds that failed on an unrelated schema change.
                A drawer that attributes somebody else's failure to whoever is
                open is worse than one that says nothing.

                So the sentence is only made when this entity's delivery was
                the one the month waited on and it was late, and even then it
                counts only the runs that missed the close rather than every
                failure there was.
              */}
              <p className="drawer__meta" data-testid="downstream">
                {fedProducts.length === 0 ? (
                  <>
                    Nothing this entity sends reaches a data product this environment holds as at {periodLabel(period)}.
                  </>
                ) : (
                  <>
                    What arrives is read by the steps that build{' '}
                    <strong>
                      {fedProducts.length} {fedProducts.length === 1 ? 'data product' : 'data products'}
                    </strong>
                    , and whether that build finished inside the close is in Integration &amp; Products.{' '}
                    {heldTheMonthUp
                      ? `Its ${periodLabel(period)} delivery landed last, ${lateBy} ${
                          lateBy === 1 ? 'day' : 'days'
                        } behind the deadline, and ${overran.length} of the month’s rebuilds finished after the books closed because of it.`
                      : 'Nothing this month missed the close behind this entity.'}
                  </>
                )}
              </p>
              <p className="drawer__meta">
                What happens between this entity’s own systems and the feed, and whether anything converts on the way,
                is still outside this environment — the record begins where the delivery arrives.
              </p>
            </>
          ),
        },

        /* ------------------------------------------ TRUST AND PROVABILITY */
        assurance: {
          place: 'entity-drawer:assurance',
          body: (
            <div data-testid="assurance">
              <p className="drawer__answer">
                {now === null
                  ? `Nothing arrived in ${periodLabel(period)}: it had not onboarded.`
                  : `${percent(now.completeness)} of what is in scope arrived in ${periodLabel(period)}, against ${percent(
                      now.agreedCompleteness,
                    )} agreed — ${now.meetsStandard ? 'inside the standard' : 'below it'} — and it arrived ${
                      now.onTime ? 'inside the deadline' : days(now.daysLate)
                    }.`}
              </p>

              {/*
                THE STRIP, OR THE REASON THERE ISN'T ONE.

                An entity that had not onboarded by the month being looked at has
                no deliveries, and this drew the strip anyway: an empty list, an
                empty legend for it and a sentence saying "0 months of
                deliveries". A heading, a shrug and a strip of white — the exact
                silhouette of a screen that has broken. Found by the audit in
                fourQuestions.test.tsx at the opening of the record, which is
                where four of the six entities are in this state and is the first
                place anybody puts the period switch.

                The absence is not a gap in the estate, so it does not read as
                one: it says when the entity did start delivering, which is the
                answer to the question the reader is actually asking.
              */}
              {history.length === 0 ? (
                <p className="drawer__meta" data-testid="no-history">
                  There is no delivery history to draw as at {periodLabel(period)}, and nothing is missing: it onboarded
                  in {periodLabel(entity.onboardedAt)}. Move the period to that month or later and the strip fills in
                  from there.
                </p>
              ) : (
                <>
                  <HistoryStrip history={history} entityName={entity.name} />
                  <p className="strip__legend">
                    <span className="strip__key strip__key--met" aria-hidden="true" /> met the agreed completeness{' '}
                    <span className="strip__key strip__key--short" aria-hidden="true" /> arrived short of it{' '}
                    <span className="strip__key strip__key--late" aria-hidden="true" /> arrived late
                  </p>
                  <p className="drawer__meta">
                    {months(history.length)} of deliveries, one cell each, from {periodLabel(entity.onboardedAt)} to{' '}
                    {periodLabel(period)}. Nothing before it onboarded, because there is nothing there to be incomplete
                    about.
                  </p>
                </>
              )}

              <div className="callout" data-testid="patterns">
                <p className="callout__lead">
                  {patterns.length === 0
                    ? `Never late: every one of the ${history.length} deliveries arrived inside the deadline.`
                    : `${patterns.length} ${patterns.length === 1 ? 'thing' : 'things'} the series says that no single month can.`}
                </p>
                {patterns.length > 0 && (
                  <ul className="callout__list">
                    {patterns.map((pattern) => (
                      <li key={pattern.kind + pattern.occurrences[0]}>
                        {pattern.what}
                        <span className="table__sub">{pattern.occurrences.map(periodLabel).join(' · ')}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="callout__note">
                  Found by reading the deliveries rather than written down beside them, which is why every month it
                  names can be checked against the strip above. Nothing today watches the series: whether a close slips
                  every year is a thing somebody happens to remember. Nothing on the selected list will either: the
                  capability that watched a delivery series month after month was not among the thirteen, and the one
                  agent that does read a history reads the figures in the store rather than the arrivals against an
                  agreement.
                </p>
                {/*
                  THE ONE PLACE IN THIS DRAWER WITH NO AGENT BEHIND IT, SAID
                  RATHER THAN FILLED IN.

                  This line read "Requires · Sourcing agreement (DSA) agent",
                  and it was the only sentence on the screen making that claim.
                  It came from a declared touchpoint that the DSA agent had
                  inherited from delivery monitoring, which the owners did not
                  select — and the half of delivery monitoring that watched a
                  series month after month did not come with it. An agent that
                  holds one arrangement consistent across three documents has
                  never looked at a second month, so naming it here would have
                  been this environment answering a question by pointing at
                  whoever was standing nearest.

                  The declaration is gone from `entityTouchpoints.ts` and the
                  question stays on the screen with nothing under it. That is
                  the same choice Integration & Products makes about its
                  missing Run action, for the same reason: a name with no agent
                  behind it costs more than an admitted absence, because a room
                  that later discovers the name was decorative stops believing
                  the ones that were not.
                */}
                <p className="callout__requires" data-testid="patterns-unanswered">
                  Requires · nothing on the selected list
                </p>
              </div>

              {model.supportsSample ? (
                <p className="drawer__meta">
                  {months(model.months)} of history. That clears the {estate.MODEL_MINIMUM_MONTHS} months below which an entity
                  cannot be in a model development sample at all, and it is {months(model.shortOfTarget)} short of the
                  five years the {MODEL_CONSUMERS.length} model consumers work to — a wait rather than an exclusion.
                  No entity in this estate reaches the five years, because the record itself is {months(periods.length)}{' '}
                  deep: that is a fact about the record and not about the bank.
                </p>
              ) : (
                <div className="callout" data-testid="model-depth">
                  <p className="callout__lead">
                    {months(model.months)} of history. It cannot be in a model development sample.
                  </p>
                  <p className="callout__note">
                    {MODEL_CONSUMERS.map((useCase) => useCase.name).join(', ')} develop on five years —{' '}
                    {estate.MODEL_TARGET_MONTHS} months — of consistent observations, and {estate.MODEL_MINIMUM_MONTHS} months is the
                    floor beneath which there is no sample to draw at all. {entity.name} is{' '}
                    {months(model.shortOfMinimum)} short of that floor and {months(model.shortOfTarget)} short of the
                    five years. That is not a data quality problem and no amount of chasing the entity fixes it: either
                    the model excludes it and says so in its documentation, or it waits. Derived from the onboarding
                    date, so the month this stops being true is a month this environment can name.
                  </p>
                </div>
              )}

              {/*
                WHAT THE CHECKS FOUND IN THIS BOOK, WHICH IS THE HALF THIS
                SECTION HAS NEVER BEEN ABLE TO ANSWER.

                Everything above is about whether the delivery arrived and how
                completely. None of it says whether what arrived was any good,
                and the estate-wide pass rate is an average over six books in
                wildly different health — true of nobody. So the split is here,
                for this book, counted from the same runs the quality block
                counts: an entity mid-migration fails most of what runs against
                it, and that is the sentence a reader needs beside a delivery
                that met its agreed completeness.
              */}
              <p className="drawer__meta" data-testid="checks-here">
                {checks.checked === 0 ? (
                  <>
                    No check ran against this book in {periodLabel(period)}
                    {checks.notRun > 0 && ` — ${checks.notRun} had nothing to read`}.
                  </>
                ) : (
                  <>
                    <strong>
                      {checks.passed} of the {checks.checked} checks that ran against this book in{' '}
                      {periodLabel(period)} passed
                    </strong>{' '}
                    — {Math.round((checks.passed / checks.checked) * 100)} per cent, against{' '}
                    {Math.round((wholeEstate.passed / Math.max(wholeEstate.checked, 1)) * 100)} per cent across the whole estate.{' '}
                    {checks.deviated === 0
                      ? 'Nothing deviated.'
                      : `${checks.deviated} deviated${checks.notRun > 0 ? `, and ${checks.notRun} could not run at all` : ''}.`}{' '}
                    A check passing is a statement about the bar it sets, which sits roughly where the feeds actually
                    deliver — the coverage figures above are the ones to read beside it.
                  </>
                )}
              </p>
            </div>
          ),
        },
      }}
    />
  )
}
