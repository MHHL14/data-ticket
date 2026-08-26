import { AgentInfo } from './AgentInfo'
import { capabilityById } from '../model/capabilities'
import { agents } from '../model/agents'
import { situationById } from '../model/situations'

/**
 * TWO MARKS, TWO MEANINGS, EVERYWHERE THE SAME.
 *
 * A **star** marks a situation: several agents working through something in
 * turn, with a person deciding between them. A **robot** marks one agent, on
 * its own. Those are the two ways into this environment and they are
 * structurally different, which is the entire reason there are two rather than
 * one list with a filter on it — and a visitor is meant to tell them apart
 * **at a glance, without reading**.
 *
 * That last clause is the whole specification. The agent picker was rejected
 * three times before this, each time for being too busy, and the marks are
 * what replaced the busyness: two shapes, no third one, no status dots, no
 * colour-coded variants. Anything added here to distinguish a fourth kind of
 * thing takes the value out of the two that are left, because a mark is only
 * legible without reading for as long as there are few enough of them to
 * learn in one look.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * WHERE A MARK BELONGS, AND WHERE IT WOULD BE NOISE
 * ─────────────────────────────────────────────────────────────────────────
 *
 * The design says *everywhere the same, without exception*. The exception-free
 * part is real and is not negotiable — a mark that is on four screens and off
 * the fifth teaches nobody anything. But *everywhere the name occurs* and
 * *everywhere the name is a thing* are different claims, and only the second
 * one is the design's. An agent's name occurs in this codebase as a cell in an
 * exported comma file, as a workbook tab, as part of an `aria-label` written
 * for somebody who cannot see the row, and inside running sentences that say
 * who worked on something. A robot in a spreadsheet cell is a character in a
 * spreadsheet cell. Four robots inside one paragraph is the busyness that got
 * three pickers rejected.
 *
 * So the rule, and it is a rule about shape rather than a list of screens:
 *
 * > **A run of text that is nothing but the name is that thing, standing on
 * > the screen, and carries its mark. A name inside a longer run of text is
 * > prose, and carries nothing.**
 *
 * A reader scans a name that stands alone — it is a row, a step in a chain, a
 * heading, an attribution line, something they are picking between. A reader
 * *reads* a sentence, and the mark's entire job is to be legible without
 * reading, so inside a sentence it has no job to do.
 *
 * `icons.test.tsx` enforces exactly that sentence, over every screen a visitor
 * can reach, by walking text nodes rather than by listing files — so a screen
 * built next year that names an agent in a row of its own fails without
 * anybody having remembered to come back here.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * WHY THE NAME AND THE MARK ARE ONE COMPONENT
 * ─────────────────────────────────────────────────────────────────────────
 *
 * *An agent's name is never rendered without the robot* is a strong claim, and
 * a mark that each screen has to remember to add is a claim that is true until
 * the next screen. So the name and the mark are not two things a caller puts
 * next to each other: `AgentName` is the only way a catalogue name reaches the
 * screen as a thing, and it draws the mark itself. Omitting it is not
 * something a caller can do by forgetting — it is something they would have to
 * do by writing the name out instead, which is the case the sweep in the test
 * catches.
 *
 * **And the preconditions come through it too, although they carry nothing.**
 * Thirteen provenance footers across the two triggers and the two change flows
 * read `Requires · {capabilityAt(…).name}`; seven of them named an agent and
 * six named a register, and the seven were unmarked for as long as the sweep
 * that should have caught them was a hand-written list of addresses. Marking
 * only the seven would have left six lines still interpolating a catalogue
 * name directly — six live examples of the shape the next line gets copied
 * from. So all thirteen go through this component: `isAgent` decides what is
 * drawn beside the name, and *whether the name is drawn through this at all*
 * stops being a judgement anybody has to make at the call site. A register
 * still gets no robot; it simply gets it from the one place that knows.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * AND THE ⓘ COMES THROUGH HERE FOR THE SAME REASON THE ROBOT DOES
 * ─────────────────────────────────────────────────────────────────────────
 *
 * Every agent carries a panel saying what it does, what it reads, what it needs
 * from you and — the part that matters — what it cannot do. §3 puts the ⓘ
 * beside the name *everywhere the name stands*: in a chain, in the agent list,
 * in the progress rows, under every result. That is the same claim the robot
 * makes, and it fails in the same way if each screen has to remember it: four
 * screens carry it, the fifth is written next year, and the one panel that says
 * what an agent may not claim is missing exactly where somebody is reading the
 * agent's answer.
 *
 * So it is drawn here, by default, for every agent — not offered as a prop a
 * caller opts into. A caller can only take it *away*, and the two callers that
 * do are stating a fact about where the name is standing rather than a
 * preference: `bare` for a name already inside somebody else's control, where a
 * nested button is invalid markup; and nothing at all for a name given
 * `onOpenCapability`, which is already a doorway and does not grow a second one
 * beside it. `AgentInfo.test.tsx` asks for the mark on all twelve and for its
 * absence on the seven that are not agents.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * THE MARK KEEPS ITS LABEL EVEN THOUGH IT STANDS BESIDE ITS OWN NAME
 * ─────────────────────────────────────────────────────────────────────────
 *
 * Both marks carry `role="img"` and a one-word label, so every marked control
 * reads as *Agent FRIM & BLDM agent* to anything computing an accessible name.
 * The usual rule says that is wrong: an image beside the text it illustrates
 * is decorative, because the text already carries the meaning, and a
 * decorative image should be hidden rather than announced.
 *
 * **That rule turns on whether the text beside it says the same thing, and
 * here it often does not.** The mark says which of two structurally different
 * kinds this is — one agent, or a situation in which several work in turn.
 * Three of the twelve agents are named in a way that never says *agent* —
 * *Data Quality Generator*, *DQ Monitoring & Anomaly Detection*, *Smart
 * Control Framework* — and **not one of the eight situation titles contains
 * the word situation**. Hide the mark from a listener and the one distinction
 * this whole design exists to draw becomes visible only to people who can see
 * it. `icons.test.tsx` pins exactly that: it renders the names whose own
 * wording is silent about their kind and asks that the kind still arrives.
 *
 * **Labelling only where the mark stands alone would have been labelling
 * nowhere.** The tempting compromise — `aria-hidden` beside the name,
 * labelled when apart from it — has no second case to apply to: a mark reaches
 * the screen only through `AgentName` and `SituationName`, and both of those
 * draw the name. So that rule collapses into "never label", which is the
 * outcome above.
 *
 * The price is a doubled word on the nine agents whose names do carry
 * *agent*, and it is worth paying rather than routing round: a label that
 * appeared on some names and not others would make the accessible name of a
 * row depend on its wording, and a reader listening down a list would have no
 * way to tell a missing mark from a name that happened to read well.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * SIX OF THE NINETEEN ARE NOT AGENTS
 * ─────────────────────────────────────────────────────────────────────────
 *
 * The catalogue holds thirteen use cases and six shared preconditions —
 * registers and orchestration — and one of the thirteen, *one integrated
 * workflow*, is deliberately not something anybody clicks: it is the
 * environment itself. Twelve are agents. `AgentName` takes any capability id
 * and marks only the twelve, reading the set from `model/agents.ts` rather
 * than deciding for itself, so there is one answer to *is this an agent* in
 * the whole codebase. A robot beside a register would be a lie about what a
 * register is, and it would cost the mark its meaning everywhere else at the
 * same time.
 */

