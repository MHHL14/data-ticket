import { useState } from 'react'
import { content } from '../content'
import { AgentScreen } from './AgentScreen'

interface Props {
  /** Null shows the whole chain; a list filters to one initiative's segment. */
  stepNumbers: number[] | null
}

/**
 * The end-to-end flow from spec §8.3 — one chain from step 1 to 7, with the
 * human-in-the-loop moments as visible, named stopping points rather than an
 * implied "and then AI does the rest". Four of the seven steps additionally
 * carry a scripted agent screen (spec §8.3b); this view is what makes the
 * flow doorklikbaar — clickable, not only readable — by letting one be
 * opened inline from its node.
 *
 * Node order always follows the process, 1 through 7, regardless of the
 * order `stepNumbers` lists them in — an owner's segment should read the
 * same left-to-right direction as the process bar above it.
 */
export function FlowView({ stepNumbers }: Props) {
  const [openStepNumber, setOpenStepNumber] = useState<number | null>(null)

  const nodes = content.flow
    .filter((n) => stepNumbers === null || stepNumbers.includes(n.stepNumber))
    .sort((a, b) => a.stepNumber - b.stepNumber)

  return (
    <div className="abn-flow-view">
      {nodes.map((node) => {
        const step = content.steps.find((s) => s.number === node.stepNumber)!
        const agentScreen = content.agentScreens.find((s) => s.stepNumber === node.stepNumber) ?? null
        const isOpen = openStepNumber === node.stepNumber

        const agentNames = node.agentIds
          .map((id) => content.agents.find((a) => a.id === id)?.name)
          .filter((name): name is string => name !== undefined)

        return (
          <article key={node.stepNumber} className="abn-flow-view__node" data-gated={node.humanGate !== null}>
            <div className="abn-flow-view__node-head">
              <span className="abn-kicker">
                Step {step.number} · {step.responsible}
              </span>
              <h3 className="abn-flow-view__node-title">{step.title}</h3>
            </div>

            {step.bands.length > 0 && (
              <div className="abn-flow-view__bands">
                {step.bands.map(({ band, relation }) => {
                  const bandInfo = content.bands.find((b) => b.id === band)
                  return (
                    <span key={band} className="abn-flow-view__band">
                      {bandInfo?.label ?? band}
                      <span className="abn-pill abn-flow-view__band-pill">
                        {relation === 'produces' ? 'Produces' : 'Consults'}
                      </span>
                    </span>
                  )
                })}
              </div>
            )}

            <div className="abn-flow-view__field">
              <span className="abn-kicker">In</span>
              <p className="abn-flow-view__field-text">{node.input}</p>
            </div>

            <div className="abn-flow-view__field abn-flow-view__field--agent">
              <span className="abn-kicker">The agents produce</span>
              <p className="abn-flow-view__field-text">{node.agentOutput}</p>
              {agentNames.length > 0 && <p className="abn-flow-view__agent-names">{agentNames.join(' · ')}</p>}
            </div>

            {node.humanGate !== null && (
              <div className="abn-flow-view__gate">
                <span className="abn-kicker abn-flow-view__gate-kicker">A person decides here</span>
                <p className="abn-flow-view__gate-text">{node.humanGate}</p>
              </div>
            )}

            <div className="abn-flow-view__field">
              <span className="abn-kicker">Out</span>
              <p className="abn-flow-view__field-text">{node.output}</p>
            </div>

            {agentScreen !== null && (
              <div className="abn-flow-view__screen-toggle">
                <button
                  type="button"
                  onClick={() => setOpenStepNumber(isOpen ? null : node.stepNumber)}
                  className="abn-flow-view__screen-btn"
                  aria-expanded={isOpen}
                >
                  {isOpen ? `Close the ${agentScreen.title} screen` : `Open the ${agentScreen.title} screen`}
                </button>
                {isOpen && (
                  <div className="abn-flow-view__screen">
                    <AgentScreen screen={agentScreen} />
                  </div>
                )}
              </div>
            )}
          </article>
        )
      })}
    </div>
  )
}
