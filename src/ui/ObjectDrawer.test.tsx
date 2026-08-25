import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DRAWER_QUESTIONS, ObjectDrawer } from './ObjectDrawer'
import type { Touchpoint } from '../model/types'
import { capabilityById } from '../model/capabilities'
import { registerById } from '../model/registers'

/**
 * The grammar the whole environment rests on, tested on its own now that four
 * blocks will depend on it. The four questions in their fixed order are the
 * promise a visitor is given on the way in — read one drawer and you can read
 * every drawer, and nothing ever runs out of questions — so what these pin is
 * that the shape cannot be talked out of asking all four.
 */

const touchpoints: Touchpoint[] = [
  {
    capabilityId: 'frim-bldm-proposal',
    blockId: 'requirements',
    triggerId: 'explore',
    place: 'test-drawer:meaning',
    need: 'Which existing term a request for this should resolve to.',
  },
  {
    capabilityId: 'availability-readiness',
    blockId: 'sourcing',
    triggerId: 'explore',
    place: 'test-drawer:sourcing',
    need: 'Whether what arrives is enough to build on.',
  },
]

function renderDrawer(overrides: Partial<Parameters<typeof ObjectDrawer>[0]> = {}) {
  return render(
    <ObjectDrawer
      title="Some object"
      sub="Credits · derived"
      touchpoints={touchpoints}
      onClose={() => {}}
      answers={{
        meaning: { body: <p>What it is.</p> },
        sourcing: { body: <p>Where it came from.</p> },
        build: { body: <p>How it was made.</p> },
        assurance: { body: <p>Whether it can be proved.</p> },
      }}
      {...overrides}
    />,
  )
}

