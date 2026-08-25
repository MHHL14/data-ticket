import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from '../App'
import { clearUnlock } from '../gate/PasswordGate'
import { AgentMark, AgentName, SituationMark, SituationName } from './icons'
import { agents } from '../model/agents'
import { capabilities, capabilityById } from '../model/capabilities'
import { situations } from '../model/situations'

/**
 * TWO MARKS, TWO MEANINGS, AND THE RULE FOR WHERE EACH ONE BELONGS.
 *
 * A star marks a situation — several agents working through something in turn.
 * A robot marks one agent. The design says *everywhere the same, without
 * exception*, and the exception-free part is the whole value of it: a visitor
 * is meant to tell the two kinds of thing apart **at a glance, without
 * reading**, and a mark that is on four screens and off the fifth teaches
 * nobody anything.
 *
 * **But "everywhere the name occurs" and "everywhere the name is a thing" are
 * different claims, and only the second one is the design's.** An agent's name
 * turns up in this codebase as a CSV cell, as a workbook tab, as part of an
 * `aria-label`, and inside running sentences that list who worked on
 * something. A robot in a spreadsheet cell is a character in a spreadsheet
 * cell. Four robots inside one paragraph is the noise three rejected pickers
 * were rejected for.
 *
 * So the rule, which `icons.tsx` states in its own words and this file
 * enforces:
 *
 * > **A run of text that is nothing but the name is that thing, standing on
 * > the screen, and carries its mark. A name inside a longer run of text is
 * > prose, and carries nothing.**
 *
 * That is a rule about shape rather than a list of files, and the sweep below
 * is written as the rule rather than as a list: it walks every text node in
 * every screen a visitor can reach, and asks for a mark beside exactly those
 * that are a name and nothing else. A screen built next year that names an
 * agent in a row of its own fails this without anybody having remembered to
 * add it here — which is the difference between a claim and a checklist.
 */

const AGENT_NAMES = agents().map((agent) => agent.name)
const SITUATION_TITLES = situations.map((situation) => situation.title)

/** The catalogue entries that are deliberately *not* agents: the six preconditions, and the workflow. */
const NOT_AGENTS = capabilities.filter((capability) => !AGENT_NAMES.includes(capability.name))

