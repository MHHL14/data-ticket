import type { ViewState } from '../../routes'
import { NewUseCaseFlow } from './NewUseCaseFlow'
import { DeltaFlow } from './DeltaFlow'
import { SourceChangeFlow } from './SourceChangeFlow'

export { touchpoints } from './changeTouchpoints'

/**
 * THREE WAYS SOMETHING NEW ARRIVES, AND NOTHING ELSE.
 *
 * They are not three screens that happen to sit together. They are the same
 * chain entered at three different points, and the difference between them is
 * the whole of what an estate like this costs to run.
 *
 * **A report somebody wants** runs the chain forwards from nothing, and it is
 * the one everybody pictures — but it is the rarest of the three.
 *
 * **A change to a report that exists** runs the same chain from a point most of
 * the way along it, and it carries the largest volume by a distance. What makes
 * it cheap is everything that does *not* have to be redone, and the reason it is
 * not cheap today is that nobody can say what that is without redoing it.
 *
 * **A change at the source** runs the chain backwards. It starts at the impact
 * and repairs forwards, and it is the one that proves the estate is not a
 * straight line.
 *
 * WHERE THE CHOOSER WENT, AND WHY IT HAD TO.
 *
 * This file used to draw a screen of its own underneath the three: a heading
 * reading *Change*, three doors, the reports raised so far, and the queue. It
 * was written when Change was a way in — a destination you picked before you
 * picked a block — and it has been unreachable since the triggers became
 * actions inside the blocks. `App.tsx` draws this component only where the
 * address carries a `flow=`, and every value a `flow=` can take returns above,
 * so no address anywhere resolved to that screen. It shipped in the bundle and
 * nobody could open it.
 *
 * Unreachable code that ships is worse than absent code, because the next
 * person to read this file has no way to tell the difference between a screen
 * nobody uses and a screen nobody can get to. The three doors are the three
 * onward links under *Derive data requirements*; the queue is the second agent
 * of *Check the approval queue*, where it is counted against its own median;
 * and the reports raised so far are in the consumer list, which is the claim
 * that mattered — a report a visitor raised is indistinguishable from the ten
 * that shipped.
 *
 * What is left is what the address actually reaches: the switch between the
 * three flows.
 */

export function ChangeView({ view, onChange }: { view: ViewState; onChange: (next: ViewState) => void }) {
  if (view.flow === 'delta') return <DeltaFlow view={view} onChange={onChange} />
  if (view.flow === 'source') return <SourceChangeFlow view={view} onChange={onChange} />

  /*
    And the intake for everything else. `flow` is typed to three values and
    `App.tsx` draws this only where one of them is set, so this is the first
    rather than a fallback — but it is written as the last branch so that a
    fourth flow added to the type has to come here and say which it is.
  */
  return <NewUseCaseFlow view={view} onChange={onChange} />
}
