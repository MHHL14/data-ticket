import { content } from '../content'
import type { Opportunity, Lever } from '../content'
import type { OpportunityResponse, Verdict } from '../session/types'

interface Props {
  opportunity: Opportunity
  response: OpportunityResponse | null
  onRespond: (response: OpportunityResponse) => void
}

const LEVER_LABEL: Record<Lever, string> = {
  ai: 'AI',
  automation: 'Automation',
  both: 'AI + automation',
}

const VERDICTS: { verdict: Verdict; kicker: string; label: string }[] = [
  { verdict: 'believe', kicker: 'Believe', label: 'I believe in this' },
  { verdict: 'blocked', kicker: 'Blocked', label: 'This cannot work, because…' },
  { verdict: 'conditional', kicker: 'Conditional', label: 'This can work if…' },
]

const NOTE_PLACEHOLDER: Partial<Record<Verdict, string>> = {
  blocked: 'What makes this impossible?',
  conditional: 'What would need to be true?',
}

/**
 * The card an owner reacts to. Always shows what stays with them — that line is a
 * requirement of the environment, not a reassurance — and offers three verdicts,
 * none styled as the default: believing in it, ruling it out with a reason, or
 * making it conditional on something becoming true. Controlled: holds no state of
 * its own, every change goes out through onRespond and comes back as a new response.
 */
export function OpportunityCard({ opportunity, response, onRespond }: Props) {
  const agent = content.agents.find((a) => a.id === opportunity.agentIds[0])
  const verdict = response?.verdict ?? null
  const showNote = verdict === 'blocked' || verdict === 'conditional'

  function selectVerdict(nextVerdict: Verdict) {
    onRespond({
      opportunityId: opportunity.id,
      verdict: nextVerdict,
      note: response?.note ?? '',
      buildSize: response?.buildSize ?? null,
      materialitySize: response?.materialitySize ?? null,
    })
  }

  function changeNote(note: string) {
    if (!response) return
    onRespond({ ...response, note })
  }

  return (
    <article className="abn-opp-card">
      <span className="abn-kicker">
        Step {opportunity.stepNumber}
        {' · '}
        <span aria-label={`Lever: ${LEVER_LABEL[opportunity.lever]}`} className="abn-pill abn-opp-card__lever-pill">
          {LEVER_LABEL[opportunity.lever]}
        </span>
      </span>

      <h3 className="abn-opp-card__title">{opportunity.title}</h3>

      <div className="abn-opp-card__section">
        <span className="abn-kicker">Agent takes over</span>
        <p className="abn-opp-card__text">{opportunity.takesOver}</p>
      </div>

      <div className="abn-opp-card__stays">
        <span className="abn-kicker abn-opp-card__stays-kicker">What stays with you</span>
        <p className="abn-opp-card__stays-text">{opportunity.staysWithYou}</p>
      </div>

      <div className="abn-opp-card__section">
        <span className="abn-kicker">Precondition</span>
        <p className="abn-opp-card__text">{opportunity.precondition}</p>
      </div>

      {agent && (
        <div className="abn-opp-card__estimates">
          <span
            className="abn-pill abn-opp-card__estimate-pill"
            aria-label={`Build effort: ${agent.buildSize}`}
            title={agent.sizeRationale}
          >
            Build {agent.buildSize}
          </span>
          <span
            className="abn-pill abn-opp-card__estimate-pill"
            aria-label={`Value: ${agent.materialitySize}`}
            title={agent.sizeRationale}
          >
            Value {agent.materialitySize}
          </span>
          <span className="abn-opp-card__estimate-note">My estimates — arguable.</span>
        </div>
      )}

      <div className="abn-opp-card__verdicts" role="group" aria-label="Your response">
        {VERDICTS.map(({ verdict: v, kicker, label }) => (
          <button
            key={v}
            type="button"
            data-verdict={v}
            aria-pressed={verdict === v}
            onClick={() => selectVerdict(v)}
            className="abn-opp-card__verdict-btn"
          >
            <span className="abn-opp-card__verdict-kicker">{kicker}</span>
            <span className="abn-opp-card__verdict-label">{label}</span>
          </button>
        ))}
      </div>

      {showNote && verdict && (
        <textarea
          className="abn-opp-card__note"
          value={response?.note ?? ''}
          onChange={(e) => changeNote(e.target.value)}
          placeholder={NOTE_PLACEHOLDER[verdict]}
          rows={2}
        />
      )}
    </article>
  )
}