describe('the two marks', () => {
  afterEach(cleanup)

  test('an agent carries a robot and a situation carries a star, and they are not the same drawing', () => {
    const { container: robot } = render(<AgentMark />)
    const robotDrawing = robot.innerHTML
    cleanup()
    const { container: star } = render(<SituationMark />)

    expect(robotDrawing).not.toEqual(star.innerHTML)
  })

  /**
   * NEITHER MARK CARRIES ITS MEANING THROUGH COLOUR.
   *
   * This environment has already been through a pass making every state
   * legible without colour, and a pair of marks distinguished by being green
   * and yellow would put that straight back. They are distinguished by being
   * *different shapes* — which is checked above — and they are drawn in
   * whatever colour the text beside them is, so a mark inherits its
   * surroundings instead of asserting anything of its own.
   */
  test.each([
    ['the robot', <AgentMark key="robot" />],
    ['the star', <SituationMark key="star" />],
  ])('%s is drawn in the colour of the text around it and in no other', (_name, mark) => {
    const { container } = render(mark)
    const painted: string[] = []

    for (const element of container.querySelectorAll('*')) {
      for (const attribute of ['fill', 'stroke']) {
        const value = element.getAttribute(attribute)
        if (value !== null) painted.push(value)
      }
    }

    expect(painted.length).toBeGreaterThan(0)
    for (const value of painted) expect(['currentColor', 'none']).toContain(value)
  })

  /**
   * THE EYES ARE DRAWN, NOT PUNCHED OUT.
   *
   * A robot whose eyes are holes in a filled head is two white dots on a white
   * page and two dark dots on a dark one — it changes meaning with whatever it
   * lands on. So the head is an outline and the eyes are filled shapes over
   * it, which is a mark that survives any background it is put on. The claim
   * is asked as *nothing here is knocked through*: no even-odd fill rule, no
   * mask, no clip path — the three ways a hole gets made in SVG.
   */
  test.each([
    ['the robot', <AgentMark key="robot" />],
    ['the star', <SituationMark key="star" />],
  ])('%s is made of solid shapes rather than holes', (_name, mark) => {
    const { container } = render(mark)

    expect(container.querySelector('mask, clipPath')).toBeNull()
    for (const element of container.querySelectorAll('*')) {
      expect(element.getAttribute('fill-rule')).not.toBe('evenodd')
      expect(element.getAttribute('clip-path')).toBeNull()
      expect(element.getAttribute('mask')).toBeNull()
    }
    /* And something is actually filled, or "no holes" would be true of an empty box. */
    expect(container.querySelector('[fill="currentColor"]')).not.toBeNull()
  })

  /**
   * BOTH HAVE AN ACCESSIBLE LABEL, AND IT IS ON THE DRAWING.
   *
   * A listener gets no glance. Half the twelve agents are named in a way that
   * does not say what they are — *Data Quality Generator*, *Smart Control
   * Framework* — and no situation title says it is a situation, so without a
   * label the one distinction this design exists to draw is visible only to
   * people who can see it.
   */
  test('each mark says what it is, to anything that cannot see it', () => {
    render(<AgentMark />)
    expect(screen.getByRole('img', { name: 'Agent' })).toBeInTheDocument()
    cleanup()
    render(<SituationMark />)
    expect(screen.getByRole('img', { name: 'Situation' })).toBeInTheDocument()
  })

  /**
   * The marks sit beside text at 14px and at 15px and inside a page title, and
   * a mark measured in pixels is a mark that is too big in one of those and
   * too small in another. Sized in the text's own em, it is always the height
   * of the letters it stands with.
   */
  test.each([
    ['the robot', <AgentMark key="robot" />],
    ['the star', <SituationMark key="star" />],
  ])('%s is the size of the text it stands beside', (_name, mark) => {
    const { container } = render(mark)
    const svg = container.querySelector('svg')

    expect(svg?.getAttribute('width')).toBe('1em')
    expect(svg?.getAttribute('height')).toBe('1em')
  })
})

describe('the name components', () => {
  afterEach(cleanup)

  test.each(agents().map((agent) => [agent.name, agent.id]))(
    '%s is drawn with the robot',
    (name, id) => {
      render(<AgentName capabilityId={id} />)

      expect(screen.getByText(name)).toBeInTheDocument()
      expect(screen.getByRole('img', { name: 'Agent' })).toBeInTheDocument()
    },
  )

  /**
   * SIX OF THE NINETEEN ARE NOT AGENTS, AND A ROBOT BESIDE ONE WOULD BE A LIE.
   *
   * The registers and the orchestration are shared preconditions — things that
   * have to exist before any agent can work — and *one integrated workflow* is
   * deliberately not something a visitor clicks; it is the environment itself.
   * They are named on the same screens the twelve are named on, most obviously
   * on the list of what has still to be built, and a mark that said "agent"
   * beside a register would make the mark mean nothing at all.
   */
  test.each(NOT_AGENTS.map((capability) => [capability.name, capability.id]))(
    '%s is not an agent, and carries no robot',
    (name, id) => {
      render(<AgentName capabilityId={id} />)

      expect(screen.getByText(name)).toBeInTheDocument()
      expect(screen.queryByRole('img', { name: 'Agent' })).toBeNull()
    },
  )

  test.each(situations.map((situation) => [situation.title, situation.id]))(
    '%s is drawn with the star',
    (title, id) => {
      render(<SituationName situationId={id} />)

      expect(screen.getByText(title)).toBeInTheDocument()
      expect(screen.getByRole('img', { name: 'Situation' })).toBeInTheDocument()
    },
  )
})

