import type { DomainId, Touchpoint } from '../model/types'
import { periodLabel, recordDateLabel, type Period } from '../model/periods'
import { findAttribute } from '../model/attributes'
import { termById, definitionAt } from '../model/terms'
import { useCaseById } from '../model/useCases'
import { PROVENANCE_LABELS } from '../model/provenance'
import { useCasesForAttribute } from '../model/requirements'
import { conflictForTerm } from '../derive/conflicts'
import { coverageForAttribute } from '../derive/coverage'
import {
  availabilityBasis,
  availabilityLabel,
  MEANINGFUL_PRESENCE,
  type AvailabilityBasis,
} from '../derive/availability'

/**
 * Four questions, always the same four, always in the same order: what it
 * means, where it comes from, how it gets built, whether we can trust it and
 * prove it. Four answer patterns rather than fifty screens — and the variation
 * comes entirely from the data behind them, which is why nothing here can run
 * out of questions and why a visitor clicking a row nobody rehearsed does not
 * fall through the floor. A derived critical element with a contested term and
 * a well-covered plain one get the same four headings and read completely
 * differently, because the estate underneath them differs.
 *
 * Every section ends by naming what produced it: the agent, and the registers
 * that agent reads. That line is what turns a demo into an architecture
 * proposal. The agents do not stand on their own — an agent is only as good as
 * what it can read, and some of what it needs to read does not exist yet. So
 * the registers that would have to be built are marked as such, in the same
 * breath as the answer they would have produced. A management team can then
 * see, per answer, exactly what the prerequisite is.
 */

/**
 * What this drawer cannot answer on its own — one per section, which is the
 * same set the `Produced by` footers name at the bottom of each, plus the
 * conflict callout that already says in so many words what it requires.
 *
 * The four sections ask the four blocks' four questions, so their touchpoints
 * carry the four blocks — even though every one of them is drawn inside the
 * Requirements screen. That is the whole reason a capability has no home: the
 * sourcing section belongs to Sourcing whatever screen it is painted on.
 *
 * The build section is declared against the **semantic bridge**, not the
 * transformation proposal, and the difference is not pedantry. This drawer
 * describes a transformation that already exists and cannot say what it does;
 * reading an existing transformation and saying what it means is the semantic
 * bridge, and the spec puts the semantic bridge in this block for exactly
 * that reason. The transformation proposal proposes a *new* transformation for
 * a requirement nothing has been built for yet, and there is nowhere in the
 * environment today where that happens — so it is declared nowhere, and its
 * count of zero is a true statement about how far the environment has got.
 */
export const touchpoints: Touchpoint[] = [
  {
    capabilityId: 'term-attribute-proposal',
    blockId: 'requirements',
    triggerId: 'explore',
    place: 'attribute-drawer:meaning',
    need: 'Which existing term and which existing attribute a request for this should resolve to, and whether neither of them fits.',
  },
  {
    capabilityId: 'structured-lexicon-index',
    blockId: 'requirements',
    triggerId: 'explore',
    place: 'attribute-drawer:definition',
    need: 'The definition that was in force in the month being looked at, and the policy it rests on, without anybody opening a document.',
  },
  {
    capabilityId: 'cross-report-conflict-detection',
    blockId: 'requirements',
    triggerId: 'explore',
    place: 'attribute-drawer:conflict',
    need: 'That two consumers are reading this term differently at all — nothing says so today until somebody tries to tie two reports out.',
  },
  {
    capabilityId: 'availability-readiness',
    blockId: 'sourcing',
    triggerId: 'explore',
    place: 'attribute-drawer:sourcing',
    need: 'Whether what arrives is enough to build on, and which entity that verdict was decided on.',
  },
  {
    capabilityId: 'semantic-bridge',
    blockId: 'integration',
    triggerId: 'explore',
    place: 'attribute-drawer:build',
    need: 'What the calculation behind a computed figure actually does, in words somebody who does not read transformation code can check.',
  },
  {
    capabilityId: 'control-evidence-assembly',
    blockId: 'quality',
    triggerId: 'prove',
    place: 'attribute-drawer:assurance',
    need: 'The evidence that the controls over this element ran, and on what data — put together by hand today, one report at a time.',
  },
]

const DOMAIN_LABELS: Record<DomainId, string> = {
  credits: 'Credits',
  consumer: 'Consumer',
  markets: 'Markets',
  accounting: 'Accounting',
}

interface Register {
  name: string
  toBuild?: boolean
}

interface Producer {
  agent: string
  agentToBuild?: boolean
  registers: Register[]
}

const MEANING: Producer = {
  agent: 'Term & attribute proposal',
  registers: [
    { name: 'FRIM Lexicon' },
    { name: 'BLDM' },
    { name: 'policy and regulation library' },
    { name: 'structured lexicon index', toBuild: true },
  ],
}