/** The set the robot is allowed beside, read from the one place that decides it. */
function isAgent(capabilityId: string): boolean {
  return agents().some((agent) => agent.id === capabilityId)
}

/**
 * THE ROBOT: FOUR STROKES AND TWO DOTS, WHICH IS AS MUCH AS 14 PIXELS HOLDS.
 *
 * An antenna, a head, two eyes and a mouth. Every one of those earns its
 * place: without the antenna a rounded rectangle with a face in it is a
 * television, and without the mouth two dots on a box do not resolve into
 * something looking back at you. A fifth feature — ears, a body, a seam — is a
 * smudge at this size, and a mark that reads as a smudge fails the whole
 * purpose of having a mark.
 *
 * **The eyes are filled shapes over an outlined head, not holes punched
 * through a filled one.** A hole shows whatever is behind it, so a robot drawn
 * that way is two white dots on a white page and two dark dots on a dark one —
 * it changes meaning with wherever it lands, and this mark lands in a table
 * row, on a drawing with a tinted band behind it, and inside a button that
 * inverts on hover. Drawn as solid shapes it survives all three.
 *
 * **Sized in the text's own em rather than in pixels**, because it stands
 * beside 13px status text, 15px body, and a drawer title, and a mark measured
 * in pixels is wrong in two of those three.
 */
