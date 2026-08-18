import { content } from '../content'
import type { BandRelation, InitiativeId, ProcessStep } from '../content'
import type { OpportunityResponse, SessionState, StepInput } from '../session/types'
import { BusinessCaseSliders } from './BusinessCaseSliders'
import { OpportunityCard } from './OpportunityCard'

interface Props {
  step: ProcessStep
  initiativeId: InitiativeId
  session: SessionState
  onSession: (next: SessionState) => void
}

const BAND_RELATION_LABEL: Record<BandRelation, string> = {
  produces: 'Produces',
  consults: 'Consults',
}

/**
 * A starting FTE for a step with no session input yet: the initiative's baseline
 * spread evenly across its own steps. Two initiatives deliberately carry no
 * baseline — that must stay null, not become a silent zero, because the
 * emptiness is itself the first question to put to that owner.
 */
function deriveStepInput(step: ProcessStep, fteBaseline: number | null, stepCount: number): StepInput {
  return {
    fte: fteBaseline === null ? null : fteBaseline / stepCount,
    timeSplit: step.timeSplit,
    reductions: { reexplaining: 0, checking: 0 },
  }
}

/**
 * What an owner sees when a step is selected, in three layers that must never be
 * mistaken for one another: how the step works today, what it costs, and only
 * then what could change. The order is the point — an owner who recognises his
 * own process and its cost first is in a position to judge an AI proposal; shown
 * opportunities first, he only hears "your job disappears". Controlled — no
 * internal state, every change goes out through onSession and comes back as a
 * new session.
 */
export function StepPanel({ step, initiativeId, session, onSession }: Props) {
  const initiative = content.initiatives.find((i) => i.id === initiativeId)
  const stepInput =
    session.stepInputs[step.number] ??
    deriveStepInput(step, initiative?.fteBaseline ?? null, initiative?.stepNumbers.length ?? 1)

  const opportunities = content.opportunities
    .filter((o) => o.initiativeId === initiativeId && o.stepNumber === step.number)
    .sort((a, b) => a.sequence - b.sequence)

  function handleStepInputChange(next: StepInput) {
    onSession({ ...session, stepInputs: { ...session.stepInputs, [step.number]: next } })
  }

  function handleRespond(response: OpportunityResponse) {
    const exists = session.responses.some((r) => r.opportunityId === response.opportunityId)
    const responses = exists
      ? session.responses.map((r) => (r.opportunityId === response.opportunityId ? response : r))
      : [...session.responses, response]
    onSession({ ...session, responses })
  }

  const todayHeadingId = `abn-step-panel-${step.id}-today`
  const costHeadingId = `abn-step-panel-${step.id}-cost`
  const changeHeadingId = `abn-step-panel-${step.id}-change`

  return (
    <div className="abn-step-panel">
      {/* Layer 1 — how this works today. May be dull; it exists so the owner
          says "yes, that is how it goes" (or "not since last year") before
          anything about AI is on the table. */}
      <section className="abn-step-panel__layer" data-layer="today" aria-labelledby={todayHeadingId}>
        <span className="abn-kicker abn-step-panel__layer-kicker">Layer 1 · Today</span>
        <h2 id={todayHeadingId} className="abn-step-panel__heading">
          How this works today
        </h2>
        <hr className="abn-gold-line" />

        <p className="abn-step-panel__current-work">{step.currentWork}</p>

        {/* All four RACI roles as explicit, labelled fields. Who is responsible
            is the first thing an owner checks when he opens layer one — relying
            on the narrative to name the actor is fragile, since steps 3 and 7
            do not open by naming anyone. */}
        <div className="abn-step-panel__raci">
          <div className="abn-step-panel__raci-item">
            <span className="abn-kicker">Responsible</span>
            <span className="abn-step-panel__raci-value">{step.responsible}</span>
          </div>
          <div className="abn-step-panel__raci-item">
            <span className="abn-kicker">Accountable</span>
            <span className="abn-step-panel__raci-value">{step.accountable}</span>
          </div>
          <div className="abn-step-panel__raci-item">
            <span className="abn-kicker">Reviewed by</span>
            <span className="abn-step-panel__raci-value">{step.reviewer}</span>
          </div>
          <div className="abn-step-panel__raci-item">
            <span className="abn-kicker">Consulted</span>
            <span className="abn-step-panel__raci-value">{step.consulted.join(', ')}</span>
          </div>
        </div>

        {step.bands.length > 0 && (
          <div className="abn-step-panel__bands">
            {step.bands.map(({ band, relation }) => {
              const bandInfo = content.bands.find((b) => b.id === band)
              return (
                <span key={band} className="abn-step-panel__band">
                  {bandInfo?.label ?? band}
                  <span className="abn-pill abn-step-panel__band-pill">{BAND_RELATION_LABEL[relation]}</span>
                </span>
              )
            })}
          </div>
        )}

        <div className="abn-step-panel__attributes">
          {content.attributes.map((attribute) => {
            const entry = attribute.journey.find((j) => j.stepNumber === step.number)
            if (!entry) return null
            return (
              <div key={attribute.id} className="abn-step-panel__attribute">
                <span className="abn-step-panel__attribute-name">{attribute.name}</span>
                <p className="abn-step-panel__attribute-text">{entry.narrative}</p>
              </div>
            )
          })}
        </div>
      </section>

      {/* Layer 2 — what it costs. Only meaningful once the owner has already
          agreed layer 1 is an accurate picture of his own process. */}
      <section className="abn-step-panel__layer" data-layer="cost" aria-labelledby={costHeadingId}>
        <span className="abn-kicker abn-step-panel__layer-kicker">Layer 2 · Cost</span>
        <h2 id={costHeadingId} className="abn-step-panel__heading">
          What it costs
        </h2>
        <hr className="abn-gold-line" />
        <BusinessCaseSliders input={stepInput} onChange={handleStepInputChange} />
      </section>

      {/* Layer 3 — what could change. The last layer, never the first: the
          owner has already recognised the process and seen its cost by the
          time he reaches an opinion about AI. */}
      <section className="abn-step-panel__layer" data-layer="change" aria-labelledby={changeHeadingId}>
        <span className="abn-kicker abn-step-panel__layer-kicker">Layer 3 · What could change</span>
        <h2 id={changeHeadingId} className="abn-step-panel__heading">
          What could change
        </h2>
        <hr className="abn-gold-line" />
        {opportunities.length === 0 ? (
          <p className="abn-step-panel__empty">
            Nothing proposed here yet for this step within this initiative.
          </p>
        ) : (
          <div className="abn-step-panel__opportunities">
            {opportunities.map((opportunity) => (
              <div key={opportunity.id} className="abn-step-panel__opportunity">
                {opportunity.branch === 'if-not-available' && (
                  <span className="abn-step-panel__branch-note">
                    Only on the branch where the prior check found it not available
                  </span>
                )}
                <OpportunityCard
                  opportunity={opportunity}
                  response={session.responses.find((r) => r.opportunityId === opportunity.id) ?? null}
                  onRespond={handleRespond}
                />
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
