import type { ReactNode } from 'react'
import type { Touchpoint } from '../model/types'
import { capabilityById } from '../model/capabilities'
import { registerById } from '../model/registers'

/**
 * Four questions, always the same four, always in the same order: what it
 * means, where it comes from, how it gets built, whether we can trust it and
 * prove it. Four answer patterns rather than fifty screens — and the variation
 * comes entirely from the data behind them, which is why nothing here can run
 * out of questions and why a visitor clicking a row nobody rehearsed does not
 * fall through the floor.
 *
 * **The four headings are not configurable, and that is the whole point.**
 * They are not four labels that happened to suit the first drawer; they are
 * the grammar the entire environment rests on. Every object in the estate —
 * an attribute, a source, a delivering entity, a data product, a rule —
 * answers the same four, so a visitor who has read one drawer can read every
 * drawer, and nobody ever arrives at a screen and finds the questions have
 * changed. A drawer that reordered or dropped one would break the promise the
 * environment makes on its way in, so this file gives no way to do either: the
 * four are a constant here, and every consumer must supply all four answers.
 *
 * **A section with nothing to say says what is not known here, and why.** It
 * never renders an empty block. Half the value of this environment is in
 * saying "we do not have this" quickly and out loud — that is the answer
 * people currently wait six weeks for — and a blank space under a heading
 * makes the same statement while looking like a bug.
 *
 * **Every section ends by naming what produced it**: the capability, the
 * registers that capability reads, and where the person decides. That footer
 * is what turns a demo into an architecture proposal. A capability does not
 * stand on its own — it is only as good as what it can read, and some of what
 * it needs to read does not exist yet, so the registers that would have to be
 * built are marked as such in the same breath as the answer they would have
 * produced. All of it is looked up in the catalogue from the consuming view's
 * own touchpoint declarations, so a marker on screen and a declared touchpoint
 * cannot drift apart: there is only one of them.
 *
 * ---
 *
 * **`CapabilityDrawer` is deliberately not one of these, and must not be
 * "fixed" into one.** A capability is not an object in the estate. It is a
 * thing that would have to be *built* in order for the estate to answer
 * questions about its objects — so the four questions do not apply to it and
 * the answers would be nonsense: a capability does not come from a delivering
 * entity, is not built by a transformation, and carries no control regime. It
 * asks and answers six entirely different questions instead — what it does,
 * where it is needed, what it would cost and return, what it reads and writes
 * back, who owns it, what has to come first — and those are the questions an
 * investment case is made of. Making it share this shape would cost the four
 * questions their meaning, because "always the same four" would stop being
 * true of the things they are about.
 */

/**
 * The four, in the one order they are ever asked in. An array rather than an
 * object, so the order is stated rather than left to key insertion.
 */
export const DRAWER_QUESTIONS = [
  { key: 'meaning', question: 'What it means' },
  { key: 'sourcing', question: 'Where it comes from' },
  { key: 'build', question: 'How it gets built' },
  { key: 'assurance', question: 'Can we trust it, and can we prove it' },
] as const

export type DrawerAnswerKey = (typeof DRAWER_QUESTIONS)[number]['key']

export interface DrawerAnswer {
  /** The answer. Absent — not empty — means this object has no answer here. */
  body?: ReactNode
  /**
   * What is not known here, and why, for when there is no body. A drawer that
   * knows which block would hold the answer should say so; the fallback below
   * is a floor, not a substitute.
   */
  unknown?: ReactNode
  /**
   * The `place` of a touchpoint the consuming view declared. Omitted renders
   * no footer, which is right for an answer that rests on nothing that would
   * have to be built.
   */
  place?: string
}

/**
 * THE MOST IMPORTANT MARKER IN THE ENVIRONMENT, AND THE ONE EASIEST TO MISHEAR.
 *
 * It sits immediately after the name of the thing it qualifies, and it used to
 * say only "to build". On screen that is unambiguous: a pill in its own
 * treatment, separated from the name by an inch of white. Read aloud it is not
 * — the line came out as "the structured lexicon index to build", which is a
 * perfectly plausible name for a register, and a listener had no way to know
 * they had just been told the single most important thing on the screen.
 *
 * Nothing automated finds that. The markup is valid, the text is real, the
 * contrast is fine. It is simply ambiguous, and the only way to discover it is
 * to read the page aloud.
 *
 * So the marker says what it means, in words that cannot be heard as part of a
 * name, and nothing about the drawing changes: the sentence is placed
 * off-screen, next to the two words that are drawn.
 *
 * Exported and used everywhere rather than redefined per view. It was written
 * out four times and inlined three more, which is seven places for the wording
 * to drift — and a marker that says a different thing in the drawer than it
 * says on the architecture drawing is a marker nobody can learn.
 */
export function ToBuild() {
  return (
    <span className="tag tag--build">
      to build<span className="shell__sr-only"> — this does not exist today</span>
    </span>
  )
}

/**
 * The capability declared at one place in a view's own touchpoints.
 *
 * The footers were once module constants — one agent name and a hand-typed
 * register list each, byte-identical for every object in the estate, and wrong
 * in the details as hand-typed lists always eventually are. A footer that says
 * the same thing everywhere is a decoration; a footer that says what *this*
 * answer rests on is an architecture proposal, and the difference is the whole
 * reason the footers exist. So this reads the same declarations the investment
 * counter counts, and a place that is drawn but never declared throws here
 * rather than quietly failing to be counted anywhere.
 */
