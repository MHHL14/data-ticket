import type { ActionAgent, ActionOutcome } from '../model/actions'
import { capabilityById } from '../model/capabilities'

/**
 * THE AGENTS RUNNING, WHERE A PERSON CAN WATCH THEM DO IT.
 *
 * The sharpest thing anybody said about this environment after walking it was
 * that it reads beautifully and does nothing: the agents appeared only as a
 * line of provenance under an answer, so you read who *would* have done the
 * work and never let them do it. That is an encyclopaedia rather than a
 * workbench, and this component is half of the repair.
 *
 * **Not a spinner.** A bar labelled *loading* would be a lie twice over — there
 * is nothing to load, because every figure here is counted from a deterministic
 * generator at the moment it is shown, and a bar tells a visitor nothing about
 * who is answering their question or on what. Each agent is named, says which
 * registers it is reading while it reads them, and then says what it came back
 * with. That difference is the whole of what makes this read as agentic rather
 * than as a form that submitted.
 *
 * **And it is announced, not only drawn.** The list sits in a live region, so a
 * visitor who cannot see the sequence still learns that four agents ran, which
 * registers each one read, and what each returned. An animation nobody can hear
 * is a spinner with better manners, and this environment's whole argument is
 * that the reasoning is inspectable — which cannot be true only for people who
 * can see it.
 *
 * **An agent that found nothing says so, in the run.** It is the same rule the
 * blocks below follow: an absence is an answer, and an agent that quietly did
 * not appear would leave a visitor counting three where the question promised
 * four.
 */
export function AgentRun({
  agents,
  outcome,
  done,
}: {
  agents: readonly ActionAgent[]
  outcome: ActionOutcome
  /** How many of them have reported. The rest are still reading. */
  done: number
}) {
  const working = done < agents.length

  return (
    <section className="agentrun" data-testid="action-stage-agents" aria-labelledby="agentrun-title">
      <h2 className="agentrun__title" id="agentrun-title">
        {agents.length} {agents.length === 1 ? 'agent is' : 'agents are'} working on this
      </h2>
      <p className="agentrun__lead">
        Each one is named, and each says which registers it is reading before it says what it found. Nothing here is
        fetched and no model is called — the reasoning is prepared and the working is shown, which is what makes it
        something you can argue with.
      </p>

      {/*
        One live region for the whole run rather than one per agent. A region
        per step would announce four separate things that each read as the
        whole answer; one region that grows reads as a sequence, which is what
        it is.
      */}
      <div className="agentrun__live" role="status" aria-live="polite">
        <ol className="agentrun__steps">
          {agents.map((agent, index) => {
            const finished = index < done
            const capability = capabilityById(agent.capabilityId)
            const answer = outcome[agent.capabilityId]

            return (
              <li
                className="agentrun__step"
                key={agent.capabilityId}
                data-testid={`agent-step-${agent.capabilityId}`}
                data-state={finished ? 'done' : 'reading'}
              >
                <span className="agentrun__name">{capability.name}</span>
                <span className="agentrun__reads">
                  {finished ? 'read' : 'reading'} {agent.reads}
                </span>
                <span className="agentrun__found">
                  {finished ? (
                    <>
                      <span className="agentrun__arrow" aria-hidden="true">
                        →{' '}
                      </span>
                      {answer === undefined ? 'nothing to report' : answer.found}
                    </>
                  ) : (
                    `${agent.doing}…`
                  )}
                </span>
              </li>
            )
          })}
        </ol>
      </div>

      {!working && (
        <p className="agentrun__note">
          Every one of these is a capability that does not exist today —{' '}
          {agents.map((agent) => capabilityById(agent.capabilityId).name).join(' · ')}. What ran is arithmetic over a
          synthetic estate, arranged the way those agents would arrange it, so that the shape of the answer can be
          argued about before anybody has paid for the agent that would produce it.
        </p>
      )}
    </section>
  )
}