/**
 * AND THE CLAIM ITSELF, ASKED OF THE WHOLE ENVIRONMENT RATHER THAN OF THE
 * SCREENS SOMEBODY HAPPENED TO THINK OF.
 *
 * Everything above is about a component in isolation, which proves that the
 * mark can be drawn and not that it always is. This is the part that earns the
 * sentence *an agent name is never rendered without the robot*: every route a
 * visitor can reach, every drawer, and an action run to its results, walked
 * text node by text node.
 */
describe('everywhere the same, without exception', () => {
  beforeEach(() => {
    clearUnlock()
    window.location.hash = ''
    window.localStorage.clear()
  })

  async function open(hash: string) {
    const user = userEvent.setup()
    window.location.hash = hash
    const { container } = render(<App />)
    await user.type(screen.getByLabelText('Password'), 'abn')
    await user.click(screen.getByRole('button', { name: 'Enter' }))
    return { user, container }
  }

  /**
   * WHAT COUNTS AS "THE NAME STANDING ON THE SCREEN".
   *
   * A text node whose whole content, trimmed, is the name. That is the rule
   * from the top of this file expressed as code, and the shape of it is the
   * judgement: a name interpolated on its own into an element is a thing a
   * reader is picking out, and a name inside a sentence is a sentence.
   *
   * It works on text nodes rather than on elements because React renders each
   * interpolation as a node of its own — so `Requires · {name}` is two nodes,
   * the second of which is the name standing alone, while a list joined into
   * one string is a single node that no name equals. The distinction the
   * design wants and the distinction the DOM already makes turn out to be the
   * same distinction.
   *
   * Attributes are not text nodes, which is why `aria-label` and `title` need
   * no exemption written for them: a name inside one is never found here.
   */
  function standingAlone(container: HTMLElement, names: readonly string[]): Text[] {
    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT)
    const found: Text[] = []

    for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
      if (names.includes((node.textContent ?? '').trim())) found.push(node as Text)
    }

    return found
  }

  /**
   * The mark has to be a *sibling* of the name, not merely somewhere above it.
   *
   * Walking up the ancestors and asking whether a mark is anywhere inside
   * would call a register marked because the agent two rows above it is — the
   * false pass that would quietly undo the negative half of this rule. Beside
   * is what the design asks for and beside is what is checked.
   */
  function marked(node: Text, mark: string): boolean {
    const parent = node.parentElement
    if (parent === null) return false
    return [...parent.children].some((child) => child.getAttribute('data-mark') === mark)
  }

  function unmarked(container: HTMLElement, names: readonly string[], mark: string): string[] {
    return standingAlone(container, names)
      .filter((node) => !marked(node, mark))
      .map((node) => `${(node.textContent ?? '').trim()} — in <${node.parentElement?.tagName.toLowerCase()} class="${node.parentElement?.className}">`)
  }

  /** Every route a visitor can reach, including the four whose nav entries are hidden. */
  const ROUTES: readonly [name: string, hash: string][] = [
    ['home', '#/home'],
    ['start from a situation', '#/situations'],
    ['all agents', '#/agents'],
    ['requirements', '#/requirements'],
    ['sourcing — registers', '#/sourcing'],
    ['sourcing — delivering entities', '#/sourcing?tab=entities'],
    ['integration — products', '#/integration'],
    ['integration — the monthly rebuild', '#/integration?tab=period'],
    ['quality — rules', '#/quality'],
    ['quality — this period', '#/quality?tab=period'],
    ['quality — coverage', '#/quality?tab=coverage'],
    ['quality — lineage', '#/quality?tab=lineage&node=attribute:gross-carrying-amount'],
    ['the Explore action', '#/requirements?do=explore'],
    ['the Change action', '#/requirements?do=change'],
    ['the Run action', '#/quality?do=run'],
    ['the Prove action', '#/quality?do=prove'],
    ['to be built', '#/to-be-built'],
    ['architecture', '#/architecture'],
    ['initiatives', '#/initiatives'],
    ['what you decided', '#/decided'],
    ['an attribute drawer', '#/requirements?sel=default-status'],
    ['a source drawer', '#/sourcing?sel=arrears-register'],
    ['an entity drawer', '#/sourcing?tab=entities&sel=mainbank'],
    ['a control drawer', '#/quality?tab=coverage&sel=collateral-and-security'],
    ['a capability drawer for an agent', '#/to-be-built?sel=frim-bldm-proposal'],
    /* And one for a capability that is not an agent, which must open with no mark at all. */
    ['a capability drawer for a register', '#/to-be-built?sel=structured-lexicon-index'],
  ]

  /**
   * AND THE SWEEP IS LOOKING AT SOMETHING, WHICH IS THE FIRST THING TO PIN.
   *
   * "No agent name was found unmarked" is also true of a screen with no agent
   * names on it and of a walker that never finds anything — so the two
   * screens whose whole content is these names are asked for the full count
   * before any of the *never* claims below are trusted.
   */
  test('the walk finds every agent on the agent list and every situation on the other one', async () => {
    const { container } = await open('#/agents')
    expect(standingAlone(container, AGENT_NAMES)).toHaveLength(AGENT_NAMES.length)

    cleanup()
    clearUnlock()
    const situationsScreen = await open('#/situations')
    expect(standingAlone(situationsScreen.container, SITUATION_TITLES)).toHaveLength(SITUATION_TITLES.length)
  })

  test.each(ROUTES)('%s never names an agent without the robot', async (_name, hash) => {
    const { container } = await open(hash)
    expect(unmarked(container, AGENT_NAMES, 'agent')).toEqual([])
  })

  test.each(ROUTES)('%s never names a situation without the star', async (_name, hash) => {
    const { container } = await open(hash)
    expect(unmarked(container, SITUATION_TITLES, 'situation')).toEqual([])
  })

  /**
   * And the agents at work, which is the one part of this that a route does not
   * reach: the run rows and the attributed result blocks appear only after
   * somebody presses the button.
   */
  test('the agents running, and what each one came back with, are named with the robot', async () => {
    const { user, container } = await open('#/requirements?do=explore')
    /* Nothing runs until the agents have what they need, so supply the one thing this action gates on. */
    await user.type(screen.getByLabelText('The concept, in your words'), 'exposure at default')
    await user.click(within(screen.getByTestId('action-stage-button')).getByRole('button'))

    /*
      The agents report one after another rather than all at once — the one
      thing in this environment that is paced — so the run is waited for rather
      than asserted on the tick the button was pressed.
    */
    const run = await screen.findByTestId('action-stage-agents')
    expect(run).toBeInTheDocument()
    expect(await screen.findByTestId('action-stage-results')).toBeInTheDocument()
    expect(unmarked(container, AGENT_NAMES, 'agent')).toEqual([])
  })

  /**
   * THE OTHER HALF OF THE RULE, WHICH IS THE HALF THAT KEEPS IT HONEST.
   *
   * A test that only ever asks for *more* marks is satisfied by putting one
   * everywhere, and everywhere is where this design would stop working. So the
   * six preconditions are asked the opposite question on the screen that names
   * the most of them: they are catalogue entries drawn in exactly the same
   * rows as the twelve, and not one of them may carry a robot.
   */
  test('a precondition is named in the same rows as the agents and carries no robot', async () => {
    const { container } = await open('#/to-be-built')
    const registers = capabilityById('one-integrated-workflow')

    const wrongly = standingAlone(
      container,
      NOT_AGENTS.map((capability) => capability.name),
    ).filter((node) => marked(node, 'agent'))

    expect(wrongly.map((node) => node.textContent)).toEqual([])
    /* And the screen really is naming them, so the test above is not vacuous. */
    expect(within(container).getAllByText(registers.name).length).toBeGreaterThan(0)
  })
})
