import { render, screen, within, cleanup } from '@testing-library/react'
import type { ReactElement } from 'react'
import { DRAWER_QUESTIONS } from '../ui/ObjectDrawer'
import { AttributeDrawer } from './AttributeDrawer'
import { SourceDrawer } from './SourceDrawer'
import { EntityDrawer } from './EntityDrawer'
import { DataProductDrawer } from './DataProductDrawer'
import { TransformationDrawer } from './TransformationDrawer'
import { RuleDrawer } from './RuleDrawer'
import { ControlDrawer } from './ControlDrawer'
import { attributes } from '../model/attributes'
import { sources } from '../model/sources'
import { entities } from '../model/entities'
import { dataProducts } from '../model/dataProducts'
import { transformations } from '../model/transformations'
import { dqRules } from '../model/dqRules'
import { controls } from '../model/controls'
import type { Period } from '../model/periods'

/**
 * EVERY OBJECT ANSWERS ALL FOUR QUESTIONS. ALL OF THEM. EVERY ONE.
 *
 * This is the promise the environment makes on the way in and the one it is
 * easiest to break by accident: read one drawer and you can read every drawer,
 * and nothing ever runs out of questions. It survives being made about the
 * dozen objects somebody happens to click during a rehearsal, and it is broken
 * by the two hundredth attribute nobody has ever opened — which, in a room, is
 * the one somebody picks, because they pick the one they care about.
 *
 * So this is an audit rather than a sample. Every attribute, every register,
 * every delivering entity, every data product, every step, every rule and
 * every control in the estate is opened, and each of the four sections has to
 * carry an answer. **Where the answer is *not known*, it has to say why and
 * what would be needed** — the shape allows that, and it is a real answer here;
 * half the value of this environment is saying "we do not have this" quickly
 * and out loud. What is not allowed is a heading with nothing under it, which
 * makes the same statement while looking like a bug.
 *
 * The floor is deliberately low and deliberately not zero. A section is
 * required to carry a sentence rather than a dash: the failures this catches
 * are a body that renders to nothing when a field is absent, and a section that
 * shrugs. It cannot catch a section that says something true and useless, which
 * is why the floor is a floor and not the whole of the review.
 */

/** The month everything is at its fullest, and the month the record opens. */
const AT_ITS_FULLEST: Period = '2026-06'
const THE_RECORD_OPENS: Period = '2022-01'

/**
 * Enough to be a sentence. A dash, a bare figure or an empty fragment is not an
 * answer; "one input, the arrears and past-due register, register of record" is
 * a complete one that happens to be short, and the floor has to let it through
 * or it stops measuring what it claims to measure.
 */
const A_SENTENCE = 40

/**
 * A container drawn with nothing in it.
 *
 * **This is the shape the audit actually caught**, and it is worth being
 * precise about rather than reaching for a rule about prose. A data product
 * that did not exist yet rendered a sentence and then an empty `<ol
 * class="chain">` underneath it: a heading, a shrug, and a strip of white —
 * the exact silhouette of a screen that has broken, in a panel whose whole job
 * is to say what is known and what is not.
 *
 * An empty list, an empty table body and an empty definition list are the same
 * failure, so all three are checked.
 *
 * A prose rule was tried first and abandoned. "Does this sentence account for
 * itself" is a question about meaning; a regular expression answers it wrongly
 * in both directions, and it flagged two hundred complete answers because they
 * contained the word "not". A check that cries wolf is a check somebody deletes.
 * What is mechanical is checked mechanically here — blank, and hollow — and the
 * half that is about meaning is read once, by a person, and pinned where it is
 * found: the shrug this audit turned up has its own test in
 * `DataProductDrawer.test.tsx`, naming the sentence that replaced it.
 */
const CONTAINERS = 'ol, ul, table tbody, dl'

/**
 * The four sections of one drawer, as the answer under each heading.
 *
 * The provenance footer is taken off first, and that matters: it names the
 * capability that would produce the answer and the registers it would read,
 * several of which do not exist yet and say so. Left in, every section in the
 * environment would appear to be stating an absence, and the rule below would
 * be measuring the footer rather than the answer.
 */
function sections(): { question: string; text: string; hollow: string[] }[] {
  const panel = screen.getByRole('complementary')

  return DRAWER_QUESTIONS.map(({ question }) => {
    const heading = within(panel).getByRole('heading', { name: question })
    const section = heading.closest('.drawer__section')
    if (section === null) throw new Error(`No section around “${question}”`)

    const answer = section.cloneNode(true) as HTMLElement
    for (const footer of answer.querySelectorAll('.prov')) footer.remove()

    const hollow = [...answer.querySelectorAll(CONTAINERS)]
      .filter((container) => container.children.length === 0)
      .map((container) => container.tagName.toLowerCase())

    return { question, text: (answer.textContent ?? '').replace(question, '').trim(), hollow }
  })
}