const SOURCING: Producer = {
  agent: 'Availability & readiness',
  registers: [{ name: 'source registrations' }, { name: 'the store' }, { name: 'delivery agreements' }],
}

const BUILD: Producer = {
  agent: 'Transformation proposal',
  registers: [{ name: 'BLDM' }, { name: 'existing transformation logic' }],
}

const CONTROL: Producer = {
  agent: 'Control evidence assembly',
  agentToBuild: true,
  registers: [{ name: 'control framework' }, { name: 'CDE registration' }, { name: 'lineage graph' }],
}

function ToBuild() {
  return <span className="tag tag--build">to build</span>
}

/**
 * The provenance footer. 'Produced by' sits in its own element rather than
 * running into the agent name, so the claim and the thing claimed stay
 * separable — on screen and to anything reading the page.
 */
function ProducedBy({ producer }: { producer: Producer }) {
  return (
    <footer className="prov">
      <p className="prov__line">
        <span className="prov__label">Produced by · </span>
        {producer.agent}
        {producer.agentToBuild && <ToBuild />}
      </p>
      <p className="prov__line">
        <span className="prov__label">Reads from · </span>
        {producer.registers.map((register, index) => (
          <span key={register.name} className="prov__register">
            {index > 0 && ', '}
            {register.name}
            {register.toBuild && <ToBuild />}
          </span>
        ))}
      </p>
    </footer>
  )
}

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
function basisLine(basis: AvailabilityBasis): string {
  const scope = basis.steadyState ? 'past a full year of delivery' : 'delivering at this period'
  const settledOnMeaning = 'Settled on the definition, before supply was asked about: '

  switch (basis.reason) {
    case 'no-term':
      return `${settledOnMeaning}nothing in the lexicon says what this is, and the data arrives anyway. That is the one degree nobody goes looking for, because you cannot search for a definition you do not know is missing.`
    case 'term-not-yet-requested':
      return `${settledOnMeaning}as at this period nobody had yet asked for this term, while the data was already being delivered against it.`
    case 'awaiting-approval':
      return `${settledOnMeaning}the term sat in the approval queue at this period, so what this is had not been agreed.`
    case 'conflict':
      return `${settledOnMeaning}the definition is agreed, and more than one consumer reads it differently anyway.`
    case 'not-sourced':
      return 'No source is registered for it. It is modelled and it is agreed, and nothing arrives from anybody — which is why every entity below reads zero: there is no feed here to be incomplete about.'
    case 'nothing-delivered':
      return basis.best === null
        ? 'No entity was delivering at this period, so there is nothing anywhere to extend.'
        : `No entity delivers it meaningfully. The strongest, ${basis.best.entityName}, is at ${Math.round(
            basis.best.fraction * 100,
          )}% — below the ${Math.round(MEANINGFUL_PRESENCE * 100)}% at which a feed is something you can build on.`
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
}: {
  attributeId: string
  period: Period
  onClose: () => void
}) {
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
      <aside className="drawer" aria-label="Unknown attribute">
        <header className="drawer__head">
          <div className="drawer__ident">
            <h2 className="drawer__title">Not in this estate</h2>
            <p className="drawer__sub">{attributeId}</p>
          </div>
          <button className="button button--quiet" type="button" onClick={onClose}>
            Close
          </button>
        </header>
        <section className="drawer__section">
          <p className="drawer__answer">
            No attribute carries this id. The list beside this panel holds every attribute the estate does have.
          </p>
        </section>
      </aside>
    )
  }

  const term = attribute.orphan ? null : termById(attribute.termId)
  const conflict = term ? conflictForTerm(term.id, period) : null
  const definition = term ? definitionAt(term, period) : null
  const consumers = useCasesForAttribute(attributeId, period)
  const coverage = coverageForAttribute(attributeId, period)
  const basis = availabilityBasis(attributeId, period)

  return (
    <aside className="drawer" aria-label={attribute.name}>
      <header className="drawer__head">
        <div className="drawer__ident">
          <h2 className="drawer__title">{attribute.name}</h2>
          <p className="drawer__sub">
            {DOMAIN_LABELS[attribute.domain]}
            {attribute.derived && ' · derived'}
            {attribute.cde && ' · critical data element'}
          </p>
        </div>
        <button className="button button--quiet" type="button" onClick={onClose}>
          Close
        </button>
      </header>

      {/* ------------------------------------------------------ WHAT IT MEANS */}
      <section className="drawer__section">
        <h3 className="drawer__question">What it means</h3>

        {term === null ? (
          <p className="drawer__definition" data-testid="definition">
            It sits in the store with <strong>no lexicon term</strong> against it. Nobody has defined what it means, so
            there is nothing to check a report against and nothing to disagree with.
          </p>
        ) : definition === null ? (
          /*
            The drawer used to fall back to the term's first version for any
            earlier period, so at January 2022 it printed the definition of a
            term first requested in 2025 as though it had held then. A period
            switch that answers for a concept the estate had not heard of is
            worse than one that does not move at all.
          */
          <p className="drawer__definition" data-testid="definition">
            This term <strong>did not exist yet</strong> at {periodLabel(period)}. It was first requested in{' '}
            {recordDateLabel(term.requestedAt)}, so as at this period there is no definition to state — and nothing
            downstream of one either.
          </p>
        ) : (
          <>
            <p className="drawer__definition" data-testid="definition">
              {definition}
            </p>
            <p className="drawer__meta">
              Basis · {term.basis}
            </p>
          </>
        )}

        {/*
          The tier travels with the consumer. A reader who meets AnaCredit
          here and sees it marked established, next to eight neighbours marked
          assumed, has been handed the one figure they can go and check for
          themselves — and told, in the same breath, which of the others are
          estimates. A blanket line elsewhere saying everything is invented
          flattens exactly that distinction and spends the anchor for nothing.
        */}
        {consumers.length > 0 && (
          <div className="drawer__meta" data-testid="consumers">
            <p>
              Asked for by {consumers.length} consumer{consumers.length === 1 ? '' : 's'}, each carrying the provenance
              of its own figures
            </p>
            <ul className="consumers">
              {consumers.map((useCaseId) => {
                const useCase = useCaseById(useCaseId)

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
              {conflict.deviations.length + 1} definitions on one term, diverging since {periodLabel(conflict.since)}.
            </p>
            <ul className="callout__list">
              {conflict.deviations.map((deviation) => (
                <li key={deviation.useCaseId}>
                  <strong>{useCaseById(deviation.useCaseId).name}</strong> — {deviation.deviation}
                </li>
              ))}
            </ul>
            <p className="callout__note">
              Each of these is defensible on its own. Together, the two reports will not reconcile — and nothing today
              says so until someone tries to tie the figures out.
            </p>
            <p className="callout__requires">Requires · cross-report conflict detection</p>
          </div>
        )}

        <ProducedBy producer={MEANING} />
      </section>

      {/* ------------------------------------------------ WHERE IT COMES FROM */}
      <section className="drawer__section">
        <h3 className="drawer__question">Where it comes from</h3>

        <p className="drawer__answer">{availabilityLabel(basis.degree)}</p>

        {/*
          The answer and the table it comes from sit one above the other, so
          they have to survive being read together. They did not: "Have it"
          used to appear over a row of percentages that plainly refuted it,
          because the degree came from an average. It comes from the weakest
          entity now, and this line names which entity that was — and which
          entities were left out of the judgement and why. An answer that
          quietly skipped two of six entities would be the same defect
          wearing a different statistic.
        */}
        <p className="drawer__meta" data-testid="availability-basis">
          {basisLine(basis)}
          {basis.reason === 'weakest-entity' &&
            basis.onboarding.length > 0 &&
            ` ${basis.onboarding
              .map((row) => `${row.entityName} (${row.historyMonths} ${row.historyMonths === 1 ? 'month' : 'months'})`)
              .join(' and ')} ${basis.onboarding.length === 1 ? 'is' : 'are'} still onboarding and ${
              basis.onboarding.length === 1 ? 'is' : 'are'
            } not judged on yet — their figures below are migration figures, not steady-state ones.`}
        </p>

        {coverage.length === 0 ? (
          <p className="drawer__meta">No entity delivers anything at this period.</p>
        ) : (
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
        )}

        <ProducedBy producer={SOURCING} />
      </section>

      {/* --------------------------------------------------- HOW IT IS BUILT */}
      <section className="drawer__section">
        <h3 className="drawer__question">How it gets built</h3>

        <p className="drawer__answer">
          {attribute.derived
            ? 'Computed from other attributes in the integration layer, then written to the data product — so it is never better than the attributes underneath it.'
            : 'Delivered through the standard source feed and written to the data product without transformation.'}
        </p>

        <ProducedBy producer={BUILD} />
      </section>

      {/* -------------------------------------------- TRUST AND PROVABILITY */}
      <section className="drawer__section">
        <h3 className="drawer__question">Can we trust it, and can we prove it</h3>

        <p className="drawer__answer">
          {attribute.cde
            ? 'A critical data element, so a control regime applies to it. The controls run; the evidence that they ran is assembled by hand today, one report at a time.'
            : 'Not a critical data element, so no control regime applies and there is no evidence to assemble.'}
        </p>

        <ProducedBy producer={CONTROL} />
      </section>
    </aside>
  )
}
