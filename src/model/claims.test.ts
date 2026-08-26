import { createElement } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { App } from '../App'
import { clearUnlock } from '../gate/PasswordGate'
import { estateWith } from '../derive/withSession'
import { EMPTY_SESSION, withBankProfileValue, withDemand, type Session } from '../model/session'
import { CURRENT_PERIOD, periods, type Period } from '../model/periods'
import { bankProfileField, bankProfileFields } from '../model/bankProfile'
import { capabilities, capabilityById, whatItCannotDo } from '../model/capabilities'
import { optionsFor, valueKindOf, type Field, type FieldValue } from '../model/fields'
import { agents } from '../model/agents'
import { situations } from '../model/situations'
import { ACTIONS, type ActionField, type ActionOutcome, type Runnable } from '../model/actions'
import { blocks } from '../model/blocks'
import { CLOSING_ID, closing, entrances, home, underneath } from '../model/destinations'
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
import { impactOrigins } from '../derive/change'
import { SITUATION_RUNS } from '../situations'
import { registeredRating } from '../situations/shared'
import { SOLO_RUNS } from '../solo'

/**
 * ══════════════════════════════════════════════════════════════════════════
 * WHAT THIS ENVIRONMENT MAY NOT CLAIM, ASKED OF THE ENVIRONMENT
 * ══════════════════════════════════════════════════════════════════════════
 *
 * §9 of the design is five rules and none of them is about how anything is
 * built. They are about what may be *said*: no agent appeals to a requirement
 * that does not exist · precision is shown as the trap it is · passing
 * validation is not proof of correctness · criticality is never computed · and
 * wherever the rules are silent the environment says so.
 *
 * Fourteen tasks have landed on this branch and several of their best outcomes
 * were refusals — a derogation that moves no figure and says so, a materiality
 * that does not convert and says so, a bulk row refused twice, an agent given
 * no run of its own because the thing it would need is not being built. Every
 * one of those decisions is currently held in place by nothing but the
 * reasoning in the file it lives in. **This file is what stops the fifteenth
 * well-meaning change from undoing one of them**, and it is written on the
 * assumption that the person who undoes one will be acting in good faith and
 * will not have read that reasoning.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * WHY THIS IS NOT A LIST OF FORBIDDEN PHRASES
 * ─────────────────────────────────────────────────────────────────────────
 *
 * A test that greps for *"the supervisor requires a golden source"* checks that
 * nobody typed one particular sentence. It is satisfied by the same claim in
 * different words, which is how the claim will actually arrive: nobody writes
 * the forbidden sentence, somebody writes a near neighbour of it while
 * explaining something else.
 *
 * So what is asked here is a **shape**. A sentence that names an authority, a
 * verb of obligation, and one of the things §9 says nothing obliges, and that
 * does not deny it before it says it, is the forbidden claim — however it is
 * worded, wherever it stands. That property is asked of three corpora, and
 * the three are different instruments rather than three copies of one:
 *
 * **The source** — every shippable module under `src`, comments stripped, on
 * `capabilities.test.ts`'s precedent. It is the broadest of the three: it
 * reaches copy on screens no route in this file opens, and JSX prose that no
 * model declares. Comments come out because the argument for a refusal is
 * written in prose beside the refusal, and a scan that fired on its own
 * reasoning would teach everybody to stop writing the reasoning down.
 *
 * **The runs** — every chain and every agent's own run, executed once per
 * option of every choice it offers, plus the monthly check stood in every close
 * the record holds. That is where sentences are *composed*: a headline built
 * from four counts is a claim no source scan can read, because in the file it
 * is a template with holes in it.
 *
 * **The screens** — every address the model declares, opened, with every text
 * node collected. This is the one that answers *what does a visitor actually
 * read*, and it is counted out of the declarations rather than listed, on
 * `icons.test.tsx`'s finding: a hand-written list of routes cannot fail for a
 * screen nobody remembered, and the list that was written by hand there had
 * missed seven real failures.
 *
 * None of the three subsumes the others, and a rule that can only be pinned in
 * one of them says so where it is pinned.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * AND ONE RULE IS PINNED AS AN ACKNOWLEDGED GAP RATHER THAN AS A PASS
 * ─────────────────────────────────────────────────────────────────────────
 *
 * §9 names four silences and the fourth — no retention obligation for
 * reference data — is named on no screen in this environment. So the assertion
 * at the foot of this file reads *these three and not the fourth*, in so many
 * words: it fails if one of the three ever stops being said, and it fails when
 * the fourth starts being said, which is when whoever added it moves it across.
 * A test that had quietly asked about three of four would have reported this
 * file green over a hole, which is the one thing it exists not to do.
 */

/* ═══════════════════════════════════════════════ what a surface is, and how it reads */

/**
 * ONE THING A READER CAN BE LOOKING AT, AND EVERYTHING IT SAYS.
 *
 * The unit matters for one of the five rules and is worth stating once. §9 says
 * the environment may not *present* all-clear as reassurance, and what is
 * presented is a screen — so a caveat anywhere on the screen that makes the
 * claim satisfies it, and a caveat on a different screen does not. A finer unit
 * than the screen would demand the same qualification in each of three blocks
 * that follow from one another, which is the paragraph this project has been
 * told five times to stop writing.
 */
interface Surface {
  where: string
  text: string
}

/**
 * NAMES ARE NOT CLAIMS, AND A SWEEP THAT READS THEM AS ONE READS A MENU AS AN
 * ARGUMENT.
 *
 * Two things in this environment are made of the same words the rules below are
 * about and are not sentences at all. The blocks are called *Requirements &
 * Definitions* and *Quality, Controls & Lineage*, so a nav strip, a breadcrumb
 * and an initiative's list of the blocks it touches all read, to a matcher, as
 * a requirement and a lineage standing side by side. And the ids the model
 * keeps — `control-quality-requirements`, `lineage-qa` — are the same words
 * again, in code, in a chain declaration.
 *
 * Both are blanked before anything is read, and both lists are taken off the
 * model rather than written here, so a block renamed or a capability added
 * cannot leave a name behind that this file goes on reading as prose.
 *
 * **Only the names that collide are blanked**, and the filter is what keeps
 * this from being a blunt instrument. A block is also called *Sourcing*, and
 * blanking that everywhere would cut a real word out of every sentence about
 * sourcing for no gain — nothing below reads it. A name earns its blanking by
 * containing one of the words these rules are made of.
 */
const READ_AS_A_CLAIM = /requirement|obligation|lineage|golden source|register of record|criticalit|precision|validation|threshold|notice period|retention/i

const NAMES: readonly string[] = [
  ...blocks.map((block) => block.label),
  ...capabilities.map((capability) => capability.id),
  ...situations.map((situation) => situation.id),
  ...blocks.map((block) => block.id),
  ...[...SITUATION_RUNS, ...SOLO_RUNS].map((run) => run.id),
  ...ACTIONS.map((action) => action.id),
].filter((name) => READ_AS_A_CLAIM.test(name))

function withoutNames(text: string): string {
  let left = text
  for (const name of NAMES) left = left.split(name).join(' ')
  return left
}

/**
 * The sentences of a surface.
 *
 * Split on the ends of sentences and on line breaks, and deliberately not on a
 * semicolon: *"It cannot tell you that BCBS 239 requires lineage; the word does
 * not occur in it once"* is one claim and one denial, and cutting it in half
 * would file the first half as an assertion.
 */
