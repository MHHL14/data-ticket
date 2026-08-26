import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe, { type AxeResults, type Result } from 'axe-core'
import { App } from '../App'
import { clearUnlock } from '../gate/PasswordGate'

/**
 * THE AUTOMATED PASS, AND AN HONEST NOTE ABOUT WHAT IT CANNOT SEE.
 *
 * axe finds the things a machine can find: a control with no accessible name,
 * a table whose headers are not related to its cells, a landmark used twice
 * without a name to tell the two apart, a list containing something that is not
 * a list item. Those are the failures that arrive by accident, one at a time,
 * as screens get built — and they are exactly the ones nobody notices by
 * looking, because they are invisible to anybody who is not using the thing
 * they break.
 *
 * **What it cannot see is checked elsewhere, on purpose.** Contrast needs a
 * rendering engine, so it is computed from the tokens themselves in
 * `styles/contrast.test.ts`, which is both deterministic and stronger: it
 * checks the ratio rather than a screenshot of it. Whether the list beside a
 * drawing carries the same information as the drawing is a question about
 * meaning, so it is asked in `Graph.test.tsx` against the nodes and edges the
 * picture is drawn from. And whether a *to build* marker reads as a claim
 * rather than as decoration is checked in `ObjectDrawer.test.tsx`, because no
 * automated rule has an opinion about a marker that is correctly labelled and
 * says the wrong thing.
 *
 * A machine pass with no hand pass behind it is a compliance exercise. This is
 * the half of the work that can be automated, and it is here so that the next
 * screen somebody adds cannot quietly reintroduce what this one fixed.
 */

/**
 * The rules worth running in a DOM with no layout.
 *
 * jsdom has no rendering, so anything that measures — contrast, whether an
 * element is visible, whether two things overlap — cannot answer here and would
 * answer *incorrectly* rather than abstaining. Those are excluded by name, with
 * the place they are actually checked named beside them, so that an exclusion
 * cannot become a quiet way of passing.
 */
const CANNOT_MEASURE_WITHOUT_LAYOUT = [
  /* Needs computed colour against a rendered background — see styles/contrast.test.ts. */
  'color-contrast',
  /* Needs a viewport; the environment states a 1280 floor and degrades below it. */
  'meta-viewport',
]

async function violations(container: HTMLElement): Promise<Result[]> {
  const results: AxeResults = await axe.run(container, {
    resultTypes: ['violations'],
    rules: Object.fromEntries(CANNOT_MEASURE_WITHOUT_LAYOUT.map((id) => [id, { enabled: false }])),
  })

  if (process.env.AXE_REPORT === '1') {
    console.log(
      `rules exercised: ${results.passes.length + results.violations.length + results.incomplete.length}, ` +
        `violations: ${results.violations.length}, incomplete: ${results.incomplete.map((r) => r.id).join(', ')}`,
    )
  }

  return results.violations
}

/** What a failure prints, so a red test says what to fix rather than "expected 3 to be 0". */
function readable(found: Result[]): string[] {
  return found.map(
    (violation) =>
      `${violation.id} (${violation.impact}) — ${violation.help}\n    ${violation.nodes
        .slice(0, 3)
        .map((node) => node.html.slice(0, 160))
        .join('\n    ')}`,
  )
}

async function open(hash: string): Promise<HTMLElement> {
  const user = userEvent.setup()
  window.location.hash = hash
  const { container } = render(<App />)
  await user.type(screen.getByLabelText('Password'), 'abn')
  await user.click(screen.getByRole('button', { name: 'Enter' }))
  return container
}

/**
 * Every screen a visitor can reach without deciding anything, plus the two
 * shapes that only appear beside one: a drawer, and a drawing.
 */
const SCREENS: readonly [name: string, hash: string][] = [
  ['the gate', ''],
  ['the dashboard', '#/home'],
  ['requirements', '#/requirements'],
  ['requirements with a drawer open', '#/requirements?sel=default-status'],
  ['sourcing — registers', '#/sourcing'],
  ['sourcing — delivering entities', '#/sourcing?tab=entities'],
  ['sourcing with a drawer open', '#/sourcing?tab=entities&sel=mainbank'],
  ['integration — products', '#/integration'],
  ['integration — the monthly rebuild', '#/integration?tab=period'],
  ['quality — rules', '#/quality'],
  ['quality — this period', '#/quality?tab=period'],
  ['quality — coverage', '#/quality?tab=coverage'],
  ['quality — lineage', '#/quality?tab=lineage&node=attribute:gross-carrying-amount'],
  ['requirements — the Explore action', '#/requirements?do=explore'],
  ['requirements — the Change action', '#/requirements?do=change'],
  ['quality — the Run action', '#/quality?do=run'],
  ['quality — the Prove action', '#/quality?do=prove'],
  ['start from a situation', '#/situations'],
  /*
    And one of the eight, open: the block of registered facts, the three agent
    states and the outcome table are markup no other screen draws.
  */
  ['a situation, running', '#/situations?sel=set-up-a-use-case'],
  ['all agents', '#/agents'],
  ['to be built', '#/to-be-built'],
  ['to be built with a drawer open', '#/to-be-built?sel=frim-bldm-agent'],
  ['architecture', '#/architecture'],
  ['initiatives', '#/initiatives'],
  ['what you decided', '#/decided'],
  ['where these numbers come from', '#/requirements?about=1'],
]

describe('the automated accessibility pass', () => {
  beforeEach(() => {
    clearUnlock()
    window.location.hash = ''
    window.localStorage.clear()
  })

  test.each(SCREENS)('%s has nothing axe can find', async (_name, hash) => {
    const container = await open(hash)
    const found = await violations(container)

    expect(readable(found)).toEqual([])
  }, 30_000)

  /**
   * AND THE ONE SHAPE NO ADDRESS REACHES: THE PANEL EVERY AGENT CARRIES.
   *
   * It is a modal dialog drawn through a portal, so it is neither at an address
   * nor inside the container every sweep above measures — it would go unchecked
   * for as long as this list is a list of addresses. A dialog is also the shape
   * an accessibility pass is most often lost on: the role, the modal flag, the
   * name it takes from the agent it is about, and a close control are four
   * things it is possible to have four fifths of.
   */
  test('the panel an agent carries has nothing axe can find', async () => {
    await open('#/agents')
    const user = userEvent.setup()
    await user.click(screen.getByTestId('agent-info-intake-agent'))

    const found = await violations(screen.getByTestId('agent-info-panel'))

    expect(readable(found)).toEqual([])
  }, 30_000)
})
