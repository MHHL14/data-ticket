import { useState } from 'react'
import { content, AGENT_ROW_ACTIONS } from '../content'
import type { AgentRowAction, AgentScreen as AgentScreenData, AgentScreenRowBase } from '../content'

interface Props {
  screen: AgentScreenData
}

const ACTION_LABEL: Record<AgentRowAction, string> = {
  accept: 'Accept',
  adjust: 'Adjust',
  reject: 'Reject',
}

const BUCKET_LABEL: Record<'matched' | 'element-expression' | 'new-term', string> = {
  matched: 'Matched',
  'element-expression': 'Element expression needed',
  'new-term': 'New term',
}

const CHECK_RESULT_LABEL: Record<string, string> = {
  pass: 'Pass',
  deviation: 'Deviation',
  anomaly: 'Anomaly flagged',
  'not-applicable': 'Not applicable',
}

/**
 * A row's own action state — which of the three human actions this row has
 * been given, if any. Kept local to the component: this is a scripted demo
 * screen the facilitator clicks through live, not something the session
 * persists. What matters for the audience is that the chain visibly waits
 * for one of these three, not that the choice survives a reload.
 */
function useRowActions() {
  const [actions, setActions] = useState<Record<string, AgentRowAction | null>>({})
  function setAction(rowId: string, action: AgentRowAction) {
    setActions((prev) => ({ ...prev, [rowId]: prev[rowId] === action ? null : action }))
  }
  return { actions, setAction }
}

function RowActions({
  rowId,
  chosen,
  onChoose,
}: {
  rowId: string
  chosen: AgentRowAction | null
  onChoose: (action: AgentRowAction) => void
}) {
  return (
    <div className="abn-agent-screen__actions" role="group" aria-label="Your decision on this row">
      {AGENT_ROW_ACTIONS.map((action) => (
        <button
          key={action}
          type="button"
          data-action={action}
          aria-pressed={chosen === action}
          onClick={() => onChoose(action)}
          className="abn-agent-screen__action-btn"
        >
          {ACTION_LABEL[action]}
        </button>
      ))}
    </div>
  )
}

function Uncertainty({ question }: { question: string }) {
  return (
    <div className="abn-agent-screen__uncertainty">
      <span className="abn-kicker abn-agent-screen__uncertainty-kicker">Open question</span>
      <p className="abn-agent-screen__uncertainty-text">{question}</p>
    </div>
  )
}

function Reasoning({ text }: { text: string }) {
  return (
    <div className="abn-agent-screen__reasoning">
      <span className="abn-kicker">Based on</span>
      <p className="abn-agent-screen__reasoning-text">{text}</p>
    </div>
  )
}

/**
 * Wraps every row regardless of screen: the data-testid every row carries so
 * tests (and, not incidentally, a facilitator's eye) can find a specific row's
 * decision controls, the reasoning, the optional open question, and the three
 * actions — always in that order, always present, whatever else the row adds.
 */
function RowShell({
  row,
  chosen,
  onChoose,
  children,
}: {
  row: AgentScreenRowBase
  chosen: AgentRowAction | null
  onChoose: (action: AgentRowAction) => void
  children?: React.ReactNode
}) {
  return (
    <article
      data-testid={`abn-agent-screen-row-${row.id}`}
      className="abn-agent-screen__row"
      data-uncertain={row.uncertainty !== undefined}
    >
      {children}
      <Reasoning text={row.reasoning} />
      {row.uncertainty !== undefined && <Uncertainty question={row.uncertainty} />}
      <RowActions rowId={row.id} chosen={chosen} onChoose={onChoose} />
    </article>
  )
}

/**
 * One of the four scripted agent-simulation screens from spec §8.3b. No model
 * is called — every row below is written data from content/agentScreens.ts.
 * What makes this "clickable, not just readable" is the row-level decision:
 * accept, adjust or reject, the same three actions on every row on every
 * screen, because that is where the chain stops until a person decides.
 */