function sentences(text: string): string[] {
  return withoutNames(text)
    .split(/(?<=[.!?])\s+|\n+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 0)
}

/* ═══════════════════════════════════════════════ corpus one · the source */

const here = fileURLToPath(import.meta.url)
const SRC = dirname(dirname(here))

function shippableFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry)
    if (statSync(path).isDirectory()) return shippableFiles(path)
    return /\.(ts|tsx)$/.test(entry) && !/\.test\.tsx?$/.test(entry) ? [path] : []
  })
}

/**
 * Comments out; everything that ships stays. Lifted from the scan in
 * `capabilities.test.ts`, which sets out at length why a fold recorded in prose
 * must not make a scan go soft — the same argument holds twice over here, where
 * the prose beside a refusal is the reason the refusal is there.
 */
function code(text: string): string {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .map((line) => line.replace(/(^|\s)\/\/.*$/, ''))
    .filter((line) => !/^\s*\*/.test(line))
    .join('\n')
}

const SOURCE: readonly Surface[] = shippableFiles(SRC).map((path) => ({
  where: path.slice(SRC.length + 1),
  text: code(readFileSync(path, 'utf8')),
}))

/* ═══════════════════════════════════════════════ corpus two · every chain, run */

const AT = CURRENT_PERIOD
const RUNS: readonly Runnable[] = [...SITUATION_RUNS, ...SOLO_RUNS]

function everyField(run: Runnable): ActionField[] {
  return run.runs.asks.flatMap((ask) => [...ask.fields])
}

/**
 * WHAT EACH RUN IS ASKED, FILLED OFF ITS OWN DECLARATION.
 *
 * `solo.test.ts` writes its answers out by hand and gives the reason: a sweep
 * that filled every field with the first option would pass against a run that
 * asked for the wrong thing entirely. That is right about what *that* file is
 * for and wrong about what this one is for. Nothing here asks whether a run
 * answered its own question; what is wanted is the copy, as much of it as can
 * be made to appear, from as many branches as can be reached — and a filler
 * driven by the declaration reaches every branch of every dropdown, including
 * the ones a hand-written fixture never happened to choose, and reaches them in
 * a run declared next year without anybody adding a line here.
 */
function fill(run: Runnable, override: Record<string, string | string[]> = {}): Record<string, string | string[]> {
  const answers: Record<string, string | string[]> = {}

  for (const field of everyField(run)) {
    const initial = typeof field.initial === 'function' ? undefined : field.initial
    if (initial !== undefined) {
      answers[field.id] = initial
      continue
    }
    if (field.kind === 'period') {
      answers[field.id] = AT
      continue
    }
    const options = field.options?.() ?? []
    if (field.kind === 'multi' || field.kind === 'file') answers[field.id] = options.slice(0, 4).map((option) => option.value)
    else if (options.length > 0) answers[field.id] = options[0]!.value
    else answers[field.id] = 'A monthly view of default status and collateral value across the book.'
  }

  return { ...answers, ...override }
}

/**
 * EVERY WAY ONE RUN CAN BE ASKED, VARYING ONE ANSWER AT A TIME.
 *
 * One variation at a time rather than the cross-product: a run with five
 * choices of five options each is three thousand runs the cross-product way and
 * twenty-one this way, and the copy that differs between branches is written
 * per branch rather than per combination. Where that ever stops being true it
 * will be because a sentence was composed from two answers at once, and that
 * sentence has a source scan and a screen walk over it as well.
 *
 * The variations are not decoration. A bridge only exists between two returns
 * struck on different cadences, so the pair a base fill happens to choose may
 * have nothing at all for a tolerance band to swallow — and the whole of §9's
 * precision rule is about what that band does.
 */
function everyWayOfAsking(run: Runnable): { label: string; answers: Record<string, string | string[]> }[] {
  const base = fill(run)
  const ways = [{ label: 'as it opens', answers: base }]

  for (const field of everyField(run)) {
    const options = field.options?.() ?? []
    if (field.kind === 'multi' || field.kind === 'file' || options.length === 0) continue
    for (const option of options) ways.push({ label: `${field.id} = ${option.value}`, answers: { ...base, [field.id]: option.value } })
  }

  return ways
}

/** What the shell does when the button is pressed, without the shell. */
function work(run: Runnable, answers: Record<string, string | string[]>, start: Session = EMPTY_SESSION, period: Period = AT): ActionOutcome {
  let session = start

  const subject =
    run.runs.commit === undefined
      ? null
      : run.runs.commit(answers, {
          estate: estateWith(session),
          raiseDemand: (demand) => {
            session = withDemand(session, demand)
          },
          period,
        })

  const known = run.runs.knows?.prefill(estateWith(session).bankProfile()) ?? {}
  return run.runs.run({ answers, known, estate: estateWith(session), period, subject })
}

/** Everything an outcome says, in the order a reader meets it. */
function textOf(outcome: ActionOutcome): string {
  const bits: string[] = []

  for (const answer of Object.values(outcome)) {
    bits.push(answer.found ?? '', answer.headline ?? '', answer.bulk ?? '', answer.waiting ?? '', answer.condition ?? '', ...(answer.columns ?? []))
    for (const row of answer.rows) {
      bits.push(row.says, ...(row.cells ?? []))
      for (const alternative of row.resolves ?? []) bits.push(alternative.label, alternative.records ?? '')
      for (const note of row.notes) {
        bits.push(note.says, note.detail ?? '')
        if (note.table !== undefined) bits.push(note.table.caption, ...note.table.head, ...note.table.rows.flat())
        for (const item of note.list ?? []) bits.push(item.what, item.says, item.flag ?? '')
      }
    }
  }

  return bits.join('\n')
}

/** Everything a runnable says before anybody presses the button. */
function declaredTextOf(run: Runnable): string {
  const bits = [run.question, run.button, run.returns, run.runs.bulk ?? '']

  for (const ask of run.runs.asks) {
    bits.push(ask.asks, ask.why, ask.costs ?? '')
    for (const field of ask.fields) bits.push(field.label, field.help ?? '', field.placeholder ?? '')
  }
  for (const agent of run.runs.agents) {
    bits.push(agent.reads, agent.doing, agent.title, agent.lead, agent.emptyBecause, ...(agent.columns ?? []))
  }

  return bits.join('\n')
}

/** The fifteen runs — eight chains and seven agents on their own — every branch of each. */
function everyRunSurface(): Surface[] {
  const surfaces: Surface[] = []

  for (const run of RUNS) {
    surfaces.push({ where: `declared · ${run.id}`, text: declaredTextOf(run) })

    for (const way of everyWayOfAsking(run)) {
      surfaces.push({ where: `${run.id} · ${way.label}`, text: textOf(work(run, way.answers)) })
    }
  }

  /*
    And the monthly check stood in every close the record holds. The rule about
    an all-clear is only ever reached by a month in which nothing fell, and
    which months those are is a property of the generated estate rather than of
    anything declared — so the sweep asks all of them rather than the one that
    happens to be current.
  */
  const monthly = SITUATION_RUNS.find((run) => run.id === 'perform-a-quality-check')!
  for (const period of periods) {
    surfaces.push({
      where: `perform-a-quality-check · ${period}`,
      text: textOf(work(monthly, fill(monthly, { period }), EMPTY_SESSION, period)),
    })
  }

  return surfaces
}

