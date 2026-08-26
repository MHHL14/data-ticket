import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from '../App'
import { clearUnlock } from '../gate/PasswordGate'
import { AgentMark, AgentName, SituationMark, SituationName } from './icons'
import { agents } from '../model/agents'
import { capabilities, capabilityById } from '../model/capabilities'
import { situations } from '../model/situations'
/*
  THE MODEL, BECAUSE THE SWEEP BELOW IS COUNTED OUT OF IT RATHER THAN LISTED.

  Every one of these imports is an axis of the environment that a hand-written
  list of addresses used to have to remember: the blocks and their tabs, the
  fifteen actions, the paths and flows and steps a URL can carry, and the
  catalogues a selection can name. See the sweep's own comment for why.
*/
import { blocks } from '../model/blocks'
import { CLOSING_ID, closing, entrances, home, underneath } from '../model/destinations'
import { ACTIONS } from '../model/actions'
import { SOLO_RUNS } from '../solo'
import type { TriggerId } from '../model/types'
import { CHANGE_FLOWS, EXPLORE_PATHS, MAX_STEP, PROVE_PATHS, RUN_PATHS } from '../routes'
import { attributes } from '../model/attributes'
import { sourcesAsAt } from '../model/sources'
import { deliversIn, entities } from '../model/entities'
import { dataProductsAsAt } from '../model/dataProducts'
import { transformationsAsAt } from '../model/transformations'
import { rulesAsAt } from '../model/dqRules'
import { controlsAsAt } from '../model/controls'
import { useCases } from '../model/useCases'
import { lineageNodeId } from '../model/nodeIds'
import { CURRENT_PERIOD } from '../model/periods'
import { impactOrigins } from '../derive/change'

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

  /**
   * AND WHY THE MARK KEEPS ITS LABEL ALTHOUGH IT STANDS BESIDE ITS OWN NAME.
   *
   * By the usual reading a picture beside the text it illustrates is
   * decorative and should be hidden rather than announced — the text already
   * carries the meaning. That reading assumes the text says the same thing,
   * and this is the case where it does not: the mark says *which kind*, and a
   * third of the agents and every one of the situations are named in a way
   * that never mentions their kind at all. So the claim pinned here is not
   * "there is a label" — the test above already asks that — but the reason
   * there is one: a listener meeting a name that is silent about what it is is
   * told anyway.
   *
   * Asked of the names that are silent rather than of all twenty, because a
   * label on *Sourcing impact agent* proves nothing: that name says what it is
   * on its own, and hiding its mark would cost a listener nothing. It is these
   * that decide the question, and `icons.tsx` sets out at length why the
   * halfway answer — hidden beside its name, labelled when apart from it — has
   * no case to apply to.
   */
  test('the kind reaches a listener even where the name itself never says it', () => {
    const silent = agents().filter((agent) => !/agent/i.test(agent.name))
    /* Three of the twelve today. If that ever became none, this test would be vacuous. */
    expect(silent.length).toBeGreaterThan(0)

    for (const agent of silent) {
      render(<AgentName capabilityId={agent.id} />)
      expect(screen.getByRole('img', { name: 'Agent' })).toBeInTheDocument()
      cleanup()
    }

    /* And every situation, because not one of the eight titles says it is one. */
    for (const situation of situations) {
      expect(/situation/i.test(situation.title)).toBe(false)
      render(<SituationName situationId={situation.id} />)
      expect(screen.getByRole('img', { name: 'Situation' })).toBeInTheDocument()
      cleanup()
    }
  })
})

