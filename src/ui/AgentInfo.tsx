import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { capabilityById, missingRegistersFor, whatItCannotDo, whatItWorksFrom } from '../model/capabilities'
import { registerById } from '../model/registers'
import { WRITE_BACK, rungByNumber } from '../model/agentLadder'
import { bankProfileFields } from '../model/bankProfile'
import { situationById, situations } from '../model/situations'
import { situationRunFor } from '../situations'
import type { Field } from '../model/fields'
import { AgentName, SituationName } from './icons'
import { ToBuild } from './ObjectDrawer'

/**
 * WHAT AN AGENT SAYS ABOUT ITSELF, UNDER SIX HEADINGS THAT NEVER CHANGE.
 *
 * A visitor meets twelve agents in this environment and will not read twelve
 * different panels. So the panel is learned once: **what it does · what it
 * reads · what it needs from you, and why · what it hands on · where you decide
 * · what it cannot do**, in that order, on every one of the twelve, whichever
 * of the four places it was opened from. The order is the design's and it is a
 * constant here rather than a prop, for the reason `ObjectDrawer`'s four
 * questions are: a panel that reordered or dropped one would break the promise
 * the first panel makes.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * THE LAST HEADING IS THE POINT OF THE WHOLE THING
 * ─────────────────────────────────────────────────────────────────────────
 *
 * *What it cannot do* is highlighted, may never be empty, and is the boundary
 * of what the agent is allowed to claim. §9 of the design binds the build to a
 * short list of statements — no agent appeals to a requirement that does not
 * exist, criticality is never computed, passing validation is not proof of
 * correctness, and where the rules are silent the environment says so — and
 * those statements are worth nothing floating in a specification. Attached to
 * the agent they belong to, and impossible to leave off, they are the most
 * valuable thing on the screen: they are what a supervisor's own people would
 * otherwise find out by asking.
 *
 * It cannot be left off because it cannot be defaulted. `whatItCannotDo`
 * throws for an agent that has not been given one, so the failure is a screen
 * that will not draw rather than a coloured, highlighted, entirely blank block.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * NOTHING HERE IS WRITTEN HERE
 * ─────────────────────────────────────────────────────────────────────────
 *
 * Every sentence this panel prints is read out of a model: the purpose, the
 * boundary and what an agent works from off `capabilities.ts`; the registers
 * and whether they exist off `registers.ts`; the questions and the one line
 * saying why an agent cannot work without each of them off the field model,
 * which has carried `why` for exactly this heading since the forms were cut;
 * the human decision off the capability and the risk of its rung off the
 * ladder; and who takes the work on next off the chain the situation declares.
 * A component that composed a sentence of its own would be a claim nothing in
 * the model could be held to, on the one screen whose entire subject is what
 * may and may not be claimed.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * A PANEL IS PER AGENT AND ONE OF ITS SIX HEADINGS IS PER SITUATION
 * ─────────────────────────────────────────────────────────────────────────
 *
 * What an agent hands on depends on the chain it is standing in: the lineage
 * agent passes the attribute that fell to the quality generator in one
 * situation, and is the last step with nobody behind it in another. The panel
 * therefore needs to know which situation it was opened inside — and the shell
 * that draws all twenty-three runnable things must not learn which of them it
 * is drawing, which is the most valuable property in this codebase.
 *
 * *What it needs from you* was expected to be the second such heading and turns
 * out not to be. `Needs` sets out why at length: a situation asks for a
 * registered fact exactly when one of its own agents reads it, so narrowing by
 * situation removes nothing. The part that genuinely varies is each situation's
 * own questions, and those carry no declared reader — which is stated there
 * rather than papered over here.
 *
 * So the situation arrives as **context and not as a prop**: `SituationAround`
 * carries one string, the shell publishes the `situationId` its declaration
 * already hands it, and nothing in between — not the chain's lead list, not the
 * progress rows, not the result blocks, not `AgentName` — passes anything down.
 * The shell says *which kind of thing it is drawing*, which it has always said;
 * it does not say which one.
 *
 * **And where there is no situation there is no hole.** The agent list has no
 * chain at all, and a panel opened from it answers across every chain the agent
 * stands in: every registered fact that names it, and one line per situation
 * saying who takes its work on there. That is a longer answer rather than a
 * poorer one, and it is the honest answer to the question actually being asked
 * — *what does this agent do, anywhere*.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * WHY THIS IMPORTS `icons.tsx` WHILE `icons.tsx` IMPORTS THIS
 * ─────────────────────────────────────────────────────────────────────────
 *
 * The two modules refer to each other and that is deliberate. `AgentName` is
 * the single door a catalogue name comes through, so the ⓘ has to be drawn
 * there or it is something every future screen has to remember; and this panel
 * names the agents that take the work on next, so it has to come through the
 * same door. Both sides export hoisted function declarations and neither calls
 * the other while its module is being evaluated, so the cycle is resolved
 * before anything renders. The alternative — a second way of drawing an agent's
 * name, inside the one panel that is about agents — is the worse of the two by
 * a distance.
 */