const RUN_SURFACES: readonly Surface[] = everyRunSurface()

/* ═══════════════════════════════════════════════ corpus three · every screen, opened */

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
const somePrecondition = capabilities.find((capability) => capability.kind !== 'agent')!

/**
 * An address, and what it has to have put on the screen.
 *
 * `shows` is the guard on everything this walk says about itself, and
 * `icons.test.tsx` learned it the hard way: an address is a string, an id can
 * stop resolving, and either turns a route that was meant to sweep a drawer
 * into a route that sweeps the list behind it — silently, with the address
 * still counted as visited and nothing found wrong on it. A page title is not
 * enough to catch that, because an address this environment does not recognise
 * still draws a screen with a title on it. Naming what should be there is what
 * makes such a route fail rather than quietly shrink the sweep.
 */
interface Address {
  name: string
  hash: string
  shows?: string
}

/** The addresses a selection can name, which are the only ones not counted off a list the model keeps. */
const DRAWERS: readonly Address[] = [
  { name: 'an attribute', hash: `#/requirements?sel=${someAttribute.id}`, shows: '.drawer' },
  { name: 'a register', hash: `#/sourcing?sel=${someRegister.id}`, shows: '.drawer' },
  { name: 'a delivering entity', hash: `#/sourcing?tab=entities&sel=${someEntity.id}`, shows: '.drawer' },
  { name: 'a data product', hash: `#/integration?sel=${someProduct.id}`, shows: '.drawer' },
  { name: 'a transformation step', hash: `#/integration?sel=${someStep.id}`, shows: '.drawer' },
  { name: 'a quality rule', hash: `#/quality?sel=${someRule.id}`, shows: '.drawer' },
  { name: 'a control', hash: `#/quality?tab=coverage&sel=${someControl.id}`, shows: '.drawer' },
  { name: 'an agent', hash: `#/to-be-built?sel=${someAgent.id}`, shows: '.drawer' },
  { name: 'a precondition', hash: `#/to-be-built?sel=${somePrecondition.id}`, shows: '.drawer' },
]

/** Every address a visitor can reach, counted out of the declarations rather than listed. */
function everyAddress(): Address[] {
  const routes: Address[] = []
  const at = (name: string, hash: string, shows?: string) => routes.push({ name, hash, shows })

  at(home.label, `#/${home.id}`)
  for (const entrance of entrances) at(entrance.label, `#/${entrance.id}`)
  for (const place of underneath) at(place.label, `#/${place.id}`)
  at(closing.label, `#/${CLOSING_ID}`)

  for (const block of blocks) {
    at(block.label, `#/${block.id}`)
    for (const tab of block.tabs) at(`${block.label} — ${tab.label}`, `#/${block.id}?tab=${tab.id}`)
  }
  at('a chain, walked', `#/quality?tab=lineage&node=${lineageNodeId('attribute', someCriticalDatum.id)}`)

  for (const action of ACTIONS) at(action.button, `#/${action.block}?do=${action.trigger}`)
  for (const situation of situations) {
    at(situation.title, `#/situations?sel=${situation.id}`, `[data-testid="action-${situation.id}"]`)
  }
  for (const run of SOLO_RUNS) at(run.button, `#/agents?sel=${run.id}`, `[data-testid="action-${run.id}"]`)

  const answering = (trigger: string) => ACTIONS.find((action) => action.answeredBy === trigger)!
  const run = answering('run')
  for (const path of RUN_PATHS) at(`Run · ${path}`, `#/${run.block}?do=run&path=${path}`)
  at('Run · a report chosen', `#/${run.block}?do=run&path=report&sel=${someReport.id}`, '[data-testid="run-report"]')

  const prove = answering('prove')
  for (const path of PROVE_PATHS) at(`Prove · ${path}`, `#/${prove.block}?do=prove&path=${path}`)
  at('Prove · a control assembled', `#/${prove.block}?do=prove&path=pack&sel=${someControl.id}`, '[data-testid="prove-pack-says"]')
  at(
    'Prove · a datum traced',
    `#/${prove.block}?do=prove&path=origin&sel=${lineageNodeId('attribute', someCriticalDatum.id)}`,
    '[data-testid="prove-chain"]',
  )

  const explore = answering('explore')
  for (const path of EXPLORE_PATHS) at(`Explore · ${path}`, `#/${explore.block}?do=explore&path=${path}&q=default`)

  const change = answering('change')
  for (const flow of CHANGE_FLOWS) at(`Change · ${flow}`, `#/${change.block}?do=change&flow=${flow}`)
  for (let step = 1; step <= MAX_STEP; step += 1) at(`the intake · step ${step}`, `#/${change.block}?do=change&flow=new&step=${step}`)
  at('Change · a report being changed', `#/${change.block}?do=change&flow=delta&demand=${someReport.id}`, '[data-testid="delta-unaffected"]')
  at('Change · an impact traced', `#/${change.block}?do=change&flow=source&demand=${someOrigin.nodeId}`, '[data-testid="impact-repairs"]')

  routes.push(...DRAWERS)
  return routes
}

const ADDRESSES = everyAddress()

/**
 * The text nodes rather than `textContent`, joined by line breaks.
 *
 * `textContent` runs two adjacent elements together with no space between them,
 * which manufactures sentences nobody wrote — and on a file whose whole subject
 * is which sentences exist, a fabricated one is the worst possible false
 * positive. Node by node, every run of text is one somebody wrote.
 */
function readableText(container: HTMLElement): string {
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT)
  const found: string[] = []

  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const text = (node.textContent ?? '').trim()
    if (text.length > 0) found.push(text)
  }

  return found.join('\n')
}

async function open(hash: string): Promise<HTMLElement> {
  clearUnlock()
  window.localStorage.clear()
  window.location.hash = hash

  const user = userEvent.setup()
  const { container } = render(createElement(App))
  await user.type(screen.getByLabelText('Password'), 'abn')
  await user.click(screen.getByRole('button', { name: 'Enter' }))
  return container
}

const SCREENS: Surface[] = []
/** The addresses that drew no screen of their own, or none of what they claimed to reach. */
const UNPROVEN: string[] = []

beforeAll(async () => {
  for (const address of ADDRESSES) {
    const container = await open(address.hash)
    const where = `${address.name} — ${address.hash}`

    SCREENS.push({ where, text: readableText(container) })
    if (container.querySelector('h1') === null) UNPROVEN.push(`${where} — no page title`)
    if (address.shows !== undefined && container.querySelector(address.shows) === null) {
      UNPROVEN.push(`${where} — never showed ${address.shows}`)
    }
    cleanup()
  }
}, 600_000)

/** Everything, for the rules that are about the environment rather than about one of its layers. */
function everySurface(): readonly Surface[] {
  return [...SOURCE, ...RUN_SURFACES, ...SCREENS]
}