export function AgentMark() {
  return (
    <svg
      className="mark"
      data-mark="agent"
      role="img"
      aria-label="Agent"
      width="1em"
      height="1em"
      viewBox="0 0 16 16"
      xmlns="http://www.w3.org/2000/svg"
    >
      <g fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M8 1.4V3.6" />
        <rect x="1.8" y="3.6" width="12.4" height="10.6" rx="3" />
        <path d="M5.9 11.6H10.1" />
      </g>
      <circle cx="5.7" cy="7.9" r="1.45" fill="currentColor" />
      <circle cx="10.3" cy="7.9" r="1.45" fill="currentColor" />
    </svg>
  )
}

/**
 * THE STAR: ONE SHAPE, FILLED.
 *
 * Filled rather than outlined, and that is not a lapse from the robot's
 * treatment but the reason the pair works. Two outlined marks of the same
 * weight are told apart only by reading their shape, which is exactly the
 * reading the marks exist to save; one solid and one open are told apart by
 * their weight, before either shape resolves. It is also the only way a
 * five-pointed star holds together at this size — stroked, the notches between
 * the points close up into a blob at anything under about twenty pixels.
 *
 * A solid shape has no holes in it at all, so the rule the robot's eyes follow
 * is satisfied here by there being nothing to punch through.
 */
export function SituationMark() {
  return (
    <svg
      className="mark"
      data-mark="situation"
      role="img"
      aria-label="Situation"
      width="1em"
      height="1em"
      viewBox="0 0 16 16"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        fill="currentColor"
        d="M8 1.2 9.63 5.66 14.4 5.83 10.65 8.78 11.96 13.4 8 10.75 4.04 13.4 5.35 8.78 1.6 5.83 6.37 5.66Z"
      />
    </svg>
  )
}

/**
 * A CAPABILITY'S NAME, WITH THE ROBOT WHERE THE CAPABILITY IS AN AGENT.
 *
 * The name is interpolated straight into the wrapping element rather than into
 * a span of its own, so that the element's text is the name exactly. That is
 * not tidiness: it is what makes the name a thing a reader picks out rather
 * than a fragment of a longer line, and it is what the sweep in the test
 * recognises. Wrap it and the same string becomes indistinguishable from a
 * name mentioned inside a sentence.
 *
 * **A button only when somebody is listening.** A visitor who can go from an
 * answer to the thing that would produce it is the point of naming it at all —
 * but a control that looks pressable and does nothing costs more than plain
 * text would have, in a drawer whose whole argument is that what it says can
 * be checked. This lived in `ObjectDrawer.tsx` when it was only the provenance
 * footer's; it is here now because it is the one gate every catalogue name
 * comes through.
 *
 * **THERE IS A REAL SPACE BETWEEN THE MARK AND THE NAME, AND IT IS NOT
 * DECORATION.**
 *
 * The gap was a margin in the stylesheet at first, with the two children
 * touching in the markup — on the reasoning that spacing belongs in CSS and
 * that whitespace here is a place a line could break, stranding a mark at the
 * end of one line with its name on the next. It cost the accessible name: a
 * button came out as *AgentFRIM & BLDM agent*, one word, everywhere.
 *
 * So the space is in the markup, where anything computing a name can see it,
 * and the stylesheet adds only the small extra air an icon wants beside a
 * letter. A non-breaking space would fix the wrapping too, and was tried and
 * taken out again: the accessible-name matcher in the test library compares
 * without normalising whitespace, so every `getByRole` against a marked name
 * would have had to spell the character out. Trading a rare stranded mark for
 * an unwritable test is the wrong way round.
 */