/** Opens one drawer, reads its four answers, and leaves nothing behind for the next. */
function answersOf(drawer: ReactElement): { question: string; text: string; hollow: string[] }[] {
  render(drawer)
  const found = sections()
  cleanup()
  return found
}

/**
 * One kind of object: what it is called, everything of that kind in the estate,
 * and how to open one.
 */
const KINDS: readonly {
  kind: string
  ids: readonly string[]
  open: (id: string, period: Period) => ReactElement
}[] = [
  {
    kind: 'attribute',
    ids: attributes.map((attribute) => attribute.id),
    open: (id, period) => <AttributeDrawer attributeId={id} period={period} onClose={() => {}} />,
  },
  {
    kind: 'register',
    ids: sources.map((source) => source.id),
    open: (id, period) => <SourceDrawer sourceId={id} period={period} onClose={() => {}} />,
  },
  {
    kind: 'delivering entity',
    ids: entities.map((entity) => entity.id),
    open: (id, period) => <EntityDrawer entityId={id} period={period} onClose={() => {}} />,
  },
  {
    kind: 'data product',
    ids: dataProducts.map((product) => product.id),
    open: (id, period) => <DataProductDrawer dataProductId={id} period={period} onClose={() => {}} />,
  },
  {
    kind: 'transformation step',
    ids: transformations.map((step) => step.id),
    open: (id, period) => <TransformationDrawer transformationId={id} period={period} onClose={() => {}} />,
  },
  {
    kind: 'quality rule',
    ids: dqRules.map((rule) => rule.id),
    open: (id, period) => <RuleDrawer ruleId={id} period={period} onClose={() => {}} />,
  },
  {
    kind: 'control',
    ids: controls.map((control) => control.id),
    open: (id, period) => <ControlDrawer controlId={id} period={period} onClose={() => {}} />,
  },
]

/**
 * Every section of every object of one kind that fails either rule, named with
 * what it actually said — so a red test says what to fix rather than a count.
 */
function silentSections(
  ids: readonly string[],
  open: (id: string, period: Period) => ReactElement,
  period: Period,
): string[] {
  const found: string[] = []

  for (const id of ids) {
    for (const { question, text, hollow } of answersOf(open(id, period))) {
      if (text.length < A_SENTENCE) {
        found.push(`${id} — “${question}” says ${text === '' ? 'nothing at all' : `only “${text}”`}`)
      }

      for (const container of hollow) {
        found.push(`${id} — “${question}” draws an empty <${container}>`)
      }
    }
  }

  return found
}

describe('the four questions, asked of every object in the estate', () => {
  test.each(KINDS)('every $kind answers all four', ({ ids, open }) => {
    expect(silentSections(ids, open, AT_ITS_FULLEST)).toEqual([])
  }, 120_000)

  /**
   * And at the far edge of the record, which is where the gaps are.
   *
   * June 2026 is the month everything is at its fullest. January 2022 is the
   * month the record opens: four of the six entities had not onboarded, most
   * terms had not been requested, most rules were not in force, and almost
   * nothing had been assured. Every one of those is a section with a real
   * chance of finding nothing to say — and a visitor who moves the period
   * switch to the far left, which is the first thing anybody does with it,
   * lands exactly there.
   */
  test.each(KINDS)('every $kind still answers all four at the opening of the record', ({ ids, open }) => {
    expect(silentSections(ids, open, THE_RECORD_OPENS)).toEqual([])
  }, 120_000)

  /**
   * An id that names nothing is its own state, and it is a state that arrives
   * from a URL — which is typed, truncated, forwarded and hand-edited. Every
   * drawer has to answer it as a panel that says so, not as a crash and not as
   * a blank.
   */
  test.each(KINDS)('an id no $kind carries opens a panel that says so', ({ open }) => {
    render(open('nothing-carries-this-id', AT_ITS_FULLEST))

    const panel = screen.getByRole('complementary')
    expect(panel).toHaveTextContent(/not in this estate/i)
    expect(panel).toHaveTextContent('nothing-carries-this-id')
    expect(within(panel).getByRole('button', { name: 'Close' })).toBeInTheDocument()
    cleanup()
  })
})