/**
 * THE SITUATION THE PANEL WAS OPENED INSIDE, OR NOTHING.
 *
 * One string, and it is the whole of what this panel is told about where it is
 * standing. One of the six headings differs by chain — what an agent hands on —
 * and the alternative to a context is a prop threaded from the shell through the
 * chain's lead list, the progress rows and every result block into `AgentName`,
 * which would put the situation into the signature of the one component every
 * catalogue name in the environment comes through, for the benefit of one
 * heading in a panel most of those names never open.
 *
 * **The shell publishes what it is already handed and learns nothing new.**
 * `Runnable.situationId` is the one thing `ui/Action.tsx` is told about the
 * kind of thing it is drawing — it exists so that a situation's title can carry
 * its star — and it says *which kind*, never *which one*. Putting it in a
 * provider adds no branch: there is still nothing anywhere in the shell that
 * knows a set-up from a reconciliation.
 *
 * Null rather than a throw where there is no provider. A panel opened from the
 * agent list, from the architecture drawing or from a screen written next year
 * is opened outside any chain, and that is an ordinary state with an honest
 * answer — see `Needs` and `HandsOn`, which both have one.
 */
const SituationAround = createContext<string | null>(null)

/** Everything drawn inside here is inside this situation. */
export function WithinASituation({ situationId, children }: { situationId?: string; children: ReactNode }) {
  return <SituationAround value={situationId ?? null}>{children}</SituationAround>
}

function useSituationAround(): string | null {
  return useContext(SituationAround)
}

/**
 * The six, in the one order they are ever asked in. An array rather than an
 * object so the order is stated rather than left to key insertion, and exported
 * so that the test asks for the design's own list rather than for a list this
 * component agrees with itself about.
 */
export const AGENT_INFO_HEADINGS = [
  'What it does',
  'What it reads',
  'What it needs from you, and why',
  'What it hands on',
  'Where you decide',
  'What it cannot do',
] as const

/**
 * THE ⓘ, AND THE PANEL BEHIND IT.
 *
 * Rendered by `AgentName` for every agent whose name stands on a screen as a
 * thing, so that reaching the panel is not something a screen has to remember
 * — see `icons.tsx`, which owns that rule.
 *
 * The state is the button's own rather than the application's. A single panel
 * hoisted to the root would need every name in the environment to reach it
 * through a provider, which is exactly the kind of wiring that is missing from
 * one screen a year later; and there is nothing to coordinate, because a modal
 * panel opened from a mark is closed before another can be opened.
 */
export function AgentInfo({ capabilityId }: { capabilityId: string }) {
  const [open, setOpen] = useState(false)
  const opener = useRef<HTMLButtonElement | null>(null)
  const capability = capabilityById(capabilityId)

  return (
    <>
      <button
        className="named__info"
        type="button"
        ref={opener}
        data-testid={`agent-info-${capabilityId}`}
        /*
          THE NAME IS ON THE BUTTON RATHER THAN ON THE MARK INSIDE IT.

          A row of twelve marks all called "Information" is a list of twelve
          identical controls to anybody listening to it, and the one thing that
          would tell them apart — which agent this one is about — is in the text
          beside it, which is precisely what a listener moving between controls
          does not hear. So the button says which agent and what it will answer.
        */
        aria-label={`What ${capability.name} needs, and what it cannot do`}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <InfoMark />
      </button>
      {open && (
        <Panel
          capabilityId={capabilityId}
          onClose={() => {
            setOpen(false)
            /*
              Back to the mark it was opened from. Without this the reader is
              left standing on the document body and the next tab starts again
              at the top bar — the same failure the drawers were fixed for, and
              worse here, because a panel can be opened from a row a long way
              down a list.
            */
            opener.current?.focus()
          }}
        />
      )}
    </>
  )
}

/**
 * THE MARK: A RING WITH A LETTER IN IT, DRAWN AT THE SIZE OF THE TEXT.
 *
 * Hidden from anything computing a name, because the button around it already
 * says what it is and which agent it is about — unlike the robot and the star,
 * which say something the words beside them often do not.
 */
