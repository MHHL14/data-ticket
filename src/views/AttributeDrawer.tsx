import type { Touchpoint } from '../model/types'
import { touchpoints } from './attributeTouchpoints'
import { periodLabel, recordDateLabel, type Period } from '../model/periods'
import { findAttribute } from '../model/attributes'
import { termById } from '../model/terms'
import { useCaseById } from '../model/useCases'
import { entityById } from '../model/entities'
import { PROVENANCE_LABELS } from '../model/provenance'
/*
  Not `useCasesForAttribute` from the register. The consumers asking for a
  datum now include any report the visitor raised themselves, and a drawer that
  read the register directly would list ten reports on a screen whose own
  caption, one block away, counts eleven.
*/
import { DOMAIN_LABELS } from '../model/domains'
import type { AvailabilityBasis } from '../derive/availability'
import { CapabilityName, capabilityAt, DrawerHead, ObjectDrawer } from '../ui/ObjectDrawer'
import { Assurance } from './Assurance'
import { BuildChain, chainSummary } from './BuildChain'
import { useEstate } from '../ui/SessionContext'

/**
 * One attribute, answering the four questions every object in the estate
 * answers. The shape — the header, the four headings in their fixed order, the
 * provenance footer under each — is `ui/ObjectDrawer`; what is left here is
 * only what is true of an attribute in particular.
 *
 * A derived critical element with a contested term and a well-covered plain
 * one get the same four headings and read completely differently, because the
 * estate underneath them differs. That is the whole design: the variation
 * comes from the data, not from the screen, which is why a visitor clicking a
 * row nobody rehearsed does not fall through the floor.
 */

/**
 * What this drawer cannot answer on its own — one per section, which is the
 * same set the `Produced by` footers name at the bottom of each, plus the two
 * places inside the meaning section that stand on something of their own: the
 * definition as it held in the month being looked at, and the conflict callout
 * that already says in so many words what it requires. Both are surfaced in
 * the section they sit in rather than given a footer each — the index appears
 * as a marked register in the meaning footer, the conflict detection beside
 * the conflict it would have found — because a section with three footers
 * stops being an answer with a source and becomes a bibliography.
 *
 * The four sections ask the four blocks' four questions, so their touchpoints
 * carry the four blocks — even though every one of them is drawn inside the
 * Requirements screen. That is the whole reason a capability has no home: the
 * sourcing section belongs to Sourcing whatever screen it is painted on.
 *
 * The build section is declared against the **lineage Q&A agent**, not the PDM
 * functional mapping agent, and the difference is not pedantry. This drawer
 * describes a transformation that already exists and cannot say what it does;
 * reading an existing transformation and saying what it means is the second
 * half of *what happens to it on the way*, which is what the Q&A agent
 * answers. It used to name a semantic bridge that did only that, and the
 * owners did not select one — the question stayed and changed hands. The
 * mapping proposes where a requirement nothing has been built for yet would
 * *land*, which is a different question asked at a different moment — and it
 * is declared where that moment is, inside the intake.
 */
export { touchpoints } from './attributeTouchpoints'

/**
 * What settled the answer, in one sentence, printed directly above the table
 * the answer is derived from — so the two can be read together and checked
 * against each other.
 *
 * It says what actually decided it, which is not always coverage. An answer
 * settled on meaning must not quote a percentage: "Have nothing · decided on
 * ICS at 77%" is two claims that cannot both be true, and one of those on
 * screen costs the other two hundred figures their credibility. And before
 * any entity has completed a first year there is no steady-state supplier to
 * judge on, so the sentence must not claim there was one.
 */
