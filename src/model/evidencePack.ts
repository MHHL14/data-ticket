import { controlsAsAt, type ControlRegime } from './controls'
import type { Period } from './periods'

/**
 * IT IS ONE LAYERED PACK, NOT FOUR — AND FOR ONE OF THE THREE AUDIENCES THE
 * WHOLE MODEL IS THE WRONG ONE.
 *
 * Everybody who has assembled evidence has assembled it four times: one pack
 * for internal audit, one for the external auditor, one for model validation,
 * one for the supervisor, each from the same underlying record and each
 * slightly different because a different person put it together on a different
 * afternoon. That is not four packs. It is one pack with layers, and the
 * layering runs one way: **a supervisor's pack contains the other three**,
 * because supervisors draw on internal and external audit reports rather than
 * ignoring them.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * AND A SUPERVISOR ACCEPTS NO ASSEMBLED PACK AT ALL
 * ─────────────────────────────────────────────────────────────────────────
 *
 * This is the sentence the whole situation turns on, and it is the one an
 * environment selling evidence assembly least wants to print. An inspection
 * team is entitled to **read-only access to all relevant systems, databases and
 * files**, and it derives the figure again itself. For that audience *assemble
 * a pack* is not a slow way of doing the right thing; it is the wrong thing.
 * The right one is **being demonstrable on the spot**.
 *
 * So the supervisor's pack carries two layers nobody can hand over. The
 * external auditor's report on the accounts, which is somebody else's document
 * and is not in this estate. And the access itself, which is not a pack in any
 * sense — it is a state the bank is either in or not. Both are declared as
 * layers, both say they are not producible here, and the screen says so where a
 * reader is choosing the audience rather than in a footnote afterwards.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * WHAT LAYERING MEANS FOR THE ROWS, WHICH IS WHERE IT STOPS BEING A CAPTION
 * ─────────────────────────────────────────────────────────────────────────
 *
 * An audience that changed only the wording above the table would be a
 * dropdown. What changes here is **how far into the estate the pack reaches**,
 * and each audience reaches strictly further than the one below it:
 *
 * - **Model validation** reads the model framework. It gets the elements in
 *   scope that the model framework stands a control over, and no others: a
 *   validator asking about a supervisory return's completeness control is
 *   asking about somebody else's framework.
 * - **Internal audit** reads the whole internal control framework, so it gets
 *   every element in scope that anything stands over — the model framework's,
 *   the accounts', the returns'.
 * - **The supervisor** gets all of that **and every remaining element in
 *   scope**, because an inspection team is not reading your framework. It is
 *   reading your systems, and an element nothing stands over is precisely what
 *   it finds there. That is the layering doing real work: the rows the
 *   supervisor's pack has and the internal ones do not are the rows nobody
 *   inside the bank was ever going to be shown.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * SIGN-OFF IS AWARENESS AND IS NOT A DECLARATION
 * ─────────────────────────────────────────────────────────────────────────
 *
 * The framework this all rests on contains no *sign-off*, no *attestation* and
 * no *certification*. What it contains is a management report signed for
 * **awareness of the issues displayed** — which is a much weaker and much more
 * honest thing, and is what the screen must call it. An environment that put
 * *certified by* under a pack would be inventing an assurance nobody gave.
 */

export type Audience = 'supervisor' | 'internal-audit' | 'model-validation'

/** §6.7's own three, in its own order. */
export const AUDIENCES: readonly { id: Audience; label: string }[] = [
  { id: 'supervisor', label: 'The supervisor' },
  { id: 'internal-audit', label: 'Internal audit' },
  { id: 'model-validation', label: 'Model validation' },
]

export function isAudience(id: string): id is Audience {
  return AUDIENCES.some((audience) => audience.id === id)
}

export function audienceLabel(audience: Audience): string {
  return AUDIENCES.find((candidate) => candidate.id === audience)!.label
}

export interface PackLayer {
  id: string
  name: string
  /** What is in it, in the words of the work. */
  holds: string
  /**
   * Whether this estate can produce it at all. Two of the four cannot be, and
   * a layer that quietly appeared in a list of contents without saying so
   * would be the pack claiming to hold a document nobody has.
   */
  producible: boolean
}

/**
 * The four, innermost first. A pack is a prefix of this list, which is what
 * *layered rather than four separate packs* means when it is written down.
 */