export function AgentScreen({ screen }: Props) {
  const { actions, setAction } = useRowActions()
  const agentNames = screen.agentIds
    .map((id) => content.agents.find((a) => a.id === id)?.name)
    .filter((name): name is string => name !== undefined)

  return (
    <section className="abn-agent-screen" aria-label={screen.title}>
      <span className="abn-kicker abn-agent-screen__kicker">{screen.kicker}</span>
      <h2 className="abn-agent-screen__title">{screen.title}</h2>
      <hr className="abn-gold-line" />
      <p className="abn-agent-screen__intro">{screen.intro}</p>
      <p className="abn-agent-screen__agents">{agentNames.join(' · ')}</p>

      {screen.id === 'intake' && (
        <div className="abn-agent-screen__portfolio" aria-label="Portfolio picture">
          <span className="abn-kicker">Portfolio picture — AnaCredit</span>
          <dl className="abn-agent-screen__portfolio-grid">
            <div>
              <dt>Data requirements</dt>
              <dd>{screen.portfolio.requirementCount}</dd>
            </div>
            <div>
              <dt>Datasets</dt>
              <dd>{screen.portfolio.datasetCount}</dd>
            </div>
            <div>
              <dt>FRIM term exists</dt>
              <dd>{screen.portfolio.frimExists}</dd>
            </div>
            <div>
              <dt>Element expression needed</dt>
              <dd>{screen.portfolio.elementExpressionNeeded}</dd>
            </div>
            <div>
              <dt>New term</dt>
              <dd>{screen.portfolio.newTerm}</dd>
            </div>
            <div>
              <dt>Critical data elements</dt>
              <dd>{screen.portfolio.criticalDataElements}</dd>
            </div>
            <div>
              <dt>DQ rule already in place</dt>
              <dd>{screen.portfolio.dqRuleInPlace}</dd>
            </div>
          </dl>
        </div>
      )}

      {screen.id === 'mapping' && (
        <div className="abn-agent-screen__portfolio" aria-label="Bucket totals">
          <span className="abn-kicker">88 requirements, split three ways</span>
          <dl className="abn-agent-screen__portfolio-grid">
            <div>
              <dt>Matched</dt>
              <dd>{screen.bucketTotals.matched}</dd>
            </div>
            <div>
              <dt>Element expression needed</dt>
              <dd>{screen.bucketTotals.elementExpression}</dd>
            </div>
            <div>
              <dt>New term</dt>
              <dd>{screen.bucketTotals.newTerm}</dd>
            </div>
          </dl>
        </div>
      )}

      <div className="abn-agent-screen__rows">
        {screen.id === 'intake' &&
          screen.rows.map((row) => (
            <RowShell key={row.id} row={row} chosen={actions[row.id] ?? null} onChoose={(a) => setAction(row.id, a)}>
              <div className="abn-agent-screen__row-head">
                <span className="abn-pill abn-agent-screen__responsible-pill">{row.responsible}</span>
                <h3 className="abn-agent-screen__row-label">{row.label}</h3>
              </div>
              <p className="abn-agent-screen__row-proposal">{row.proposal}</p>
            </RowShell>
          ))}

        {screen.id === 'mapping' &&
          screen.rows.map((row) => (
            <RowShell key={row.id} row={row} chosen={actions[row.id] ?? null} onChoose={(a) => setAction(row.id, a)}>
              <div className="abn-agent-screen__row-head">
                <span className="abn-pill abn-agent-screen__bucket-pill" data-bucket={row.bucket}>
                  {BUCKET_LABEL[row.bucket]}
                </span>
                <span className="abn-agent-screen__row-dataset">{row.dataset}</span>
              </div>
              <h3 className="abn-agent-screen__row-label">{row.label}</h3>
              <p className="abn-agent-screen__row-proposal">{row.proposal}</p>
            </RowShell>
          ))}

        {screen.id === 'sourcing' &&
          screen.rows.map((row) => (
            <RowShell key={row.id} row={row} chosen={actions[row.id] ?? null} onChoose={(a) => setAction(row.id, a)}>
              <h3 className="abn-agent-screen__row-label">{row.label}</h3>
              <p className="abn-agent-screen__row-proposal">{row.proposal}</p>
              {row.contradictingCandidate !== undefined && (
                <div className="abn-agent-screen__contradiction">
                  <span className="abn-kicker abn-agent-screen__contradiction-kicker">Contradicting candidate</span>
                  <p className="abn-agent-screen__contradiction-text">{row.contradictingCandidate}</p>
                </div>
              )}
              <div className="abn-agent-screen__delivery-change">
                <span className="abn-kicker">Draft change to the delivery agreement</span>
                <p className="abn-agent-screen__delivery-change-text">{row.deliveryAgreementChange}</p>
              </div>
            </RowShell>
          ))}

        {screen.id === 'quality' &&
          screen.rows.map((row) => (
            <RowShell key={row.id} row={row} chosen={actions[row.id] ?? null} onChoose={(a) => setAction(row.id, a)}>
              <div className="abn-agent-screen__row-head">
                <h3 className="abn-agent-screen__row-label">{row.entity}</h3>
              </div>
              <p className="abn-agent-screen__row-proposal">{row.proposal}</p>
              <ul className="abn-agent-screen__checks">
                {row.checks.map((check) => (
                  <li key={check.name} className="abn-agent-screen__check" data-result={check.result}>
                    <span className="abn-pill abn-agent-screen__check-pill" data-result={check.result}>
                      {CHECK_RESULT_LABEL[check.result] ?? check.result}
                    </span>
                    <div>
                      <p className="abn-agent-screen__check-name">{check.name}</p>
                      <p className="abn-agent-screen__check-detail">{check.detail}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </RowShell>
          ))}
      </div>
    </section>
  )
}