function InfoMark() {
  return (
    <svg
      className="mark"
      data-mark="info"
      aria-hidden="true"
      width="1em"
      height="1em"
      viewBox="0 0 16 16"
      xmlns="http://www.w3.org/2000/svg"
    >
      <circle cx="8" cy="8" r="6.6" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="8" cy="4.6" r="0.95" fill="currentColor" />
      <path d="M8 7.1v4.6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}

/**
 * THE PANEL, WHICH IS A MODAL AND BEHAVES LIKE ONE.
 *
 * The drawers in this environment are deliberately not modal — they sit beside
 * a list and a reader tabs straight off the end of them. This one is: it is a
 * pop-up over whatever the reader was doing, opened from a mark inside a row,
 * and a reader who tabs out of it while it is covering the page has lost the
 * page. So it carries `role="dialog"` with `aria-modal`, takes the focus when
 * it opens, keeps it while it is open, gives it back to the mark when it
 * closes, and closes on escape.
 *
 * **Escape is taken in the capture phase, and that is not a detail.** The
 * application binds escape on the window to close an open drawer, and a panel
 * opened from inside a drawer would otherwise close both at once — the reader
 * presses escape to dismiss a pop-up and loses the screen behind it. A capture
 * listener on the window runs before the bubbling one on the same node, so the
 * topmost thing gets the key, which is what a reader means by it.
 *
 * It is drawn through a portal because it is opened from inside a paragraph, a
 * table heading and a list item, and a dialog nested inside any of those is
 * both invalid markup and something a stacking context can clip in half.
 */
function Panel({ capabilityId, onClose }: { capabilityId: string; onClose: () => void }) {
  const titleId = useId()
  const panel = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    panel.current?.focus()
  }, [])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      onClose()
    }

    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [onClose])

  /**
   * THE FOCUS STAYS INSIDE WHILE THE PANEL IS OVER THE PAGE.
   *
   * The counterpart of the drawers' explicit refusal to trap: this one covers
   * what it was opened from, so a reader who tabs off the end of it is tabbing
   * around a page they cannot see. The reader arrives on the dialog itself, and
   * both directions out of it lead back in — tab to the first control, shift-tab
   * to the last.
   */
  function keepFocusInside(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'Tab') return
    const inside = panel.current
    if (inside === null) return

    const stops = [...inside.querySelectorAll<HTMLElement>('button, [href], input, select, textarea')]
    const first = stops[0]
    const last = stops[stops.length - 1]
    /* Nothing to move between: the panel keeps the focus it already has. */
    if (first === undefined || last === undefined) {
      event.preventDefault()
      inside.focus()
      return
    }

    /*
      The dialog itself is focusable and not tabbable, which is what a reader
      arrives on. It is therefore not one of the stops — putting it in the ring
      let a shift-tab off the first real stop fall straight out of the panel —
      and it is handled as the place both directions start from.
    */
    const at = document.activeElement
    if (at === inside) {
      event.preventDefault()
      ;(event.shiftKey ? last : first).focus()
      return
    }

    if (event.shiftKey && at === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && at === last) {
      event.preventDefault()
      first.focus()
    }
  }

  return createPortal(
    <div className="agentinfo__over" data-testid="agent-info-panel">
      <div
        className="agentinfo"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        ref={panel}
        onKeyDown={keepFocusInside}
      >
        {/*
          A div rather than a `header`, and axe is what settled it. A bare
          `header` is a banner landmark unless it is inside sectioning content,
          and `role="dialog"` is not sectioning content — so the panel announced
          a second banner over a page that already has one. The drawers get away
          with their own `header` because it sits inside an `aside`.
        */}
        <div className="agentinfo__head">
          <h2 className="agentinfo__title" id={titleId}>
            <AgentName capabilityId={capabilityId} bare />
          </h2>
          <button className="button button--quiet" type="button" onClick={onClose}>
            Close
          </button>
        </div>
        <Body capabilityId={capabilityId} />
      </div>
    </div>,
    document.body,
  )
}