export const PACK_LAYERS: readonly PackLayer[] = [
  {
    id: 'model-framework',
    name: 'The model framework’s evidence',
    holds: 'What the model framework requires over each element, what its checks did over the range, and the chain beneath them.',
    producible: true,
  },
  {
    id: 'internal-control-framework',
    name: 'The internal control framework',
    holds: 'Every framework standing over an element in scope, with the issue register and the management report signed for awareness of the issues displayed.',
    producible: true,
  },
  {
    id: 'external-audit',
    name: 'The external auditor’s report on the accounts',
    holds: 'Somebody else’s document, addressed to somebody else. It is part of what a supervisor reads and it is not in this estate — nothing here can produce it, and nothing here should pretend to.',
    producible: false,
  },
  {
    id: 'on-the-spot',
    name: 'Read-only access, and the figure derived again',
    holds: 'The inspection team is entitled to read-only access to all relevant systems, databases and files, and derives the figure itself. This is not a pack and cannot be assembled into one — it is a state the bank is either in or is not.',
    producible: false,
  },
]

const LAYERS_FOR: Record<Audience, number> = {
  'model-validation': 1,
  'internal-audit': 2,
  supervisor: PACK_LAYERS.length,
}

/** The layers this audience's pack contains — a prefix, never a selection. */
export function layersFor(audience: Audience): readonly PackLayer[] {
  return PACK_LAYERS.slice(0, LAYERS_FOR[audience])
}

/**
 * WHICH FRAMEWORKS EACH AUDIENCE IS ACTUALLY READING.
 *
 * It decides two things and both matter. Which elements are in the pack at all
 * — and, on the rows that are, **whose design is being concluded on**. A
 * validator reading a supervisory return's completeness control is reading
 * somebody else's framework, and a design verdict that quietly folded all three
 * frameworks together would hand them a finding they cannot act on and cannot
 * check.
 *
 * The supervisor reads all three, which is not the same as reading none: what
 * makes its pack different is that it also reaches the elements no framework
 * stands over at all, and that is `scopeFor`'s business rather than this one's.
 */
const READS: Record<Audience, readonly ControlRegime[]> = {
  'model-validation': ['model-risk'],
  'internal-audit': ['model-risk', 'financial-reporting', 'regulatory-reporting'],
  supervisor: ['model-risk', 'financial-reporting', 'regulatory-reporting'],
}

export function readsFrameworks(audience: Audience): readonly ControlRegime[] {
  return READS[audience]
}

/**
 * WHICH OF THE ELEMENTS IN SCOPE THIS AUDIENCE'S PACK IS ABOUT.
 *
 * The order the caller asked in is kept, because it is the order the report
 * asks for its data in and re-sorting it here would put the table in an order
 * nobody chose. Nothing outside what was asked about is ever added.
 */
export function scopeFor(audience: Audience, inScope: readonly string[], period: Period): string[] {
  if (audience === 'supervisor') return [...inScope]

  const reads = READS[audience]
  const standing = new Set(
    controlsAsAt(period)
      .filter((control) => reads.includes(control.regime))
      .map((control) => control.attributeId),
  )

  return inScope.filter((attributeId) => standing.has(attributeId))
}

/**
 * The one line above the table that is about who is asking. It is a line and
 * not a paragraph: the argument lives on the rows and in the layer list.
 */
export function saysTo(audience: Audience): string {
  if (audience === 'supervisor') {
    return 'An inspection team accepts no assembled pack: it is entitled to read-only access to all relevant systems, databases and files and derives the figure again itself. What this pack is for is knowing what it will find.'
  }

  if (audience === 'internal-audit') {
    return 'Every framework standing over an element in scope, with its issue register — and the elements nothing stands over are not in it, because they are not in the framework.'
  }

  return 'The model framework only. What the returns and the accounts require over the same elements is another framework’s evidence and is not in this pack.'
}

/**
 * What the signature on the management report actually is.
 *
 * Awareness of the issues displayed, in those words. Nothing here certifies,
 * attests or declares anything — see the head of this file.
 */
export function signOffSays(): { says: string; detail: string } {
  return {
    says: 'signed for awareness of the issues displayed',
    detail:
      'That is what the signature is and it is weaker than it sounds. The framework this rests on contains no such thing as a sign-off, an attestation or a declaration that the figures are right; what it contains is a management report showing the issues, signed to record that the person named has seen them. A screen calling it anything stronger would be inventing an assurance nobody gave.',
  }
}