describe('ObjectDrawer', () => {
  /**
   * THE FOUR ARE NOT CONFIGURABLE, AND THIS IS WHY THERE IS A TEST FOR IT.
   *
   * Every object in the estate answers the same four in the same order. A
   * drawer that reordered or dropped one would break the promise that nothing
   * runs out of questions — and it would do so quietly, on one screen, months
   * after the promise was made.
   */
  test('asks all four questions, in the one order they are ever asked in', () => {
    const { container } = renderDrawer()
    const headings = [...container.querySelectorAll('.drawer__question')].map((node) => node.textContent)

    expect(headings).toEqual([
      'What it means',
      'Where it comes from',
      'How it gets built',
      'Can we trust it, and can we prove it',
    ])
    expect(headings).toEqual(DRAWER_QUESTIONS.map((entry) => entry.question))
  })

  test('renders one section per question, whatever the object is', () => {
    const { container } = renderDrawer()
    expect(container.querySelectorAll('.drawer__section')).toHaveLength(4)
  })

  test('the answers land under their own headings', () => {
    renderDrawer()
    expect(screen.getByRole('heading', { name: 'What it means' })).toBeInTheDocument()
    expect(screen.getByText('What it is.')).toBeInTheDocument()
    expect(screen.getByText('Whether it can be proved.')).toBeInTheDocument()
  })

  test('names the object, its sub-line and a way out', () => {
    renderDrawer()
    expect(screen.getByRole('heading', { name: 'Some object' })).toBeInTheDocument()
    expect(screen.getByText('Credits · derived')).toBeInTheDocument()
    expect(screen.getByRole('complementary', { name: 'Some object' })).toBeInTheDocument()
  })

  test('a panel whose title is not the object’s name can say what it is instead', () => {
    renderDrawer({ title: 'Not in this estate', label: 'Unknown object' })
    expect(screen.getByRole('complementary', { name: 'Unknown object' })).toBeInTheDocument()
  })

  test('closes', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    renderDrawer({ onClose })

    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalled()
  })

  /**
   * NEVER AN EMPTY BLOCK.
   *
   * "We do not have this" is one of the most valuable answers this environment
   * gives and the one people currently wait six weeks for. A heading over a
   * blank space makes the same statement while looking like a bug, so a
   * section with nothing to say says what is not known here and why.
   */
  test('a section with nothing to say says so rather than rendering blank', () => {
    renderDrawer({
      answers: {
        meaning: { body: <p>What it is.</p> },
        sourcing: { body: <p>Where it came from.</p> },
        build: { unknown: 'The data products are not modelled yet, so nothing here can say which draw on it.' },
        assurance: { body: <p>Whether it can be proved.</p> },
      },
    })

    const stated = screen.getByTestId('not-known-build')
    expect(stated).toHaveTextContent('not modelled yet')
    expect(stated.textContent?.trim().length ?? 0).toBeGreaterThan(0)
  })

  test('a section given neither an answer nor a reason still states that it is not known', () => {
    renderDrawer({
      answers: {
        meaning: { body: <p>What it is.</p> },
        sourcing: {},
        build: { body: <p>How it was made.</p> },
        assurance: { body: <p>Whether it can be proved.</p> },
      },
    })

    expect(screen.getByTestId('not-known-sourcing')).toHaveTextContent(/not known here/i)
  })

  /**
   * The footer is what turns a demo into an architecture proposal, and it is
   * only worth anything if it says what *this* answer rests on. It is read
   * from the same declarations the investment counter counts, so a marker on
   * screen and a declared touchpoint cannot drift apart.
   */
  test('the provenance line names the capability declared at that place', () => {
    renderDrawer({
      answers: {
        meaning: { place: 'test-drawer:meaning', body: <p>What it is.</p> },
        sourcing: { place: 'test-drawer:sourcing', body: <p>Where it came from.</p> },
        build: { body: <p>How it was made.</p> },
        assurance: { body: <p>Whether it can be proved.</p> },
      },
    })

    expect(screen.getByTestId('produced-by-meaning')).toHaveTextContent(capabilityById('frim-bldm-proposal').name)
    expect(screen.getByTestId('produced-by-sourcing')).toHaveTextContent(capabilityById('availability-readiness').name)
  })

  test('the registers named are exactly the ones that capability reads, in its order', () => {
    renderDrawer({
      answers: {
        meaning: { place: 'test-drawer:meaning', body: <p>What it is.</p> },
        sourcing: { body: <p>Where it came from.</p> },
        build: { body: <p>How it was made.</p> },
        assurance: { body: <p>Whether it can be proved.</p> },
      },
    })

    const named = within(screen.getByTestId('produced-by-meaning'))
      .getAllByRole('listitem')
      /* Stripped of the whole marker, which now carries a sentence as well as its two words. */
      .map((item) => item.textContent?.replace(/to build — this does not exist today/, ''))

    expect(named).toEqual(capabilityById('frim-bldm-proposal').reads.map((id) => registerById(id).name))
  })

  /**
   * A capability is only as good as what it can read, and some of what it
   * needs to read does not exist yet. The prerequisite is marked in the same
   * breath as the answer it would have produced.
   */
  test('a register that does not exist yet is marked, and one that does is not', () => {
    renderDrawer({
      answers: {
        meaning: { place: 'test-drawer:meaning', body: <p>What it is.</p> },
        sourcing: { body: <p>Where it came from.</p> },
        build: { body: <p>How it was made.</p> },
        assurance: { body: <p>Whether it can be proved.</p> },
      },
    })
    const footer = screen.getByTestId('produced-by-meaning')

    expect(within(footer).getByText(registerById('structured-lexicon-index').name).closest('li')).toHaveTextContent(
      'to build',
    )
    expect(within(footer).getByText(registerById('lexicon').name).closest('li')).not.toHaveTextContent('to build')
  })

  /**
   * A MARKER A SCREEN READER CANNOT TELL FROM A NAME IS NOT A MARKER.
   *
   * The tag read "to build" and nothing else, sitting immediately after the
   * name of the thing it qualifies. Read aloud, the line came out as "the
   * structured lexicon index to build" — which is a plausible name for a
   * register, and gives a listener no way to know they have just been told the
   * most important thing on the screen: that this does not exist.
   *
   * Nothing automated finds this. The markup is valid, the text is real, the
   * contrast is fine; it is simply ambiguous, and only reading it aloud
   * discovers that. The tag now says what it means in words that cannot be
   * heard as part of a name, without changing what is drawn.
   */
  test('the to-build marker says what it means rather than trailing a name', () => {
    renderDrawer({
      answers: {
        meaning: { place: 'test-drawer:meaning', body: <p>What it is.</p> },
        sourcing: { body: <p>Where it came from.</p> },
        build: { body: <p>How it was made.</p> },
        assurance: { body: <p>Whether it can be proved.</p> },
      },
    })

    const marked = within(screen.getByTestId('produced-by-meaning'))
      .getByText(registerById('structured-lexicon-index').name)
      .closest('li')!

    expect(marked).toHaveTextContent(/to build/)
    expect(marked).toHaveTextContent(/does not exist/i)
  })

  /**
   * And the marker that means nothing is hidden rather than merely quiet. A
   * decorative shape that a screen reader announces is noise in exactly the
   * place the environment is trying hardest to be precise.
   */
  test('a decorative mark is not announced at all', () => {
    const { container } = renderDrawer({
      answers: {
        meaning: { place: 'test-drawer:meaning', body: <p>What it is.</p> },
        sourcing: { body: <p>Where it came from.</p> },
        build: { body: <p>How it was made.</p> },
        assurance: { body: <p>Whether it can be proved.</p> },
      },
    })

    for (const decorative of container.querySelectorAll('.arch__cap-mark, .strip__key, svg.graph__edges')) {
      expect(decorative.getAttribute('aria-hidden')).toBe('true')
    }
  })

  test('a section resting on nothing that has to be built carries no footer', () => {
    renderDrawer()
    expect(screen.queryByTestId('produced-by-meaning')).not.toBeInTheDocument()
  })

  /**
   * A control that looks pressable and does nothing costs more than plain text
   * would have, in a drawer whose whole argument is that what it says can be
   * checked. So the capability is a button only when a caller is listening.
   */
  test('the capability is reachable when somebody is listening, and plain text when nobody is', () => {
    const onOpenCapability = vi.fn()
    const answers = {
      meaning: { place: 'test-drawer:meaning', body: <p>What it is.</p> },
      sourcing: { body: <p>Where it came from.</p> },
      build: { body: <p>How it was made.</p> },
      assurance: { body: <p>Whether it can be proved.</p> },
    }
    /* Named for the robot and then the agent — see `ui/icons.tsx`. */
    const name = `Agent ${capabilityById('frim-bldm-proposal').name}`

    const { rerender } = renderDrawer({ answers })
    expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()

    rerender(
      <ObjectDrawer
        title="Some object"
        touchpoints={touchpoints}
        onClose={() => {}}
        answers={answers}
        onOpenCapability={onOpenCapability}
      />,
    )
    expect(screen.getByRole('button', { name })).toBeInTheDocument()
  })

  test('following the capability reports which one', async () => {
    const user = userEvent.setup()
    const onOpenCapability = vi.fn()
    renderDrawer({
      onOpenCapability,
      answers: {
        meaning: { place: 'test-drawer:meaning', body: <p>What it is.</p> },
        sourcing: { body: <p>Where it came from.</p> },
        build: { body: <p>How it was made.</p> },
        assurance: { body: <p>Whether it can be proved.</p> },
      },
    })

/*
      The robot sits inside the button, so the control is named for the mark and
      then for the agent — see `ui/icons.tsx`. A register in the same position
      carries no mark and is named by its name alone, which is the distinction
      being made rather than an inconsistency.
    */
    await user.click(screen.getByRole('button', { name: `Agent ${capabilityById('frim-bldm-proposal').name}` }))
    expect(onOpenCapability).toHaveBeenCalledWith('frim-bldm-proposal')
  })

  /**
   * A place that is drawn but never declared would be a footer nothing counts,
   * which is the one way this footer can be worse than no footer at all: a
   * claim about an answer that no investment case has ever heard of.
   */
  test('a place drawn without being declared fails loudly rather than quietly', () => {
    expect(() =>
      renderDrawer({
        answers: {
          meaning: { place: 'test-drawer:undeclared', body: <p>What it is.</p> },
          sourcing: { body: <p>Where it came from.</p> },
          build: { body: <p>How it was made.</p> },
          assurance: { body: <p>Whether it can be proved.</p> },
        },
      }),
    ).toThrow(/test-drawer:undeclared/)
  })
})
