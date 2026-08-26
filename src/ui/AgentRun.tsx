import { capabilityById } from '../model/capabilities'
import { registerById } from '../model/registers'
import type { ActionAgent, ActionOutcome, Handover } from '../model/actions'
import { AgentName } from './icons'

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
 * ─────────────────────────────────────────────────────────────────────────
 * THREE STATES, AND THE THIRD ONE IS THE ARGUMENT
 * ─────────────────────────────────────────────────────────────────────────
 *
 * **Done** — what it read, and what it found. **Working** — what it is reading
 * now, with a bar and a counter. **Waiting** — dimmed, *with the reason it is
 * waiting*.
 *
 * That third state is not decoration and it is the reason this component was
 * rewritten. *"Runs only for what availability cannot answer at home"* is the
 * behaviour that makes the expensive agent affordable: it starts only where the
 * one before it came back short. A chain in which every agent always runs
 * cannot show that, and a greyed-out row with no sentence on it shows it
 * without saying it, which in front of this audience is worse than not showing
 * it at all. So every waiting row carries a reason, and the reason is either
 * the chain's own — *starts when the one before it has finished* — or the
 * agent's declared condition **evaluated against what actually came back**. See
 * `model/chain.ts`; nothing here composes a reason of its own.
 *
 * **And the states are legible without colour.** Each row carries the state as
 * a word beside a mark whose shape says the same thing — a tick in a ring, a
 * turning ring, a dotted ring. The colours on the border are the third
 * expression of it and the one nobody is left depending on. This environment
 * has already been through a pass for exactly this.
 *
 * **And it is announced, not only drawn.** The list sits in a live region, so a
 * visitor who cannot see the sequence still learns that four agents ran, which
 * registers each one read, what each returned, and which one stood down and
 * why. An animation nobody can hear is a spinner with better manners, and this
 * environment's whole argument is that the reasoning is inspectable — which
 * cannot be true only for people who can see it.
 *
 * **What one agent handed the next is on the row that received it.** A chain is
 * a list of agents drawn in order until you can see what passed between them:
 * §6 of the design names, per situation, exactly which fields the next agent
 * picks up, and the count beside those names is read off what actually passed —
 * so a requirement somebody turned down between two agents makes the figure
 * fall. Nothing in this file knows which chain it is drawing.
 */

type StepState = 'done' | 'working' | 'waiting'

/** The state as a word, because the mark beside it may not be the only thing carrying it. */
const STATE_WORD: Record<StepState, string> = { done: 'Done', working: 'Working', waiting: 'Waiting' }