describe('the sweep is looking at something', () => {
  /**
   * The first thing to pin, because every claim below is of the form *nothing
   * anywhere says X* and that is true of an instrument pointed at nothing. The
   * arithmetic is the model's own, on `icons.test.tsx`'s rule: a tab, an action
   * or a path added anywhere raises the floor, and the enumeration has to rise
   * with it or this fails.
   */
  test('it opens at least as many addresses as the model declares', () => {
    const declared =
      1 +
      entrances.length +
      underneath.length +
      1 +
      blocks.length +
      blocks.reduce((total, block) => total + block.tabs.length, 0) +
      ACTIONS.length +
      situations.length +
      SOLO_RUNS.length +
      RUN_PATHS.length +
      PROVE_PATHS.length +
      EXPLORE_PATHS.length +
      CHANGE_FLOWS.length +
      MAX_STEP +
      DRAWERS.length

    expect(new Set(SCREENS.map((surface) => surface.where)).size).toBeGreaterThanOrEqual(declared)
  })

  /**
   * AND EVERY ADDRESS DREW A SCREEN RATHER THAN THE SHELL AROUND ONE.
   *
   * A hash this environment does not recognise still renders the navigation,
   * the top bar and the closing strip, so *the container had text in it* is
   * true of an address that reached nothing at all. Two things are asked
   * instead: that a page title came up, and that the thirty-odd addresses which
   * carry a subject put the panel that subject was for on the screen. Without
   * the second, an id that stopped resolving would leave this walk sweeping the
   * list behind the drawer and reporting the address as visited.
   */
  test('every address it opened drew its own screen, and reached what it claimed to reach', () => {
    expect(UNPROVEN).toEqual([])
  })

  test('it runs every chain and every run an agent can be given on its own', () => {
    const ran = new Set(RUN_SURFACES.map((surface) => surface.where.split(' · ')[0]))
    for (const run of RUNS) expect([...ran]).toContain(run.id)
  })

  test('it reads every shippable module under src', () => {
    expect(SOURCE.length).toBeGreaterThan(100)
    for (const file of ['model/capabilities.ts', 'situations/sourceADataGap.ts', 'model/bankProfile.ts']) {
      expect(SOURCE.map((surface) => surface.where)).toContain(file)
    }
  })
})

/* ═════════════════════════════════════════════════════════════════════════ */
/*  ONE · NO AGENT APPEALS TO A REQUIREMENT THAT DOES NOT EXIST              */
/* ═════════════════════════════════════════════════════════════════════════ */

/**
 * §9's first rule, and the one with the highest cost of being wrong: a room
 * full of people who work in this trade will take *the supervisor requires a
 * golden source* at face value, act on it, and find out in an inspection that
 * it is written nowhere. The two examples the design gives are the two that
 * come up: nobody requires a golden source, and BCBS 239 does not contain the
 * word *lineage*. What is genuinely required — named owners, one definition
 * used consistently, and a path traceable at attribute level, that last one the
 * ECB's from May 2024 — is what the screens actually argue from.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * THE CLAIM AS A SHAPE
 * ─────────────────────────────────────────────────────────────────────────
 *
 * Three parts in one sentence: something that speaks with authority, a verb of
 * obligation, and one of the things §9 says nothing obliges. A sentence with
 * all three is the forbidden claim **unless it denies it before it says it** —
 * and the ordering is what makes the denial test worth anything. *"It cannot
 * tell you that the supervisor requires a golden source"* denies first and then
 * quotes; *"the supervisor requires a golden source, though no rule names
 * one"* asserts first and hedges after, which is how the claim survives being
 * read aloud in a meeting. A denial anywhere in the sentence would call both of
 * those safe.
 */