/**
 * AND THE CLAIM ITSELF, ASKED OF THE WHOLE ENVIRONMENT RATHER THAN OF THE
 * SCREENS SOMEBODY HAPPENED TO THINK OF.
 *
 * Everything above is about a component in isolation, which proves that the
 * mark *can* be drawn and not that it always is. This is the part that earns
 * the sentence *an agent name is never rendered without the robot*.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * WHY THE ADDRESSES ARE COUNTED OUT OF THE MODEL AND NOT WRITTEN DOWN HERE
 * ─────────────────────────────────────────────────────────────────────────
 *
 * They were written down here, as twenty-six lines of hash. That list called
 * itself a property and behaved like a checklist: measured against
 * `model/actions.ts` and `App.tsx` it held four of the fifteen declared
 * actions, no path through Run, no path through Prove, none of the three ways
 * a change arrives, none of the eleven steps of the intake, and no drawer for
 * a product, a transformation or a rule. Seven screens were naming an agent
 * with no robot beside it the whole time it was green, and two of the seven
 * sat on bare addresses the list simply did not contain.
 *
 * **A hand-written list of routes cannot fail for a screen nobody remembered.**
 * That is the entire failure, and shortening or lengthening the list does not
 * fix it — the next address added is the next one nobody adds here. So the
 * sweep is built the way every other figure in this environment is built: out
 * of the declarations. The blocks and their tabs come from `model/blocks.ts`,
 * the actions from `model/actions.ts`, the paths and flows and the eleven
 * steps from `routes.ts`, the objects that open drawers from their own
 * catalogues. A block that gains a tab, a trigger that gains a path or an
 * action that gets declared is swept the day it is declared, and *the walk
 * visits at least as many addresses as the model declares* below fails if the
 * arithmetic and the enumeration ever come apart.
 *
 * **Where a state cannot be addressed it is driven, not skipped.** Almost
 * everything in this environment rides in the URL, which is the whole point of
 * `routes.ts` — the report chosen inside Run's second path, the datum chosen
 * inside Prove's first, the control, the report a delta is against and the
 * register an impact is traced from are all reachable by naming them. Exactly
 * one state is not: the way *out* of a search that came back short appears
 * only after somebody presses the button that raises the request, so that
 * button is pressed. Nothing here is exempted by a comment.
 *
 * **And the sweep is made to prove it looked at something.** *No agent name
 * was found unmarked* is also true of a walker that never finds anything, so
 * three claims are pinned beside it: how many distinct addresses were visited,
 * that every address said to open a drawer opened one, and that all twelve
 * agents and all eight situations were met somewhere in the walk.
 */