export function AgentName({
  capabilityId,
  onOpenCapability,
  className,
  bare,
}: {
  capabilityId: string
  onOpenCapability?: (capabilityId: string) => void
  /** The caller's own styling for the line this name sits on. */
  className?: string
  /**
   * NO ⓘ BESIDE THIS ONE, AND THE TWO REASONS THAT EARN IT.
   *
   * The mark is drawn by default precisely so that reaching an agent's panel
   * is not something a screen has to remember — see above. Two callers cannot
   * have it, and both are facts about where the name is standing rather than
   * preferences:
   *
   * **The name is already inside somebody else's control.** Four screens put
   * a whole row inside a button of their own — the investment list twice, the
   * decisions table, the architecture drawing — and a button inside a button
   * is invalid markup that no browser resolves the way either party intended.
   *
   * **The name is inside the panel itself.** The panel names the agents that
   * take the work on next, and a mark there opens a second panel over the
   * first about an agent the reader has not asked about yet.
   *
   * Where the name is a way through to the capability already — `onOpenCapability`
   * — the mark is dropped without being asked for. A name that is a doorway
   * does not grow a second one beside it, and what is behind that door is the
   * capability's own panel, with what it would cost and who owns it.
   */
  bare?: true
}) {
  const capability = capabilityById(capabilityId)
  const classes = ['named', className].filter((name) => name !== undefined).join(' ')

  if (!onOpenCapability) {
    return (
      <span className={classes}>
        {isAgent(capabilityId) && (
          <>
            <AgentMark />
            {' '}
          </>
        )}
        {capability.name}
        {/*
          THE ⓘ SITS INSIDE THE SAME ELEMENT AS THE NAME, WHICH IS NOT AN
          ACCIDENT OF LAYOUT.

          `icons.test.tsx` asks that the robot be a *sibling* of the text node
          holding the name, because a mark somewhere above it would let a
          register two rows down count as marked. Wrapping the name and the ⓘ
          in an element of their own would put the name one level deeper than
          the robot and quietly break that sweep — and would move the caller's
          own class off the element the name is actually on.
        */}
        {isAgent(capabilityId) && bare !== true && <AgentInfo capabilityId={capabilityId} />}
      </span>
    )
  }

  return (
    <button className={`${classes} named--link`} type="button" onClick={() => onOpenCapability(capabilityId)}>
      {isAgent(capabilityId) && (
        <>
          <AgentMark />
          {' '}
        </>
      )}
      {capability.name}
    </button>
  )
}

/**
 * A SITUATION'S TITLE, WITH THE STAR.
 *
 * The same shape as `AgentName` and for the same reasons, minus the question
 * of whether the thing named is really of this kind: there are eight
 * situations and every one of them is a situation, so there is no set to check
 * against. `situationById` throws on an id the model does not hold, which is
 * the whole of the checking this one needs.
 */
export function SituationName({ situationId }: { situationId: string }) {
  const situation = situationById(situationId)

  return (
    <span className="named">
      <SituationMark />
      {' '}
      {situation.title}
    </span>
  )
}