function basisLine(basis: AvailabilityBasis, meaningfulPresence: number, period: Period): string {
  /*
    The same sentence the sourcing screen's caption makes about the same
    entities, because a visitor can hold the two open side by side. "Past a full
    year of delivery" alone was false of the two entities that were already
    delivering when the record opened — they have never onboarded and never will
    — and dropping them into the other branch was worse still: it called the
    bank's own opening month a migration month.
  */
  const scope = basis.steadyState
    ? 'past a full year of delivery or already delivering when this record opened'
    : `delivering as at ${periodLabel(period)}`
  const settledOnMeaning = 'Settled on the definition, before supply was asked about: '

  switch (basis.reason) {
    case 'no-term':
      return `${settledOnMeaning}nothing in the lexicon says what this is, and the data arrives anyway. That is the one degree nobody goes looking for, because you cannot search for a definition you do not know is missing.`
    case 'term-not-yet-requested':
      return `${settledOnMeaning}as at ${periodLabel(period)} nobody had yet asked for this term, while the data was already being delivered against it.`
    case 'awaiting-approval':
      return `${settledOnMeaning}the term sat in the approval queue at ${periodLabel(period)}, so what this is had not been agreed.`
    case 'conflict':
      return `${settledOnMeaning}the definition is agreed, and more than one consumer reads it differently anyway.`
    case 'not-sourced':
      return 'No source is registered for it. It is modelled and it is agreed, and nothing arrives from anybody — which is why every entity below reads zero: there is no feed here to be incomplete about.'
    case 'nothing-delivered':
      return basis.best === null
        ? `No entity was delivering as at ${periodLabel(period)}, so there is nothing anywhere to extend.`
        : `No entity delivers it meaningfully. The strongest, ${basis.best.entityName}, is at ${Math.round(
            basis.best.fraction * 100,
          )}% — below the ${Math.round(meaningfulPresence * 100)}% at which a feed is something you can build on.`
    case 'weakest-entity':
      return `Decided on ${basis.weakest!.entityName}, the weakest of the ${basis.judged.length} ${
        basis.judged.length === 1 ? 'entity' : 'entities'
      } ${scope}, at ${Math.round(basis.weakest!.fraction * 100)}%.`
  }
}