export function AgentRun({
  agents,
  outcome,
  done,
}: {
  agents: readonly ActionAgent[]
  outcome: ActionOutcome
  /** How many of them have taken their turn. The rest have not started. */
  done: number
}) {
  const running = done < agents.length
  /*
    Counted rather than remembered, at the end: an agent that stood down did
    not work on this, and a line saying four agents worked on it while one of
    them visibly did not is the environment disagreeing with its own screen.
  */
  const stoodDown = agents.filter((agent) => outcome[agent.capabilityId]?.waiting !== undefined).length
  const answered = agents.length - stoodDown

  /**
   * EVERY RECORD THIS RUN READS, ONCE, WITH NOTHING COUNTED TWICE.
   *
   * Agents in one chain read overlapping registers — the lexicon and the policy
   * library turn up under nearly all of them — so a roll-call that walked the
   * capabilities in order would name the same record four times and then count
   * fourteen where there are eight. The set is what a reader is being told
   * about, so the set is what is counted.
   */
  const read = [...new Set(agents.flatMap((agent) => capabilityById(agent.capabilityId).reads))].map(registerById)
  const missing = read.filter((register) => register.status === 'to-build')

  return (
    <section className="agentrun" data-testid="action-stage-agents" aria-labelledby="agentrun-title">
      <h2 className="agentrun__title" id="agentrun-title">
        {running
          ? `${agents.length} ${agents.length === 1 ? 'agent is' : 'agents are'} working on this`
          : stoodDown === 0
            ? /*
                AND *IN TURN* IS ONLY TRUE WHERE THERE WAS A TURN TO TAKE.

                The heading was written for a chain of four and read *1 agent
                worked on this, in turn* over every action with a single agent
                in it — including all eleven of the runs the agent list opens,
                each of which is a chain of one. Decided on the count, which the
                shell already has, and not on which action it is drawing.
              */
              `${agents.length} ${agents.length === 1 ? 'agent worked on this' : 'agents worked on this, in turn'}`
            : `${answered} of ${agents.length} agents ran — ${stoodDown} had nothing to do`}
      </h2>
      {/*
        THE ADMISSION, IN ONE LINE, ON SCREEN FROM THE MOMENT THE RUN STARTS.

        This opened with a paragraph saying nothing was fetched and no model was
        called, and closed with a second saying none of these agents exists
        today — about a hundred words making the same admission twice, on all
        eight situations, which is eight readings of something a visitor
        understood the first time. Neither the admission nor its position is
        optional: the paragraphs were.

        It is one line and it is not gated on the run having finished. What is
        not built is not a conclusion the run reaches; it is true before the
        first agent starts, and a reader watching four names light up in
        sequence is exactly the reader who needs to know it.
      */}
      <p className="agentrun__lead" data-testid="agentrun-nothing-is-built">
        {agents.length === 1 ? 'This agent does not exist today' : 'None of these agents exists today'}, and no model
        is called: what runs is arithmetic over a synthetic estate, arranged the way they would arrange it.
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
            const answer = outcome[agent.capabilityId]
            /*
              WHICH OF THE THREE, AND THE ORDER OF THE QUESTIONS MATTERS.

              An agent that will not run is waiting whenever the chain has
              reached it, whether that was one tick ago or ten. An agent the
              chain has not reached is waiting on its turn. Everything else is
              working or done. The condition is evaluated in the model at the
              moment the whole answer is computed — see `runChain` — so nothing
              here decides anything about the work; it decides how far through
              the watching a reader is.
            */
            const reached = index <= done
            const stopped = reached && answer?.waiting !== undefined
            const state: StepState = stopped ? 'waiting' : index < done ? 'done' : index === done ? 'working' : 'waiting'

            return (
              <li
                className="agentrun__step"
                key={agent.capabilityId}
                data-testid={`agent-step-${agent.capabilityId}`}
                data-state={state}
              >
                <span className="agentrun__state">
                  <StepMark state={state} />
                  <span className="agentrun__state-word">{STATE_WORD[state]}</span>
                </span>

                <span className="agentrun__body">
                  <AgentName capabilityId={agent.capabilityId} className="agentrun__name" />

                  {state === 'waiting' ? (
                    <span className="agentrun__why" data-testid={`agent-waiting-${agent.capabilityId}`}>
                      {/*
                        THE REASON, AND IT IS NEVER "PLEASE WAIT".

                        Either the declared condition read against what came
                        back, or — for an agent whose turn simply has not come
                        — the chain's own reason, which is true by construction
                        and so is said here rather than repeated in eight
                        declarations.

                        WHICH OF THE TWO IS DECIDED BY HOW FAR THE CHAIN HAS
                        GOT, AND NOT BY WHAT THE ANSWER HOLDS. The whole outcome
                        is computed the moment the work starts — it is a pure
                        function of the estate, and nothing about it arrives
                        later — so a row three turns away already knows it will
                        stand down and why. Printing that straight away would
                        put the conclusion on the screen before its cause: a
                        visitor would read *availability answered all six at
                        home* while availability was still visibly reading. The
                        sequence is the argument, so an agent whose turn has not
                        come says only that.
                      */}
                      {reached
                        ? answer?.waiting
                        : `Starts when ${capabilityById(agents[index - 1]?.capabilityId ?? agent.capabilityId).name} has finished.`}
                    </span>
                  ) : (
                    <>
                      <span className="agentrun__reads">
                        {state === 'done' ? 'read' : 'reading'} {agent.reads}
                      </span>
                      <span className="agentrun__found">
                        {state === 'done' ? (
                          <>
                            <span className="agentrun__arrow" aria-hidden="true">
                              →{' '}
                            </span>
                            {answer?.found ?? 'nothing to report'}
                          </>
                        ) : (
                          `${agent.doing}…`
                        )}
                      </span>
                    </>
                  )}

                  {/* What the agents before it handed over, on the row that received it. */}
                  {reached &&
                    (agent.takesFrom ?? []).map((from) => {
                      const parcel = outcome[from]?.hands
                      if (parcel === undefined || parcel.items.length === 0) return null

                      return (
                        <span
                          className="agentrun__takes"
                          key={from}
                          data-testid={`agent-takes-${agent.capabilityId}-${from}`}
                        >
                          {took(parcel, capabilityById(from).name)}
                        </span>
                      )
                    })}

                  {/*
                    What it runs only for, where it runs only for something —
                    shown whether or not the condition held, because it is what
                    the agent is *for*. Not repeated on a waiting row: the
                    sentence there already opens with it.
                  */}
                  {answer?.condition !== undefined && state !== 'waiting' && (
                    <span className="agentrun__condition">{answer.condition}</span>
                  )}

                  {/*
                    THE BAR AND THE COUNTER, ON THE ROW THAT IS WORKING.

                    It measures the chain rather than the inside of one agent's
                    reading, and it says so: *2 of 4 agents*. A bar claiming to
                    know how far through its own work an agent was would be the
                    one figure on this screen that came from a timer rather than
                    from the estate.
                  */}
                  {state === 'working' && (
                    <span
                      className="agentrun__progress"
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={agents.length}
                      aria-valuenow={done}
                      aria-valuetext={`${done} of ${agents.length} agents finished`}
                      aria-label="How far through the chain"
                    >
                      <span className="agentrun__bar" aria-hidden="true">
                        <span className="agentrun__bar-fill" style={{ width: `${(done / agents.length) * 100}%` }} />
                      </span>
                      <span className="agentrun__counter">
                        {done} of {agents.length}
                      </span>
                    </span>
                  )}
                </span>
              </li>
            )
          })}
        </ol>
      </div>

      {/*
        AND WHICH OF THE RECORDS THEY READ DO NOT EXIST EITHER — ONCE.

        Every result block below used to print the full list of registers its
        own agent reads and then count how many were still to be built. Three
        dense lines, four times down one page, over lists that largely repeat
        because agents in one chain read overlapping records — which teaches a
        reader to skip the one paragraph on the screen carrying an admission.

        Once, here, under the agents doing the reading. And the missing ones by
        name rather than as a count: "3 of those do not exist today" over
        fourteen names is a figure nobody can check against the thing it counts,
        which on the screen whose whole claim is that the working is shown is
        the worst possible shape for it. Where nothing is missing it is said in
        the positive, because a nought inside a negative is a reader working out
        twice over that everything is there.
      */}
      <p className="agentrun__note" data-testid="agentrun-registers">
        {agents.length === 1 ? 'It reads' : 'Between them they read'} {read.length}{' '}
        {read.length === 1 ? 'register' : 'registers'}
        {missing.length === 0
          ? `, and all of ${read.length === 1 ? 'it exists' : 'them exist'} today.`
          : ` — ${missing.length} of those ${missing.length === 1 ? 'does' : 'do'} not exist today: ${missing
              .map((register) => register.name)
              .join(' · ')}.`}
      </p>
    </section>
  )
}