const AUTHORITY = /\b(supervisors?|supervisory|regulators?|BCBS ?239|ECB|EBA|Basel|regulations?|the rules?|requirements?|obligations?)\b/i
const OBLIGES = /\b(requires?|required|requiring|requirements?|demands?|obliges?|obliged|obliging|obligations?|mandates?|prescribes?|insists?|imposes?|compels?|expects?|asks for|asking for|calls for)\b/i
const NEVER_OBLIGED = /\b(golden sources?|lineage|authoritative|registers? of record)\b/i
const DENIAL = /\b(no|not|never|nothing|nowhere|none|cannot|can’t|can't|neither|without|forbids?|refuses?|denies)\b/i

/** Whether this sentence appeals to a requirement that does not exist. */
function appealsToARequirement(sentence: string): boolean {
  if (!AUTHORITY.test(sentence) || !NEVER_OBLIGED.test(sentence)) return false

  const verb = sentence.search(OBLIGES)
  if (verb < 0) return false

  return !DENIAL.test(sentence.slice(0, verb))
}

/** Every sentence anywhere that has all three parts, denial or not. */
function everyAppeal(): { where: string; sentence: string; denied: boolean }[] {
  return everySurface().flatMap((surface) =>
    sentences(surface.text)
      .filter((sentence) => AUTHORITY.test(sentence) && NEVER_OBLIGED.test(sentence) && OBLIGES.test(sentence))
      .map((sentence) => ({ where: surface.where, sentence, denied: !appealsToARequirement(sentence) })),
  )
}

describe('no agent appeals to a requirement that does not exist', () => {
  test('nothing anywhere says an authority requires a golden source, or lineage, or a register of record', () => {
    const asserted = everyAppeal()
      .filter((appeal) => !appeal.denied)
      .map((appeal) => `${appeal.where} — ${appeal.sentence}`)

    expect(asserted).toEqual([])
  })

  /**
   * AND THE INSTRUMENT CAN SEE THE SHAPE IT IS LOOKING FOR.
   *
   * *Nothing asserted it* is also true of a matcher that matches nothing, and
   * this one is three regular expressions deep. The environment argues about
   * these requirements at length — that is the whole point of arguing about
   * them — so the sweep must find the sentences that do, and find them denied.
   * If a refactor ever left this at nought, the test above would be green over
   * an environment it had stopped reading.
   */
  test('and the sweep finds the sentences that do deny it, so it is reading something', () => {
    const denied = everyAppeal().filter((appeal) => appeal.denied)

    expect(denied.length).toBeGreaterThanOrEqual(4)
    expect(new Set(denied.map((appeal) => appeal.where)).size).toBeGreaterThanOrEqual(2)
  })

  /**
   * THE SECOND HALF OF §9'S FIRST RULE, WHICH IS NOT A REQUIREMENT VERB AT ALL.
   *
   * *BCBS 239 requires lineage* is one way to attribute lineage to Basel and
   * the least likely one to be typed. *BCBS 239's lineage expectation*, *lineage
   * under 239*, *the 239 lineage principle* are the others, and none of them
   * contains a verb of obligation. So the second pin drops the verb entirely:
   * any sentence that names the Basel committee's standard **and** lineage has
   * to carry a denial, because there is no true sentence joining those two that
   * does not. The attribute-level requirement is real and it is the ECB's.
   */
  test('nothing attributes lineage to Basel', () => {
    const attributed = everySurface().flatMap((surface) =>
      sentences(surface.text)
        .filter((sentence) => /\b(BCBS ?239|Basel)\b/i.test(sentence) && /\blineage\b/i.test(sentence))
        .filter((sentence) => !DENIAL.test(sentence))
        .map((sentence) => `${surface.where} — ${sentence}`),
    )

    expect(attributed).toEqual([])
  })

  /**
   * AND THE AGENTS WHOSE SUBJECT IS EXACTLY THE TEMPTATION CARRY THE DENIAL
   * THEMSELVES.
   *
   * The two rules above are negative — they say a sentence is nowhere. This is
   * the positive half, and it is the one that survives somebody deleting the
   * argument instead of reversing it: an agent whose whole job is to name the
   * register of record for a datum, or to walk a chain back to one, is the
   * agent a reader will assume is acting under an obligation. So the denial is
   * required of it, in `capabilities.ts`'s *what it cannot do*, where §9's
   * rules are attached to the agent that carries them and cannot be defaulted.
   *
   * Which agents those are is read off the catalogue rather than listed: an
   * agent is asked this question exactly when its own purpose names the thing
   * §9 says is not required. A thirteenth agent about golden sources is asked
   * the day it is declared.
   */
  test('every agent whose work is a golden source or a lineage says on itself that neither is required', () => {
    const tempted = agents().filter((agent) => /golden source|lineage/i.test(`${agent.name} ${agent.purpose}`))
    expect(tempted.length).toBeGreaterThanOrEqual(2)

    for (const agent of tempted) {
      const boundary = whatItCannotDo(agent.id).join(' ')
      expect(boundary, agent.name).toMatch(AUTHORITY)
      expect(boundary, agent.name).toMatch(NEVER_OBLIGED)
      expect(boundary, agent.name).toMatch(DENIAL)
    }
  })
})

/* ═════════════════════════════════════════════════════════════════════════ */
/*  TWO · PRECISION IS A TRAP AND IS SHOWN AS ONE                            */
/* ═════════════════════════════════════════════════════════════════════════ */

/**
 * The field that looks like a formatting choice and is a materiality threshold.
 * Answered as a formatting choice it is answered **upwards** — *to the unit*
 * reads as more diligent than *to the thousand* — and the band the bank is
 * judged inside narrows with it, until differences that were always going to be
 * there start arriving as breaks. §9's word for that is **manufactures
 * failures**, and it is a failure the bank makes for itself by being careful.
 *
 * Two halves, and both are pinned: the field says so, and the run behaves that
 * way. A warning on a field that changed nothing would be a decoration, and a
 * threshold that moved a figure with no warning on it would be the trap with
 * the sign taken down.
 */

/** Everywhere a visitor is asked about the precision, wherever it is declared. */
function precisionFields(): { where: string; text: string }[] {
  const found: { where: string; text: string }[] = []

  for (const field of bankProfileFields) {
    found.push({
      where: `registered · ${field.id}`,
      text: [field.label, field.why, field.warning ?? ''].join(' '),
    })
  }
  for (const run of RUNS) {
    for (const field of everyField(run)) {
      found.push({ where: `${run.id} · ${field.id}`, text: [field.label, field.help ?? ''].join(' ') })
    }
  }

  return found.filter((field) => /\bprecision\b/i.test(field.text))
}

/** The runs that read what the bank declared its precision to be. */
function runsReadingPrecision(): Runnable[] {
  const readers = bankProfileField('declared-precision').readBy

  return RUNS.filter((run) => run.runs.agents.some((agent) => readers.includes(agent.capabilityId)))
}

function atPrecision(run: Runnable, answers: Record<string, string | string[]>, option: string): ActionOutcome {
  return work(run, answers, withBankProfileValue(EMPTY_SESSION, 'declared-precision', { kind: 'choice', option }))
}

/** Rows the chain is saying nothing accounts for — the shape a manufactured failure arrives in. */
function unaccountedRows(outcome: ActionOutcome): number {
  return Object.values(outcome).reduce(
    (total, answer) => total + answer.rows.filter((row) => row.standing === 'uncited').length,
    0,
  )
}

describe('precision is a trap and is shown as one', () => {
  /**
   * ASKED OF EVERY PLACE THE QUESTION IS PUT, NOT OF THE ONE THAT WAS BUILT
   * FIRST.
   *
   * There are two today — the registered precision itself and the tolerance
   * basis that reads it inside the reconciliation — and they are found by
   * looking for the word rather than by being listed, so a third one asked in a
   * situation built next year is held to the same thing. Both halves of the
   * sentence are required, because either alone is the wrong lesson: *it is a
   * threshold* without the consequence is a definition, and *it manufactures
   * failures* without *not a formatting choice* leaves the reader believing
   * they were asked how to round.
   */
  test('every field that asks about the precision says it is a threshold and not a way of rounding', () => {
    const asked = precisionFields()
    expect(asked.length).toBeGreaterThanOrEqual(2)

    for (const field of asked) {
      expect(field.text, field.where).toMatch(/threshold/i)
      expect(field.text, field.where).toMatch(/not a (presentation|formatting|rounding)|rather than a (presentation|formatting|rounding)/i)
      expect(field.text, field.where).toMatch(/manufactur\w*\s+(failures?|breaks?|differences?)/i)
    }
  })

  /**
   * AND THE OTHER PROHIBITION ON THE SAME FIELD, WHICH IS THE ONE THAT IS
   * LITERAL IN THE SOURCE.
   *
   * §9 puts two things under this heading and only the first is about the
   * dropdown. The second is that no figure may ever be adjusted so that a total
   * appears to add up — a sentence the source states in as many words, and the
   * one somebody reaches for the moment a bridge leaves a residual they cannot
   * name. It belongs beside the precision because both are the same
   * temptation from opposite ends: narrow the band until the difference is a
   * break, or move the figure until there is no difference.
   */
  test('and the registered precision carries the prohibition on moving a figure to make a total add up', () => {
    const warning = bankProfileField('declared-precision').warning ?? ''

    expect(warning).toMatch(/no figure may (ever )?be adjusted|never be adjusted/i)
    expect(warning).toMatch(/add(s)? up/i)
  })

  /**
   * THE TRAP AS ARITHMETIC, OVER EVERY CHAIN THAT READS THE FIELD.
   *
   * The claim is directional and that is what makes it checkable without
   * pinning a figure: narrowing your own band cannot reduce the number of
   * things that fall outside it. So across the three precisions the bank can
   * declare, the count of differences nothing accounts for may only rise as the
   * declaration gets finer — same estate, same causes, same remainder, a
   * different verdict — and it has to rise somewhere, or the field is a
   * decoration and the warning above is about nothing.
   */
  test('declaring a finer precision can only ever add breaks, and adds them somewhere', () => {
    const reading = runsReadingPrecision()
    expect(reading.length).toBeGreaterThan(0)

    let rose = 0

    for (const run of reading) {
      for (const way of everyWayOfAsking(run)) {
        const coarse = unaccountedRows(atPrecision(run, way.answers, 'millions'))
        const middle = unaccountedRows(atPrecision(run, way.answers, 'thousands'))
        const fine = unaccountedRows(atPrecision(run, way.answers, 'units'))

        expect(middle, `${run.id} · ${way.label} · thousands against millions`).toBeGreaterThanOrEqual(coarse)
        expect(fine, `${run.id} · ${way.label} · units against thousands`).toBeGreaterThanOrEqual(middle)
        if (fine > coarse) rose += 1
      }
    }

    expect(rose).toBeGreaterThan(0)
  })
})

/* ═════════════════════════════════════════════════════════════════════════ */
/*  THREE · PASSING VALIDATION IS NOT PROOF OF CORRECTNESS                   */
/* ═════════════════════════════════════════════════════════════════════════ */

/**
 * The one sentence a monitoring screen most wants to print, and §9 forbids
 * printing it plain. *Every check passed* is a fact about the checks and is
 * read as a fact about the figures. Of the published validation rules, some
 * have been deactivated because they were found to be wrong, some cannot be
 * expressed as a machine check at all, and in a handful of open defects the
 * instruction from the supervisor is to file a figure known to be wrong with an
 * explanation beside it. A close where nothing fell is a close where nothing
 * that is still switched on and can be automated found anything, which is a
 * much smaller statement and the only one the environment is entitled to.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * WHAT THIS FOUND, AND WHAT WAS CHANGED BECAUSE OF IT
 * ─────────────────────────────────────────────────────────────────────────
 *
 * The environment did make the claim plain. Two places said it — the block's
 * empty state, *"Every check in force at that close passed at every entity that
 * was delivering. Nothing fell."*, and the headline for a close with no
 * deviations — and the caveat existed only in the monitoring agent's *what it
 * cannot do*, behind a button. That is the qualification on a second surface,
 * which is the shape §9 is about: nobody who reads the reassurance is the
 * person who opens the panel. Both now carry the short form of the caveat,
 * from one constant in `dqRules.ts`, and the full three grounds stay on the
 * agent where the argument belongs.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * WHY THE UNIT IS THE SCREEN
 * ─────────────────────────────────────────────────────────────────────────
 *
 * Three blocks on the monthly check can each say nothing fell, because each is
 * explaining why *it* has no rows and the second and third follow from the
 * first. Requiring the caveat in all three would put the same paragraph on one
 * screen three times, which is the note this project has been given five times
 * and answered wrongly four of them. §9 says the environment may not *present*
 * it as reassurance, and what is presented is a screen.
 */
const ALL_CLEAR =
  /\b(?:all|every|each)\b[^.!?]{0,80}\b(?:checks?|rules?|validations?)\b[^.!?]{0,80}\bpassed\b|\bevery one of (?:them|the [\d,]+ [a-z]+)\b[^.!?]{0,40}\bpassed\b|\bnothing fell\b|\bnone of (?:them|the checks) fell\b/i

/** The two grounds the caveat has to carry wherever the claim is made. */
const DEACTIVATED = /deactivated as wrong|deactivated as incorrect|deactivated because|switched off as wrong/i
const UNENFORCEABLE = /not machine enforceable|cannot be made into a machine check|not machine-enforceable|no machine check/i

function surfacesClaimingAllClear(): Surface[] {
  return [...RUN_SURFACES, ...SCREENS].filter((surface) => ALL_CLEAR.test(surface.text))
}

describe('passing validation is not proof of correctness', () => {
  /**
   * The claim exists somewhere, or everything below is a rule about nothing.
   * It is a real month's real answer and it should exist — an environment that
   * could not say a close came back clean would be lying in the other
   * direction.
   */
  test('the environment does say, somewhere, that everything passed', () => {
    expect(surfacesClaimingAllClear().length).toBeGreaterThan(0)
  })

  test('and nowhere says it without saying, on the same screen, what passing is not', () => {
    const unqualified = surfacesClaimingAllClear()
      .filter((surface) => !(DEACTIVATED.test(surface.text) && UNENFORCEABLE.test(surface.text)))
      .map((surface) => surface.where)

    expect(unqualified).toEqual([])
  })

  /**
   * AND THE FULL ARGUMENT IS ON THE AGENT THAT MAKES THE CLAIM.
   *
   * The short form beside the all-clear carries two of §9's three grounds,
   * because a screen is not where a reader is given the third — that in a
   * handful of open defects the supervisor's own instruction is to file a
   * figure known to be wrong with an explanation. That belongs where every
   * other one of §9's rules is kept: in *what it cannot do*, which
   * `capabilities.ts` refuses to leave empty and which is therefore the one
   * place a limit cannot be dropped by accident.
   *
   * Which agent is asked is read off the chains rather than named: whichever
   * agent reports on a month's checks is the one making the claim.
   */
  test('every agent that reports a clean set of checks carries all three grounds itself', () => {
    /*
      The agent that *makes* the claim, not every agent standing near one. Three
      blocks on the monthly check say nothing fell and only the first is
      reporting on the checks — the other two are saying why they have no rows,
      which follows from the first and is not a verdict on the month. The
      verdict is the universal one, over the checks, in so many words, and it is
      that block's agent that has to be able to defend it.
    */
    const verdict = /\b(?:all|every|each)\b[^.!?]{0,80}\b(?:checks?|rules?|validations?)\b[^.!?]{0,80}\bpassed\b/i

    const claiming = new Set(
      RUNS.flatMap((run) => run.runs.agents)
        .filter((agent) => verdict.test([agent.title, agent.lead, agent.emptyBecause, agent.doing, agent.reads].join(' ')))
        .map((agent) => agent.capabilityId),
    )

    expect(claiming.size).toBeGreaterThan(0)

    for (const capabilityId of claiming) {
      const boundary = whatItCannotDo(capabilityId).join(' ')
      const name = capabilityById(capabilityId).name

      expect(boundary, name).toMatch(/passing (means|is) (correct|proof)|not proof/i)
      expect(boundary, name).toMatch(DEACTIVATED)
      expect(boundary, name).toMatch(UNENFORCEABLE)
      expect(boundary, name).toMatch(/known to be wrong|wrong figure|figure known/i)
    }
  })
})


/* ═════════════════════════════════════════════════════════════════════════ */
/*  FOUR · CRITICALITY IS NEVER COMPUTED                                     */
/* ═════════════════════════════════════════════════════════════════════════ */

/**
 * No score, no formula, no weighting of eight dimensions into a number. §9 says
 * it in three words and §5 says why: every organisation that has tried to build
 * a formula for this abandoned it. What the environment holds is a rating
 * somebody recorded and has to be able to defend, and what it does with it is
 * **read** it.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * READING IS NOT DERIVING, AND THE DIFFERENCE IS NOW LOAD-BEARING
 * ─────────────────────────────────────────────────────────────────────────
 *
 * Two of the tasks on this branch made the rating move real figures — what gets
 * a check written for it, what escalates, what a chain is walked back for. That
 * is reading two registers against each other, which is exactly what a
 * registered fact is for, and it means the rating is no longer inert. An inert
 * value is the easiest thing in the world to leave uncomputed; a value that
 * decides things is the one somebody eventually wants a default for, and a
 * default that looks at the estate is a formula.
 *
 * So the boundary is pinned at both ends. **It moves things**, or the field is
 * a decoration and the rest of this is a rule about nothing. **And what moves
 * them is the value that was registered**, through a door that cannot see
 * anything else — which is what `registeredRating` is, and why it is asked here
 * with the whole of the rest of the registered profile filled in around it.
 *
 * `bankProfile.test.ts` pins the identity at the overlay: every value, and
 * every pair, arriving back unchanged. What is added here is the two ends that
 * file cannot see — the vocabulary, over everything the environment renders,
 * and the chains, which is where the rating is now actually used.
 *
 * **What is deliberately not pinned, and why.** *The outcome never names a
 * rating other than the registered one* looks like the obvious claim and is
 * unaskable: this estate flags data as **critical data elements**, which is a
 * property of the datum and not the bank's rating of its data, and the word is
 * the same word. A sweep for a stray *Critical* finds seventeen attributes
 * carrying a flag that has nothing to do with §9. Saying so is better than a
 * matcher tuned until it went quiet.
 */
const RATING_LABELS = optionsFor(bankProfileField('criticality')).map((option) => option.label)

/** Every value one registered fact can hold, so the door below can be asked with the rest of the profile around it. */
function everyValueOf(field: Field): FieldValue[] {
  const shape = valueKindOf(field.kind)
  if (shape === null) return []

  switch (shape) {
    case 'choice':
      return optionsFor(field).map((option) => ({ kind: 'choice', option: option.id }))
    case 'choices':
      return optionsFor(field).map((option) => ({ kind: 'choices', options: [option.id] }))
    case 'amount':
      return [{ kind: 'amount', amount: 1_000_000, unit: field.unit ?? 'EUR' }]
    case 'measure':
      return [{ kind: 'measure', amount: 1_000_000, unit: field.unit ?? 'EUR', basis: optionsFor(field)[0]?.id ?? '' }]
    case 'period':
      return [{ kind: 'period', period: AT }]
    case 'text':
      return [{ kind: 'text', text: 'whatever a person typed' }]
  }
}

/**
 * The shapes a computed criticality would arrive in.
 *
 * *Points* was in this list and came straight back out: the lexicon is full of
 * *point-in-time*, which is a measurement basis and not a score, and a rule
 * that fires on it is a rule nobody will keep.
 */
const A_COMPUTATION = /\b(score|scored|scoring|formula|weighted|weighting|percentile|computed|calculated|derived|out of ten)\b/i

describe('criticality is never computed', () => {
  /**
   * ASKED SENTENCE BY SENTENCE OVER EVERYTHING, INCLUDING THE DENIALS.
   *
   * The environment talks about this a great deal — the field warns about it,
   * the agents' boundaries name it — and several of those sentences put the
   * rating and a formula in the same breath. So the rule cannot be *these two
   * ideas never meet*; it is that where they meet, the sentence denies it. Same
   * shape as the first rule of §9 and for the same reason: what arrives one day
   * is not the forbidden sentence but a near neighbour of it, written by
   * somebody explaining something else.
   */
  test('nothing anywhere presents a criticality as a score, a formula or a derivation', () => {
    const computed = everySurface().flatMap((surface) =>
      sentences(surface.text)
        .filter((sentence) => /criticalit\w*/i.test(sentence) && A_COMPUTATION.test(sentence))
        .filter((sentence) => !DENIAL.test(sentence))
        .map((sentence) => `${surface.where} — ${sentence}`),
    )

    expect(computed).toEqual([])
  })

  /**
   * And the sweep is meeting the subject rather than missing it. *Nothing
   * presents it as a score* is true of an environment that never mentions the
   * rating at all, and this one mentions it on the field, in four agents'
   * boundaries, in the block of registered facts and in the dossier a chain
   * produces.
   */
  test('and it meets the criticality all over the environment, so it is reading something', () => {
    const met = everySurface().filter((surface) => /criticalit\w*/i.test(surface.text))

    expect(met.length).toBeGreaterThanOrEqual(10)
    expect(met.filter((surface) => SCREENS.includes(surface)).length).toBeGreaterThan(0)
  })

  /**
   * WHEREVER IT IS ASKED, IT IS ASKED AS A JUDGEMENT AND NOT AS A QUANTITY.
   *
   * A number box called *criticality* would be a formula with the arithmetic
   * left to the visitor, and it would satisfy every sentence-level rule above
   * while doing the thing §9 forbids. So every field anywhere in the
   * environment whose subject is the criticality is required to be a choice
   * between the four ratings and nothing else, and to say on itself that no
   * formula produces one — found by looking rather than by being listed, so a
   * ninth situation that asks it again is held to the same thing.
   */
  test('every field that asks for a criticality offers the four ratings, no scale, and says no formula makes one', () => {
    const asked: { where: string; kind: string; options: string[]; warns: string }[] = []

    for (const field of bankProfileFields) {
      if (!/criticalit/i.test(`${field.id} ${field.label}`)) continue
      asked.push({
        where: `registered · ${field.id}`,
        kind: field.kind,
        options: optionsFor(field).map((option) => option.label),
        warns: field.warning ?? '',
      })
    }
    for (const run of RUNS) {
      for (const field of everyField(run)) {
        if (!/criticalit/i.test(`${field.id} ${field.label}`)) continue
        asked.push({
          where: `${run.id} · ${field.id}`,
          kind: field.kind,
          options: (field.options?.() ?? []).map((option) => option.label),
          warns: field.help ?? '',
        })
      }
    }

    expect(asked.length).toBeGreaterThan(0)
    for (const field of asked) {
      expect(field.kind, field.where).not.toBe('number')
      expect(field.options, field.where).toEqual(RATING_LABELS)
      for (const label of field.options) expect(label, field.where).not.toMatch(/\d/)
      expect(field.warns, field.where).toMatch(/formula/i)
      expect(field.warns, field.where).toMatch(DENIAL)
    }
  })

  /**
   * THE DOOR THE CHAINS READ IT THROUGH, ASKED WITH EVERYTHING ELSE FILLED IN.
   *
   * `registeredRating` is where a situation turns what the bank answered into
   * the rating it works with, and *not computed* is an identity through it: the
   * word that comes out is the word that went in, and the absence of an answer
   * comes out as the absence of an answer rather than as a guess. The other
   * seven registered facts are set to every value they can take while it is
   * asked, because the derivation that would quietly appear here is the one
   * that looked at the perimeter, or the materiality, or the framework, and
   * filled in a rating for a bank that had not given one.
   */
  test('the rating a chain reads is the one that was registered, whatever else the bank has registered', () => {
    for (const option of optionsFor(bankProfileField('criticality'))) {
      expect(registeredRating({ criticality: { kind: 'choice', option: option.id } })).toBe(option.id)
    }

    expect(registeredRating(undefined)).toBe('not rated')
    expect(registeredRating({})).toBe('not rated')
    expect(registeredRating({ criticality: { kind: 'choice', option: 'catastrophic' } })).toBe('not rated')

    /* And nothing else the bank registered can reach it. */
    for (const other of bankProfileFields.filter((field) => field.id !== 'criticality')) {
      for (const value of everyValueOf(other)) {
        expect(registeredRating({ [other.id]: value }), `${other.id} alone`).toBe('not rated')
        expect(
          registeredRating({ [other.id]: value, criticality: { kind: 'choice', option: 'unimportant' } }),
          `${other.id} beside a registered rating`,
        ).toBe('unimportant')
      }
    }
  })

  /**
   * AND IT MOVES REAL FIGURES, WHICH IS WHAT MAKES ALL OF THE ABOVE WORTH
   * ASKING.
   *
   * Asked of the set rather than of each chain, and that is a judgement worth
   * writing down. Of the five runs whose agents declare they read the rating,
   * two move with it on every way of being asked and three do not move under
   * the answers this sweep supplies — which is a fact about those answers as
   * much as about those chains, and pinning *each* of them would be pinning
   * this file's own fixtures rather than §9. What §9 needs is that the rating
   * is not a decoration, and two chains changing what they return is that.
   */
  test('and the registered rating changes what the chains that read it come back with', () => {
    const readers = bankProfileField('criticality').readBy
    const reading = RUNS.filter((run) => run.runs.agents.some((agent) => readers.includes(agent.capabilityId)))
    expect(reading.length).toBeGreaterThan(0)

    const moving = reading.filter((run) =>
      everyWayOfAsking(run).some((way) => {
        const said = optionsFor(bankProfileField('criticality')).map((option) =>
          textOf(work(run, way.answers, withBankProfileValue(EMPTY_SESSION, 'criticality', { kind: 'choice', option: option.id }))),
        )
        return new Set(said).size > 1
      }),
    )

    expect(moving.length).toBeGreaterThanOrEqual(2)
  })
})

/* ═════════════════════════════════════════════════════════════════════════ */
/*  FIVE · WHERE THE RULES ARE SILENT, THE ENVIRONMENT SAYS SO               */
/* ═════════════════════════════════════════════════════════════════════════ */

/**
 * Four holes in the framework, named in §9, and showing them is the whole
 * point: **no threshold** decides when a change to a source is material · **no
 * notice period** says how long a consumer gets before it takes effect · **no
 * retention obligation** says how long reference data must be kept · and
 * between the two returns everybody wants to tie there is **no validation
 * rule** at all. A number in any of those places would be invented, and an
 * invented number is indistinguishable on screen from a required one.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * ONE OF THE FOUR IS NOT NAMED ANYWHERE, AND THAT IS WRITTEN DOWN AS ITSELF
 * ─────────────────────────────────────────────────────────────────────────
 *
 * Three of them are on a screen. **The retention one is on none.** Retiring a
 * source is described, correctly, as an exit, lifecycle and retention problem
 * rather than a heavier schema change — but nowhere does the environment say
 * that how long the data has to be kept afterwards is not written down
 * anywhere, which is the silence §9 actually names.
 *
 * It would have taken one clause on the source-impact screen to close, and that
 * clause is deliberately not written. The instruction for this task was to say
 * so rather than to invent one, and it is right: a silence named by the test
 * that was supposed to find it is a silence the build never actually decided to
 * show. It belongs to whoever builds the retirement path, beside the exit
 * strategy and the named alternative, where a reader has a reason to care.
 *
 * So the assertion below is written as *these three and not the fourth*, in so
 * many words. It fails if one of the three ever stops being said, **and it
 * fails if the fourth starts being said** — at which point the person who added
 * it moves it across, and the environment and this file agree again. A test
 * that had quietly asked about three would have reported green over a hole, and
 * a `todo` would have reported nothing at all. See *Known and accepted* in
 * `docs/WHAT-A-STRANGER-NOTICED.md`.
 */
const SILENCES: readonly { what: string; named: RegExp }[] = [
  { what: 'no threshold for a change to a source', named: /no quantitative threshold/i },
  { what: 'no notice period for warning a consumer', named: /no (published )?notice period/i },
  {
    what: 'no retention obligation for reference data',
    named: /no retention (obligation|requirement|period)|how long .{0,40}(must|has to) be (kept|retained)/i,
  },
  { what: 'no validation rule between the two returns', named: /no validation rule/i },
]

describe('where the rules are silent, the environment says so', () => {
  /**
   * Read over what a visitor can actually read — the runs and the screens —
   * rather than over the source. A silence written in a module and rendered
   * nowhere is not the environment saying anything.
   */
  const readable = () => [...RUN_SURFACES, ...SCREENS]

  const namesIt = (silence: (typeof SILENCES)[number]) => readable().filter((surface) => silence.named.test(surface.text))

  test('§9 names four silences, and all four are asked about here', () => {
    expect(SILENCES).toHaveLength(4)
  })

  test('three of the four are named on a screen, and the fourth is named nowhere', () => {
    const named = SILENCES.filter((silence) => namesIt(silence).length > 0).map((silence) => silence.what)

    expect(named).toEqual([
      'no threshold for a change to a source',
      'no notice period for warning a consumer',
      'no validation rule between the two returns',
    ])
  })

  /**
   * AND A FIGURE STANDING BESIDE A SILENCE IS MARKED AS NOT BEING THE ANSWER.
   *
   * The failure this guards against is not forgetting to mention the hole; it
   * is mentioning it and filling it in the same breath. *There is no notice
   * period, so give them ten working days* is read as a rule by anybody moving
   * at the speed people read at, and the environment would have invented an
   * obligation while saying it was not obliged to.
   *
   * The two sentences that actually do stand beside a figure do the opposite,
   * and between them they are the two legitimate framings. On the notice period
   * the figure is named as **one precedent**, with the functional test — long
   * enough that the consumer can object before it takes effect — given as
   * better than any number. On the threshold it is **the figure this bank
   * registered**, said in those words, immediately before the sentence saying
   * no threshold exists in the regulation at all. A number that is somebody's
   * own decision, or somebody else's precedent, is not an invented obligation;
   * a number with nothing beside it is. So the rule is that a figure may stand
   * beside a silence only with something saying whose figure it is.
   *
   * The second of those was found by this test failing on it, which is worth
   * recording: the first version of the marker list held only *precedent*, and
   * a screen that was doing exactly the right thing failed. The list grew to
   * admit the right thing rather than the rule being softened.
   *
   * **This deliberately replaced a weaker test.** *The sentence carries a
   * denial* was the first version and it passed for the wrong reason: every one
   * of the four matchers contains the word *no*, so the denial it was checking
   * for was the one it had matched on. A test that cannot fail is worse here
   * than no test, because it will be believed.
   */
  test('and a figure standing beside a silence is marked as a precedent rather than as the rule', () => {
    /*
      A figure of the kind the silence is about — an amount, a share, a span of
      time — rather than any number at all. A count of rows is a count of rows:
      *20 of them carry a difference nothing you expected names* stands in a
      sentence that names a silence and offers nothing in its place, and an
      earlier version of this test flagged it, which would have taught whoever
      met it that the rule was noise.
    */
    const A_FIGURE =
      /\b[\d,.]+\s*(%|per cent|EUR|working days|days|weeks|months|years)\b|\b(one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty|sixty|ninety)\s+(working days|days|weeks|months|years)\b/i

    const marked =
      /precedent|for example|illustrative|rather than a number|better than any number|nobody requires|this bank (registered|has registered|set|has set)|you registered|your own/i
    let met = 0

    for (const silence of SILENCES) {
      for (const surface of namesIt(silence)) {
        for (const sentence of sentences(surface.text).filter((candidate) => silence.named.test(candidate))) {
          if (!A_FIGURE.test(sentence)) continue
          met += 1
          expect(sentence, `${silence.what} — ${surface.where}`).toMatch(marked)
        }
      }
    }

    /* And two of them do stand beside a figure, or the rule above is about nothing. */
    expect(met).toBeGreaterThanOrEqual(2)
  })

  /**
   * AND THE SILENCE IS SAID ONCE ON THE SCREEN THAT SAYS IT.
   *
   * §9's rule is that the environment says where the rules are silent, and this
   * project's standing rule about copy is that a screen which says a thing
   * twice is a screen arguing with the reader. Both of the silences that reach
   * a run's own answer are already held to this — the reconciliation says it
   * once, by name, and its own file says why — so it is asked of all of them
   * rather than of the one that was thought of.
   */
  test('and no screen says the same silence to a reader more than once', () => {
    for (const silence of SILENCES) {
      for (const surface of namesIt(silence)) {
        const said = sentences(surface.text).filter((sentence) => silence.named.test(sentence))

        expect(said.length, `${silence.what} — ${surface.where} — ${said.join(' | ')}`).toBe(1)
      }
    }
  })
})