/** The six sections, apart from the dialog that frames them: the frame is about focus, this is about content. */
function Body({ capabilityId }: { capabilityId: string }) {
  const capability = capabilityById(capabilityId)
  const situationId = useSituationAround()
  const rung = rungByNumber(capability.rung)

  return (
    <>
      <Section heading={AGENT_INFO_HEADINGS[0]}>
        <p>{capability.purpose}</p>
      </Section>

      <Section heading={AGENT_INFO_HEADINGS[1]}>
        <Reads capabilityId={capabilityId} />
      </Section>

      <Section heading={AGENT_INFO_HEADINGS[2]}>
        <Needs capabilityId={capabilityId} />
      </Section>

      <Section heading={AGENT_INFO_HEADINGS[3]}>
        <HandsOn capabilityId={capabilityId} situationId={situationId} />
      </Section>

      <Section heading={AGENT_INFO_HEADINGS[4]}>
        <p>{capability.humanDecision}</p>
        {/*
          The rung's own sentence about risk, beside the decision it is a risk
          to. A proposal approved without being read is the same as a change
          made without approval, and nothing on that rung can tell the
          difference — which is a statement about *this* decision point rather
          than a general remark about agents.
        */}
        <p className="agentinfo__rung" data-testid="agent-info-rung">
          <strong>{rung.name}</strong> — the risk this rung carries: {rung.risk}
        </p>
      </Section>

      {/*
        Highlighted, and the only section that may never be empty. See
        `whatItCannotDo`, which refuses rather than defaults.
      */}
      <section className="agentinfo__section agentinfo__section--boundary" data-testid="agent-info-cannot">
        <h3 className="agentinfo__heading">{AGENT_INFO_HEADINGS[5]}</h3>
        {whatItCannotDo(capabilityId).map((limit) => (
          <p key={limit}>{limit}</p>
        ))}
        {/*
          AND THE ONE LIMIT NOBODY HAD TO WRITE DOWN.

          Rung six is changing a register on its own authority, and it is empty
          across the whole catalogue by design. Derived off this agent's own
          rung rather than typed onto twelve rows, so that the day something is
          filed at six the sentence stops being printed for it instead of going
          on being said.
        */}
        {capability.rung < WRITE_BACK && (
          <p data-testid="agent-info-write-back">
            And the ladder&rsquo;s last rung — the one that {rungByNumber(WRITE_BACK).what} — is empty across this
            whole catalogue, which is the design rather than a stage it has not reached. Everything below it is
            proposed to somebody who decides.
          </p>
        )}
      </section>
    </>
  )
}

function Section({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <section className="agentinfo__section">
      <h3 className="agentinfo__heading">{heading}</h3>
      {children}
    </section>
  )
}

/**
 * THE REGISTERS, EACH WITH WHETHER IT EXISTS — AND WHERE IT DOES NOT, WHAT ITS
 * ABSENCE COSTS THIS AGENT.
 *
 * §3 asks for the second half in as many words, and the second half is where
 * the value is. A register marked *to build* and left there reads as a note to
 * the programme; the same mark with *the lexicon is prose today, so a term that
 * already exists comes back as a new one* under it is the argument for funding
 * the register, made on the screen of the agent that would have read it.
 *
 * **What a register holds is not printed here, and it was.** Every register
 * carries a plain sentence saying what a person would find in it, and under
 * seven of them that is fourteen lines of grey text between the reader and the
 * two lines that are the point. The names are the bank's own — the lexicon, the
 * DQ rule catalogue, CDE registration — and a reader scanning them is checking
 * a list rather than learning what each one is; where they want that, the
 * architecture drawing is about exactly this. Cutting them leaves the only
 * prose under this heading being the consequence of something missing, which is
 * then impossible to skip.
 */