/**
 * What passed, in a sentence: how many, of what, from whom, carrying what.
 *
 * The count is read off the parcel and never declared — see `Handover` — which
 * is what makes it fall by one when somebody turns a row down between two
 * agents.
 */
function took(parcel: Handover, from: string): string {
  return `Takes ${parcel.items.length} ${parcel.of} from ${from} — ${parcel.carries.join(' · ')}.`
}

/**
 * THE THREE MARKS, WHICH ARE STATES RATHER THAN KINDS OF THING.
 *
 * They live here rather than beside the robot and the star, and that is the
 * whole reason there are three of them here and two of them there. `icons.tsx`
 * marks *what a thing is* — one agent, or a situation in which several work in
 * turn — and it says in as many words that a third mark added to that pair
 * takes the value out of both, because a mark is legible without reading only
 * while there are few enough to learn in one look. A tick, a turning ring and a
 * dotted ring say *how far along this one is*, which is a different question
 * asked of one row at a time, with the state written out beside it in words.
 */
function StepMark({ state }: { state: StepState }) {
  if (state === 'done') {
    return (
      <svg
        className="mark"
        data-mark="done"
        aria-hidden="true"
        width="1em"
        height="1em"
        viewBox="0 0 16 16"
        xmlns="http://www.w3.org/2000/svg"
      >
        <circle cx="8" cy="8" r="6.6" fill="none" stroke="currentColor" strokeWidth="1.4" />
        <path
          d="M4.8 8.3 7 10.5 11.2 5.9"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    )
  }

  if (state === 'working') {
    /*
      A ring with a quarter missing, turned by the stylesheet — and standing
      still where somebody has asked their machine to stop moving things. The
      shape is what carries the state; the turning only says it is happening
      now.
    */
    return (
      <svg
        className="mark mark--turning"
        data-mark="working"
        aria-hidden="true"
        width="1em"
        height="1em"
        viewBox="0 0 16 16"
        xmlns="http://www.w3.org/2000/svg"
      >
        <circle cx="8" cy="8" r="6.6" fill="none" stroke="currentColor" strokeWidth="1.4" opacity="0.35" />
        <path
          d="M8 1.4A6.6 6.6 0 0 1 14.6 8"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    )
  }

  return (
    <svg
      className="mark"
      data-mark="waiting"
      aria-hidden="true"
      width="1em"
      height="1em"
      viewBox="0 0 16 16"
      xmlns="http://www.w3.org/2000/svg"
    >
      <circle
        cx="8"
        cy="8"
        r="6.6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeDasharray="2 2.4"
        strokeLinecap="round"
      />
    </svg>
  )
}