export function AttributeDrawer({
  attributeId,
  period,
  onClose,
  onOpenCapability,
  onOpenLineage,
}: {
  attributeId: string
  period: Period
  onClose: () => void
  /**
   * Optional, because a caller that has nowhere to send a visitor should not
   * pretend otherwise: without it the capability names render as text rather
   * than as controls that do nothing.
   */
  onOpenCapability?: (capabilityId: string) => void
  /**
   * Opens the chain this datum sits in, end to end, anchored on a lineage node
   * id. Optional for the same reason as the one above.
   */
  onOpenLineage?: (nodeId: string) => void
}) {
  const estate = useEstate()
  /**
   * The drawer carries its own guard rather than trusting the one in App. It
   * is exported, it is rendered from an id that originates in a URL, and a
   * component that throws when its only prop is wrong is a component with a
   * precondition nobody can see from the outside. The caller filtering the id
   * first is belt; this is braces.
   */
  const attribute = findAttribute(attributeId)
  if (attribute === null) {
    return (
      /*
        Not an ObjectDrawer, and deliberately: there is no object here to ask
        the four questions about, and four headings over four statements of
        ignorance would read as an estate that holds this attribute badly
        rather than as an id that names nothing.
      */
      <aside className="drawer" aria-label="Unknown attribute">
        <DrawerHead title="Not in this estate" sub={attributeId} onClose={onClose} />
        <section className="drawer__section">
          <p className="drawer__answer">
            No attribute carries this id. The list beside this panel holds every attribute the estate does have.
          </p>
        </section>
      </aside>
    )
  }

  const term = attribute.orphan ? null : termById(attribute.termId)
  const conflict = term ? estate.conflictForTerm(term.id, period) : null
  const definition = term ? estate.definitionAt(term, period) : null
  const consumers = estate.useCasesForAttribute(attributeId, period)
  const coverage = estate.coverageForAttribute(attributeId, period)
  const basis = estate.availabilityBasis(attributeId, period)
  const build = estate.buildFor(attributeId, period)
  const deviations = estate.deviationsForAttribute(attributeId, period)

  /*
    Named only where the conflict is. Conflict detection is required at the
    place where two consumers turn out to read one term differently, and at no
    other place — an attribute nobody disagrees about that still carried the
    marker would be claiming a capability it has no use for, which is the
    failure the four constants used to make four times over on every attribute
    in the estate.
  */
  const conflictDetection = capabilityAt(touchpoints, 'attribute-drawer:conflict')


  return (
    <ObjectDrawer
      title={attribute.name}
      sub={
        <>
          {DOMAIN_LABELS[attribute.domain]}
          {attribute.derived && ' · derived'}
          {attribute.cde && ' · critical data element'}
        </>
      }
      touchpoints={touchpoints}
      onClose={onClose}
      onOpenCapability={onOpenCapability}
      answers={{
        /* ---------------------------------------------------- WHAT IT MEANS */
        meaning: {
          place: 'attribute-drawer:meaning',
          body: (
            <>
              {term === null ? (
                <p className="drawer__definition" data-testid="definition">
                  It sits in the store with <strong>no lexicon term</strong> against it. Nobody has defined what it
                  means, so there is nothing to check a report against and nothing to disagree with.
                </p>
              ) : definition === null ? (
                /*
                  The drawer used to fall back to the term's first version for
                  any earlier period, so at January 2022 it printed the
                  definition of a term first requested in 2025 as though it had
                  held then. A period switch that answers for a concept the
                  estate had not heard of is worse than one that does not move
                  at all.
                */
                <p className="drawer__definition" data-testid="definition">
                  This term <strong>did not exist yet</strong> at {periodLabel(period)}. It was first requested in{' '}
                  {recordDateLabel(term.requestedAt)}, so as at {periodLabel(period)} there is no definition to state — and
                  nothing downstream of one either.
                </p>
              ) : (
                <>
                  <p className="drawer__definition" data-testid="definition">
                    {definition}
                  </p>
                  <p className="drawer__meta">Basis · {term.basis}</p>
                </>
              )}

              {/*
                The tier travels with the consumer. A reader who meets AnaCredit
                here and sees it marked established, next to eight neighbours
                marked assumed, has been handed the one figure they can go and
                check for themselves — and told, in the same breath, which of
                the others are estimates. A blanket line elsewhere saying
                everything is invented flattens exactly that distinction and
                spends the anchor for nothing.
              */}
              {consumers.length > 0 && (
                <div className="drawer__meta" data-testid="consumers">
                  <p>
                    Asked for by {consumers.length} consumer{consumers.length === 1 ? '' : 's'}, each carrying the
                    provenance of its own figures
                  </p>
                  <ul className="consumers">
                    {consumers.map((useCaseId) => {
                      const useCase = estate.useCaseById(useCaseId, period)

                      return (
                        <li key={useCaseId}>
                          {useCase.name}{' '}
                          <span className={`tag tag--tier tag--tier-${useCase.provenance}`} data-testid="consumer-tier">
                            {PROVENANCE_LABELS[useCase.provenance]}
                          </span>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              )}

              {conflict && (
                <div className="callout" data-testid="conflict">
                  <p className="callout__lead">
                    {conflict.deviations.length + 1} definitions on one term, diverging since{' '}
                    {periodLabel(conflict.since)}.
                  </p>
                  <ul className="callout__list">
                    {conflict.deviations.map((deviation) => (
                      <li key={deviation.useCaseId}>
                        <strong>{useCaseById(deviation.useCaseId).name}</strong> — {deviation.deviation}
                      </li>
                    ))}
                  </ul>
                  <p className="callout__note">
                    Each of these is defensible on its own. Together, the two reports will not reconcile — and nothing
                    today says so until someone tries to tie the figures out. What would notice it is the same agent
                    that proposes the term above: proposing a term and noticing that two reports have been reading one
                    differently are the same comparison against a different set, so neither can be built without the
                    other.
                  </p>
                  {/*
                    Named without a way through, which is the one place in this
                    environment that is deliberate. The agent that would notice
                    this is the same agent named under the answer above, and
                    that footer is already a control. A second button with the
                    same name in the same section would give the panel two
                    doors into one drawer and read as two capabilities — which
                    is precisely the reading this fold exists to prevent. The
                    sentence explaining that sits in the note above rather than
                    here, because this line is set as a small-caps label and a
                    sentence in it would be forty words of capitals.
                  */}
                  <p className="callout__requires">
                    <span>Requires · </span>
                    <CapabilityName capabilityId={conflictDetection.id} name={conflictDetection.name} />
                  </p>
                </div>
              )}
            </>
          ),
        },

        /* ---------------------------------------------- WHERE IT COMES FROM */
        sourcing: {
          place: 'attribute-drawer:sourcing',
          body: (
            <>
              <p className="drawer__answer">{estate.availabilityLabel(basis.degree)}</p>

              {/*
                The answer and the table it comes from sit one above the other,
                so they have to survive being read together. They did not:
                "Have it" used to appear over a row of percentages that plainly
                refuted it, because the degree came from an average. It comes
                from the weakest entity now, and this line names which entity
                that was — and which entities were left out of the judgement and
                why. An answer that quietly skipped two of six entities would be
                the same defect wearing a different statistic.
              */}
              <p className="drawer__meta" data-testid="availability-basis">
                {basisLine(basis, estate.MEANINGFUL_PRESENCE, period)}
                {basis.reason === 'weakest-entity' &&
                  basis.onboarding.length > 0 &&
                  ` ${basis.onboarding
                    .map(
                      (row) => `${row.entityName} (${row.historyMonths} ${row.historyMonths === 1 ? 'month' : 'months'})`,
                    )
                    .join(' and ')} ${basis.onboarding.length === 1 ? 'is' : 'are'} still onboarding and ${
                    basis.onboarding.length === 1 ? 'is' : 'are'
                  } not judged on yet — their figures below are migration figures, not steady-state ones.`}
              </p>

              {coverage.length === 0 ? (
                <p className="drawer__meta">No entity delivers anything as at {periodLabel(period)}.</p>
              ) : (
                <>
                  {/*
                    WHAT THE PER-CENT SIGN IS OVER.

                    Read by somebody who was in none of the conversations that
                    built this, the column was a number between 60 and 99 with
                    a per-cent sign and no statement of what it was a share of.
                    Records, months, entities and attributes would each have
                    been a different claim, and two of them would have made the
                    seven-degree answer directly above the table read as
                    nonsense.

                    It sits here rather than on the column header two screens
                    up, because the landing screen was deliberately cut back to
                    a table rather than an essay — and this is where a reader
                    who cares about the number has already clicked to.
                  */}
                  <p className="drawer__meta" data-testid="coverage-denominator">
                    Coverage is the share of the records in scope for that entity in which this attribute actually
                    arrives populated — not the share of entities, and not the share of months.
                  </p>

                  <table className="minitable">
                  <thead>
                    <tr>
                      <th scope="col">Entity</th>
                      <th scope="col" className="table__num">
                        Coverage
                      </th>
                      <th scope="col" className="table__num">
                        History
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {coverage.map((row) => {
                      const onboarding = basis.onboarding.some((candidate) => candidate.entityId === row.entityId)

                      return (
                        <tr key={row.entityId}>
                          <td>
                            {row.entityName}
                            {onboarding && <span className="table__sub">onboarding</span>}
                          </td>
                          <td className="table__num">{Math.round(row.fraction * 100)}%</td>
                          <td className="table__num">
                            {row.historyMonths} {row.historyMonths === 1 ? 'month' : 'months'}
                          </td>
                        </tr>
                      )
                      })}
                    </tbody>
                  </table>
                </>
              )}
            </>
          ),
        },

        /* ------------------------------------------------- HOW IT IS BUILT */
        build: {
          /*
            THE FOOTER STAYS ON WHETHER OR NOT THE CHAIN IS DOCUMENTED, AND
            THAT IS NOT AN INCONSISTENCY WITH THE TRANSFORMATION DRAWER.

            There, the section *is* the step's own description: a documented
            step has one, nothing is missing at that place, and a marker would
            claim a need the screen has already met. Here the question is what
            the whole chain does to *this datum* — and a run of job
            descriptions, even a complete one, does not answer it. Reading an
            existing transformation and saying in business terms what it makes
            of the data is the lineage Q&A agent, and it is missing at this
            place whether or not every job on the way has a line of prose
            against it.

            It comes off entirely where no product publishes the attribute.
            There is no transformation there to read, so a marker would be
            claiming a need on the strength of an absence — which is the one
            thing that makes every other declared place worth less, and which
            the register drawer refuses on exactly the same grounds.
          */
          place: build.product === null ? undefined : 'attribute-drawer:build',
          body:
            /*
              This said "written to the data product" without ever naming one,
              because none was modelled. They are now, so the sentence has been
              replaced rather than reworded: it prints the product that
              publishes this attribute and the chain that builds it, drawn by
              the same component the product drawer uses from the same
              function — which is what makes the two screens unable to disagree
              about one attribute.
            */
            build.product === null ? (
              <p className="drawer__answer" data-testid="no-product">
                <strong>No data product publishes it.</strong> {build.absence}
              </p>
            ) : (
              <>
                <p className="drawer__answer" data-testid="published-by">
                  Published by <strong>{build.product.name}</strong>, owned by{' '}
                  {DOMAIN_LABELS[build.product.domain]}. As at {periodLabel(period)}: {chainSummary(build.chain)}
                </p>

                <BuildChain chain={build.chain} />

                <p className="drawer__meta" data-testid="downstream">
                  {build.dataSets.length === 0
                    ? 'No consumer data set draws on that product, so nothing downstream of it depends on this attribute being rebuilt.'
                    : `From there it reaches ${build.dataSets
                        .map((set) => set.name)
                        .join(', ')}. Which of the ${estate.consumers(period).length} consumers take it directly out of the product instead is not recorded anywhere.`}
                </p>

                {/*
                  The chain summarised here is three steps of a longer one. The
                  way through to the whole of it belongs in this section rather
                  than under the assurance heading: the question it answers is
                  how the datum got here, and the fourth section answers whether
                  what got here can be trusted.
                */}
                {onOpenLineage !== undefined && (
                  <button
                    className="button"
                    type="button"
                    onClick={() => onOpenLineage(`attribute:${attribute.id}`)}
                  >
                    Follow the chain end to end
                  </button>
                )}
              </>
            ),
        },

        /* ------------------------------------------ TRUST AND PROVABILITY */
        assurance: {
          place: 'attribute-drawer:assurance',
          body: (
            <div data-testid="assurance">
              {/*
                THE SECTION THAT SAID THE LEAST, FOR FOUR PLANS.

                It answered "a control regime applies to it" or "none does", and
                nothing else — one sentence about a flag, in the section the
                whole fourth block exists to fill. It has rules, runs, controls,
                evidence and a chain now, and it says all five through the same
                component the register and product drawers use, over the same
                arithmetic. A visitor holding this open beside the register this
                datum comes from and the product it lands in gets three views of
                one calculation.
              */}
              <Assurance attributeIds={[attribute.id]} period={period} carries="this attribute is" />

              {deviations.length > 0 && (
                <div className="callout" data-testid="deviations">
                  <p className="callout__lead">
                    {deviations.length} {deviations.length === 1 ? 'check has' : 'checks have'} deviated on it in{' '}
                    {periodLabel(period)}.
                  </p>
                  <ul className="callout__list">
                    {deviations.slice(0, 4).map((deviation) => (
                      <li key={`${deviation.ruleId}:${deviation.entityId}`}>
                        <strong>{entityById(deviation.entityId).name}</strong> — {deviation.note}
                        <span className="table__sub">
                          deviating since {periodLabel(deviation.deviatingSince)} ·{' '}
                          {deviation.consumers.length} consumers reached through a data set,{' '}
                          {deviation.takingAnExtract.length} through an extract nobody models
                        </span>
                      </li>
                    ))}
                  </ul>
                  <p className="callout__note">
                    The consumers a data set carries this to and the consumers that asked for it are two different
                    lists, and neither is a subset of the other. An impact analysis run off the requirement register
                    warns the wrong people.
                  </p>
                </div>
              )}
            </div>
          ),
        },
      }}
    />
  )
}