function Reads({ capabilityId }: { capabilityId: string }) {
  const capability = capabilityById(capabilityId)
  const missing = missingRegistersFor(capabilityId)

  return (
    <ul className="agentinfo__registers" data-testid="agent-info-reads">
      {capability.reads.map((registerId) => {
        const register = registerById(registerId)
        const costs = missing.find((entry) => entry.registerId === registerId)

        return (
          <li key={registerId} data-testid={`agent-info-reads-${registerId}`}>
            <span className="agentinfo__register">
              {register.name}
              {register.status === 'to-build' && <ToBuild />}
            </span>
            {costs !== undefined && (
              <em className="agentinfo__costs" data-testid={`agent-info-costs-${registerId}`}>
                {costs.costs}
              </em>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/**
 * ONE LINE PER QUESTION, SAYING WHY THE AGENT CANNOT WORK WITHOUT THE ANSWER —
 * AND NEVER THAT IT IS ASKED FOR.
 *
 * The sentence is the field's own. `fields.ts` requires every field to carry
 * `why`, one sentence, written for this heading; the forms stopped printing it
 * when the text was cut, on the explicit understanding that this is where it
 * lands. Reading it off the field is what stops one screen explaining a
 * threshold one way and the next explaining it another.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * AND IT IS NOT NARROWED TO THE SITUATION, BECAUSE NARROWING IT WOULD BE
 * THEATRE
 * ─────────────────────────────────────────────────────────────────────────
 *
 * The obvious shape is to show only the facts *this chain* asks for, and it was
 * written that way first. It filters nothing. A situation asks for a registered
 * fact exactly when one of the agents in its chain reads it — that is what
 * `whatOnlyYouKnow` computes — so for an agent standing in that chain the
 * intersection of *what this situation asks* with *what this agent reads* is
 * the agent's own list, every time. A filter that can never remove anything is
 * a claim the screen is making about itself and not about the work.
 *
 * **What genuinely differs by chain is the eight situations' own questions**,
 * and those are the ones this heading cannot reach. §6 answers *who reads it*
 * per field, in prose, and the fields a situation declares carry no reader; the
 * one sentence per agent below is where that reading lives instead. It is a
 * narrower answer than §3 describes and it is honest about being one; making it
 * wider means giving every situation's own fields a declared reader, which is
 * eight files' work and is named rather than half-done here.
 */
function Needs({ capabilityId }: { capabilityId: string }) {
  const mine: readonly Field[] = bankProfileFields.filter((field) => field.readBy.includes(capabilityId))

  return (
    <>
      {mine.length > 0 && (
        <ul className="agentinfo__fields" data-testid="agent-info-needs">
          {mine.map((field) => (
            <li key={field.id} data-testid={`agent-info-needs-${field.id}`}>
              <span className="agentinfo__field">{field.label}</span>
              <span className="agentinfo__why">{field.why}</span>
              {field.warning !== undefined && <em className="agentinfo__warning">{field.warning}</em>}
            </li>
          ))}
        </ul>
      )}
      {/*
        And everything it works from that no field in the model names: the text
        somebody wrote, the version they selected, the parcel the agent before
        it handed over. It is one sentence on the capability rather than a
        second field model, and it is why this heading never reads as though an
        agent needed three dropdowns and nothing else.
      */}
      <p className="agentinfo__works-from" data-testid="agent-info-works-from">
        {whatItWorksFrom(capabilityId)}
      </p>
    </>
  )
}

/**
 * WHO TAKES THE WORK ON NEXT, AND WHAT THEY DO WITH IT.
 *
 * Read off the chain rather than declared twice: an agent hands on to whichever
 * agents declare that they take from it, and what it is taken on *for* is that
 * agent's own line about what it is doing while it works. A second list here
 * saying the same thing would be the place the two came to disagree.
 *
 * Three answers, and each of them is a real one. Inside a chain: the agents
 * that take it on. Inside a chain where it is the last step: nothing takes it
 * on, and what you decide on its findings is what leaves. And outside any
 * chain at all — which is one of the twelve today — no situation runs it, which
 * is a fact about this environment rather than about the agent, and is said
 * plainly rather than drawn as an empty list.
 */
function HandsOn({ capabilityId, situationId }: { capabilityId: string; situationId: string | null }) {
  /*
    THE SITUATION IS ONLY ANSWERED FOR WHERE IT ACTUALLY RUNS THIS AGENT.

    Every name drawn inside a chain today is one of that chain's own agents, so
    the second half of this is unreachable on the screens that exist — and it is
    written all the same, because what it would print otherwise is a falsehood
    rather than a blank: *nothing takes over from it, it is the last step of this
    chain* about an agent that is not in the chain at all. A screen next year
    that names an agent beside a situation it does not belong to gets the honest
    answer instead of the tidy one.
  */
  const runsIt = situationId !== null && situationById(situationId).chain.includes(capabilityId)
  const standsIn = runsIt
    ? [situationId]
    : situations.filter((situation) => situation.chain.includes(capabilityId)).map((situation) => situation.id)

  if (standsIn.length === 0) {
    return (
      <p data-testid="agent-info-hands-on">
        No situation in this environment runs it, so there is no chain here for it to hand anything on to.
      </p>
    )
  }

  return (
    <div data-testid="agent-info-hands-on">
      {standsIn.map((id) => {
        const takers = (situationRunFor(id)?.runs.agents ?? []).filter((agent) =>
          (agent.takesFrom ?? []).includes(capabilityId),
        )

        return (
          <div key={id} className="agentinfo__handover">
            {!runsIt && (
              <p className="agentinfo__in">
                In <SituationName situationId={id} />
              </p>
            )}
            {takers.length === 0 ? (
              <p>
                Nothing takes over from it: it is the last step of this chain, and what you decide on its findings is
                what leaves.
              </p>
            ) : (
              <ul className="agentinfo__takers">
                {takers.map((agent) => (
                  <li key={agent.capabilityId}>
                    <AgentName capabilityId={agent.capabilityId} bare /> takes it on, {agent.doing}.
                  </li>
                ))}
              </ul>
            )}
          </div>
        )
      })}
    </div>
  )
}