export function capabilityAt(touchpoints: Touchpoint[], place: string) {
  const touchpoint = touchpoints.find((candidate) => candidate.place === place)
  if (!touchpoint) throw new Error(`Nothing declared at ${place}`)
  return capabilityById(touchpoint.capabilityId)
}

/**
 * The capability's name, and a way through to it.
 *
 * A button only when somebody is listening. A visitor who can go from an answer
 * to the thing that would produce it is the point of naming it at all — but a
 * control that looks pressable and does nothing costs more than plain text
 * would have, in a drawer whose whole argument is that what it says can be
 * checked.
 */
export function CapabilityName({
  capabilityId,
  name,
  onOpenCapability,
}: {
  capabilityId: string
  name: string
  onOpenCapability?: (capabilityId: string) => void
}) {
  if (!onOpenCapability) return <span className="prov__capability">{name}</span>

  return (
    <button
      className="prov__capability prov__capability--link"
      type="button"
      onClick={() => onOpenCapability(capabilityId)}
    >
      {name}
    </button>
  )
}

/**
 * Title, sub-line and the way out.
 *
 * Shared with the not-found panels rather than only with the four-answer
 * drawer, because an id that resolves to nothing still has to close the same
 * way and sit under the same sticky header — and a drawer that looks different
 * when it has bad news reads as a different piece of software.
 */
export function DrawerHead({
  title,
  sub,
  onClose,
}: {
  title: ReactNode
  sub?: ReactNode
  onClose: () => void
}) {
  return (
    <header className="drawer__head">
      <div className="drawer__ident">
        <h2 className="drawer__title">{title}</h2>
        {sub !== undefined && sub !== null && <p className="drawer__sub">{sub}</p>}
      </div>
      <button className="button button--quiet" type="button" onClick={onClose}>
        Close
      </button>
    </header>
  )
}

/**
 * The provenance footer. 'Produced by' sits in its own element rather than
 * running into the capability name, so the claim and the thing claimed stay
 * separable — on screen and to anything reading the page.
 *
 * The registers are a list rather than a comma-separated run, because the "to
 * build" marker has to sit beside the register it qualifies; in a wrapped
 * inline run it lands beside whichever name the line break left it next to,
 * which turns a statement about a prerequisite into a statement about the
 * wrong prerequisite.
 */
function ProducedBy({
  touchpoints,
  place,
  section,
  onOpenCapability,
}: {
  touchpoints: Touchpoint[]
  place: string
  section: DrawerAnswerKey
  onOpenCapability?: (capabilityId: string) => void
}) {
  const capability = capabilityAt(touchpoints, place)

  return (
    <footer className="prov" data-testid={`produced-by-${section}`}>
      <p className="prov__line">
        <span className="prov__label">Produced by · </span>
        <CapabilityName capabilityId={capability.id} name={capability.name} onOpenCapability={onOpenCapability} />
        {capability.status === 'to-build' && <ToBuild />}
      </p>
      <p className="prov__line">
        <span className="prov__label">Reads from</span>
      </p>
      <ul className="prov__registers">
        {capability.reads.map((registerId) => {
          const register = registerById(registerId)

          return (
            <li key={registerId}>
              {register.name}
              {register.status === 'to-build' && <ToBuild />}
            </li>
          )
        })}
      </ul>
      {capability.humanDecision.length > 0 && (
        <p className="prov__line">
          <span className="prov__label">Where the person decides · </span>
          {capability.humanDecision}
        </p>
      )}
    </footer>
  )
}

export function ObjectDrawer({
  title,
  sub,
  label,
  touchpoints,
  answers,
  onClose,
  onOpenCapability,
}: {
  title: string
  sub?: ReactNode
  /**
   * What the panel is called to anything not looking at pixels. Defaults to
   * the title, which is right whenever the title is the object's own name.
   */
  label?: string
  /** The consuming view's own declarations, which the footers are read from. */
  touchpoints: Touchpoint[]
  /**
   * All four, always. There is no way to pass three: an object that cannot
   * answer one of them says what is not known and why, which is an answer.
   */
  answers: Record<DrawerAnswerKey, DrawerAnswer>
  onClose: () => void
  /**
   * Optional, because a caller that has nowhere to send a visitor should not
   * pretend otherwise: without it the capability names render as text rather
   * than as controls that do nothing.
   */
  onOpenCapability?: (capabilityId: string) => void
}) {
  return (
    <aside className="drawer" aria-label={label ?? title}>
      <DrawerHead title={title} sub={sub} onClose={onClose} />

      {DRAWER_QUESTIONS.map(({ key, question }) => {
        const answer = answers[key]

        return (
          <section className="drawer__section" key={key}>
            <h3 className="drawer__question">{question}</h3>

            {answer.body ?? (
              <p className="drawer__answer drawer__answer--unknown" data-testid={`not-known-${key}`}>
                {answer.unknown ?? 'Not known here, and nothing in this environment is modelled that would answer it yet.'}
              </p>
            )}

            {answer.place !== undefined && (
              <ProducedBy
                touchpoints={touchpoints}
                place={answer.place}
                section={key}
                onOpenCapability={onOpenCapability}
              />
            )}
          </section>
        )
      })}
    </aside>
  )
}