describe('everywhere the same, without exception', () => {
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

  async function open(hash: string) {
    /*
      Every screen arrives cold. The unlock is cleared rather than carried
      because a sweep that only worked in the order it happened to run in is a
      sweep that will one day pass for the wrong reason.
    */
    clearUnlock()
    window.localStorage.clear()
    window.location.hash = hash

    const user = userEvent.setup()
    const { container } = render(<App />)
    await user.type(screen.getByLabelText('Password'), 'abn')
    await user.click(screen.getByRole('button', { name: 'Enter' }))
    return { user, container }
  }

  interface Route {
    /** What to call it when it fails. */
    name: string
    hash: string
    /**
     * What to do once the screen is up, where the state genuinely has no
     * address. Exactly one route needs this today; see the file comment.
     */
    then?: (user: ReturnType<typeof userEvent.setup>) => Promise<void>
    /**
     * Whether this address is meant to open a drawer. Checked, so that an id
     * that stops resolving fails loudly here rather than quietly reducing the
     * sweep to the screen behind the drawer.
     */
    opensADrawer?: true
    /**
     * A CSS selector this address has to have put on the screen once it has
     * been opened and driven.
     *
     * The guard on every claim this list makes about itself. An address is a
     * string, an id can stop resolving and a button can be renamed, and any of
     * those turns a route that was meant to sweep a panel into a route that
     * sweeps the screen the panel would have been on — silently, with the
     * unmarked count still nought and the address still counted as visited.
     * Naming what should be there is what makes such a route fail rather than
     * quietly shrink the sweep.
     */
    shows?: string
  }

  /**
   * THE THINGS A SELECTION CAN NAME, TAKEN OFF THE CATALOGUES AS AT THE LATEST
   * CLOSE.
   *
   * As at the close rather than the first row of each list, because half these
   * catalogues carry things that had not started or had already stopped, and a
   * drawer opened on one of those is a drawer saying it cannot find anything —
   * which would sweep an empty panel and call it a screen.
   */
  const someAttribute = attributes[0]!
  const someCriticalDatum = attributes.find((attribute) => attribute.cde)!
  const someRegister = sourcesAsAt(CURRENT_PERIOD)[0]!
  const someEntity = entities.filter((entity) => deliversIn(entity, CURRENT_PERIOD))[0]!
  const someProduct = dataProductsAsAt(CURRENT_PERIOD)[0]!
  const someStep = transformationsAsAt(CURRENT_PERIOD)[0]!
  const someRule = rulesAsAt(CURRENT_PERIOD)[0]!
  const someControl = controlsAsAt(CURRENT_PERIOD)[0]!
  const someReport = useCases[0]!
  const someOrigin = impactOrigins(CURRENT_PERIOD)[0]!
  const someAgent = agents()[0]!
  const somePrecondition = NOT_AGENTS[0]!

  /** The block that answers a trigger with a screen of its own, read off the declarations. */
  function answering(trigger: TriggerId) {
    const action = ACTIONS.find((candidate) => candidate.answeredBy === trigger)
    if (action === undefined) throw new Error(`No action answers ${trigger}`)
    return action
  }

  /**
   * The drawers, which are the one group that cannot be enumerated from a list
   * the model already keeps: what a `sel=` means is decided by the block it is
   * named beside — see `App.tsx` — so the *pairing* is written here while the
   * object in it is not. `opensADrawer` is what keeps that honest: an id that
   * stops resolving fails rather than quietly sweeping the list behind it.
   */
  const DRAWERS: readonly Route[] = [
    { name: 'an attribute', hash: `#/requirements?sel=${someAttribute.id}`, opensADrawer: true },
    { name: 'a register', hash: `#/sourcing?sel=${someRegister.id}`, opensADrawer: true },
    { name: 'a delivering entity', hash: `#/sourcing?tab=entities&sel=${someEntity.id}`, opensADrawer: true },
    { name: 'a data product', hash: `#/integration?sel=${someProduct.id}`, opensADrawer: true },
    { name: 'a transformation step', hash: `#/integration?sel=${someStep.id}`, opensADrawer: true },
    { name: 'a quality rule', hash: `#/quality?sel=${someRule.id}`, opensADrawer: true },
    { name: 'a control', hash: `#/quality?tab=coverage&sel=${someControl.id}`, opensADrawer: true },
    {
      name: 'a node of a chain',
      hash: `#/quality?tab=lineage&node=${lineageNodeId('attribute', someCriticalDatum.id)}&sel=${lineageNodeId('attribute', someCriticalDatum.id)}`,
      opensADrawer: true,
    },
    { name: 'an agent', hash: `#/to-be-built?sel=${someAgent.id}`, opensADrawer: true },
    /* And one for a capability that is not an agent, which must open with no mark at all. */
    { name: 'a precondition', hash: `#/to-be-built?sel=${somePrecondition.id}`, opensADrawer: true },
  ]

  /** Every address a visitor can reach, counted out of the declarations rather than listed. */
  function everyRoute(): Route[] {
    const routes: Route[] = []
    const at = (name: string, hash: string, extra: Partial<Route> = {}) => routes.push({ name, hash, ...extra })

    at(home.label, `#/${home.id}`)
    for (const entrance of entrances) at(entrance.label, `#/${entrance.id}`)
    for (const place of underneath) at(place.label, `#/${place.id}`)
    at(closing.label, `#/${CLOSING_ID}`)

    /* The four blocks, and every tab each one declares. */
    for (const block of blocks) {
      at(block.label, `#/${block.id}`)
      for (const tab of block.tabs) at(`${block.label} — ${tab.label}`, `#/${block.id}?tab=${tab.id}`)
    }
    /* And the lineage tab with a chain actually anchored on it, which is what that tab draws. */
    at('a chain, walked', `#/quality?tab=lineage&node=${lineageNodeId('attribute', someCriticalDatum.id)}`)

    /* Every declared action, at the address the block it belongs to answers it on. */
    for (const action of ACTIONS) at(action.button, `#/${action.block}?do=${action.trigger}`)

    /*
      And every situation, opened. Each of the eight is a screen of its own —
      the question, the chain that will work on it, what you supply, and the
      run — and every one of those places names agents. Counted off the
      declarations rather than listed, on this file's own rule: the ninth
      situation is swept the day it is declared.
    */
    for (const situation of situations) {
      at(situation.title, `#/situations?sel=${situation.id}`, { shows: `[data-testid="action-${situation.id}"]` })
    }

    /*
      And every agent that runs on its own, opened. Each is a screen of its own
      at the other entrance — the question, the one agent that will work on it,
      what you supply, and the run — and every one of those names an agent.
      Counted off the declarations on this file's own rule: the twelfth is swept
      the day a run is declared for it.
    */
    for (const run of SOLO_RUNS) {
      at(run.button, `#/agents?sel=${run.id}`, { shows: `[data-testid="action-${run.id}"]` })
    }

    /* The four ways into Run, and the object each of them is asked about. */
    const run = answering('run')
    for (const path of RUN_PATHS) at(`Run · ${path}`, `#/${run.block}?do=run&path=${path}`)
    at('Run · a report chosen', `#/${run.block}?do=run&path=report&sel=${someReport.id}`, {
      shows: '[data-testid="run-report"]',
    })
    at('Run · an entity chosen', `#/${run.block}?do=run&path=entity&sel=${someEntity.id}`, {
      shows: '[data-testid="run-entity"]',
    })

    /* The four paths through Prove, and the same. */
    const prove = answering('prove')
    for (const path of PROVE_PATHS) at(`Prove · ${path}`, `#/${prove.block}?do=prove&path=${path}`)
    at(
      'Prove · a datum traced',
      `#/${prove.block}?do=prove&path=origin&sel=${lineageNodeId('attribute', someCriticalDatum.id)}`,
      { shows: '[data-testid="prove-chain"]' },
    )
    at('Prove · a control assembled', `#/${prove.block}?do=prove&path=pack&sel=${someControl.id}`, {
      shows: '[data-testid="prove-pack-says"]',
    })

    /*
      The search screen, and the one state in this environment that has no
      address: the way out of an answer that came back short appears only once
      somebody has raised the request, so it is raised.
    */
    const explore = answering('explore')
    for (const path of EXPLORE_PATHS) {
      at(`Explore · ${path}`, `#/${explore.block}?do=explore&path=${path}&q=default`, {
        then: async (user) => {
          await user.click(screen.getByRole('button', { name: 'Start a request for it' }))
        },
        /* And the panel the click was for really came up, or the drive swept the screen behind it. */
        shows: '[data-testid="explore-raised"]',
      })
    }

    /* The three ways something new arrives, the eleven steps of the intake, and the subject of each. */
    const change = answering('change')
    for (const flow of CHANGE_FLOWS) at(`Change · ${flow}`, `#/${change.block}?do=change&flow=${flow}`)
    for (let step = 1; step <= MAX_STEP; step += 1) {
      at(`the intake · step ${step}`, `#/${change.block}?do=change&flow=new&step=${step}`)
    }
    at('Change · a report being changed', `#/${change.block}?do=change&flow=delta&demand=${someReport.id}`, {
      shows: '[data-testid="delta-unaffected"]',
    })
    at('Change · an impact traced', `#/${change.block}?do=change&flow=source&demand=${someOrigin.nodeId}`, {
      shows: '[data-testid="impact-repairs"]',
    })

    routes.push(...DRAWERS)
    return routes
  }

  const ROUTES = everyRoute()

  /**
   * THE WHOLE WALK, DONE ONCE.
   *
   * One pass rather than a test per route, because three of the claims below
   * are about the sweep *as a whole* — how much of the environment it reached,
   * and whether every agent and every situation turned up somewhere in it —
   * and a per-route test can only ever say something about one route.
   */
  interface Walk {
    hashes: Set<string>
    agentsMet: Set<string>
    situationsMet: Set<string>
    unmarkedAgents: string[]
    unmarkedSituations: string[]
    unproven: string[]
  }

  let walk: Walk

  beforeAll(async () => {
    walk = {
      hashes: new Set(),
      agentsMet: new Set(),
      situationsMet: new Set(),
      unmarkedAgents: [],
      unmarkedSituations: [],
      unproven: [],
    }

    for (const route of ROUTES) {
      const { user, container } = await open(route.hash)
      if (route.then !== undefined) await route.then(user)

      walk.hashes.add(route.hash)
      for (const node of standingAlone(container, AGENT_NAMES)) walk.agentsMet.add((node.textContent ?? '').trim())
      for (const node of standingAlone(container, SITUATION_TITLES)) {
        walk.situationsMet.add((node.textContent ?? '').trim())
      }
      for (const where of unmarked(container, AGENT_NAMES, 'agent')) {
        walk.unmarkedAgents.push(`${route.name} — ${route.hash} — ${where}`)
      }
      for (const where of unmarked(container, SITUATION_TITLES, 'situation')) {
        walk.unmarkedSituations.push(`${route.name} — ${route.hash} — ${where}`)
      }
      if (route.opensADrawer === true && container.querySelector('.drawer') === null) {
        walk.unproven.push(`${route.name} — ${route.hash} — opened no drawer`)
      }
      if (route.shows !== undefined && container.querySelector(route.shows) === null) {
        walk.unproven.push(`${route.name} — ${route.hash} — never showed ${route.shows}`)
      }

      cleanup()
    }
  }, 600_000)

  test('no screen in this environment names an agent without the robot', () => {
    expect(walk.unmarkedAgents).toEqual([])
  })

  test('no screen in this environment names a situation without the star', () => {
    expect(walk.unmarkedSituations).toEqual([])
  })

  /**
   * AND THE SWEEP IS LOOKING AT SOMETHING, WHICH IS THE FIRST THING TO PIN.
   *
   * The arithmetic is the model's own: the front door, the two entrances, the
   * three views underneath, the closing screen, every block and every tab each
   * one declares, every declared action, every path through Run and Prove and
   * Explore, the three ways a change arrives, the eleven steps of the intake,
   * and one drawer per kind of thing a selection can name. A tab, an action or
   * a path added anywhere raises this figure, and the enumeration above has to
   * rise with it or this fails.
   */
  test('the walk visits at least as many addresses as the model declares', () => {
    const declared =
      1 /* the front door */ +
      entrances.length +
      underneath.length +
      1 /* the closing screen */ +
      blocks.length +
      blocks.reduce((total, block) => total + block.tabs.length, 0) +
      ACTIONS.length +
      SOLO_RUNS.length +
      RUN_PATHS.length +
      PROVE_PATHS.length +
      EXPLORE_PATHS.length +
      CHANGE_FLOWS.length +
      MAX_STEP +
      DRAWERS.length

    expect(walk.hashes.size).toBeGreaterThanOrEqual(declared)
  })

  /**
   * AND THE TWO ENTRANCES' OWN SCREENS WERE ALL OPENED, WHICH THE ARITHMETIC
   * ABOVE DELIBERATELY DOES NOT SAY.
   *
   * That count is a floor with slack in it — the walk visits more addresses
   * than the model declares, because a chain anchored on a node and a report
   * chosen inside Run are addresses no declaration enumerates — so dropping a
   * whole group of routes out of the enumeration leaves it comfortably
   * satisfied. It was satisfied with the eight situations gone, and it was
   * satisfied with the eleven runs an agent can be given on its own gone. Both
   * are the screens where an agent's name stands on its own most often, so
   * their membership is asked for by name.
   */
  test('the walk opens every situation, and every run an agent can be given on its own', () => {
    const opened = [...walk.hashes]

    for (const situation of situations) expect(opened).toContain(`#/situations?sel=${situation.id}`)
    for (const run of SOLO_RUNS) expect(opened).toContain(`#/agents?sel=${run.id}`)
  })

  /**
   * AND EVERY ROUTE THAT CLAIMED TO REACH SOMETHING REACHED IT.
   *
   * The eighteen routes that carry a subject or drive a click are the ones that
   * reach the panels this whole finding was about, and every one of them is a
   * string away from reaching nothing instead: an id that stops resolving opens
   * the list rather than the drawer, a renamed button leaves the search on the
   * screen it was already on. Either way the walk goes on reporting an address
   * visited and no name unmarked, having swept the wrong screen. So each of
   * those routes names what it must have put on the screen, and this is where
   * they answer for it.
   */
  test('every address that claims to reach something reaches it', () => {
    expect(walk.unproven).toEqual([])
  })

  /**
   * THE OTHER HALF OF NON-VACUITY: THE WALK MET ALL TWENTY OF THEM.
   *
   * *Nothing was found unmarked* is true of a walker that finds nothing at
   * all, and the old version of this claim asked only that two screens named
   * their own populations — which says nothing about the other twenty-four
   * addresses it visited. This asks the sweep itself: across everything it
   * opened, did it meet each of the twelve agents and each of the eight
   * situations standing on a screen at least once.
   */
  test('the walk meets every agent and every situation somewhere in it', () => {
    expect([...walk.agentsMet].sort()).toEqual([...AGENT_NAMES].sort())
    expect([...walk.situationsMet].sort()).toEqual([...SITUATION_TITLES].sort())
  })

  /**
   * And the agents at work, which is the one part of this that an address does
   * not reach: the run rows and the attributed result blocks appear only after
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
    cleanup()
  })

  /**
   * THE OTHER HALF OF THE RULE, WHICH IS THE HALF THAT KEEPS IT HONEST.
   *
   * A test that only ever asks for *more* marks is satisfied by putting one
   * everywhere, and everywhere is where this design would stop working. So the
   * preconditions are asked the opposite question on the screen that names the
   * most of them: they are catalogue entries drawn in exactly the same rows as
   * the twelve, and not one of them may carry a robot.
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
    cleanup()
  })
})
