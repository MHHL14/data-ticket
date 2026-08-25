import { isDestination, isWayIn, type Destination, type Landing } from './model/destinations'
import { isBlockTab } from './model/blocks'
import { CURRENT_PERIOD, isPeriod, type Period } from './model/periods'
import { actionFor } from './model/actions'
import type { BlockId, TriggerId } from './model/types'

/**
 * View state lives in the URL because a finding nobody can send to a
 * colleague dies in the session. A hash route rather than a path route:
 * this is a static deployment with no rewrite rules, so a path route would
 * 404 on refresh, and a 404 in a demo costs more than the neatness of a
 * clean URL.
 */

export interface ViewState {
  /**
   * Where the visitor is. The front door · one of the two ways in · one of the
   * four blocks · one of the three destinations underneath them · or the
   * closing screen. See `model/destinations.ts` for why each of those groups is
   * its own kind rather than one widened list, and for why a way in — Explore,
   * Change, Run, Prove — is not among them: an address may still name one, and
   * `parseHash` rewrites it into the block that owns the work.
   */
  destination: Landing
  selected: string | null
  /**
   * THE MONTH A QUESTION WAS ASKED AT — WHERE A QUESTION ASKS ONE AT ALL.
   *
   * This was `period: Period`, set from a switch in the top right, and it made
   * every screen in the environment read as *the state of June 2026*. The
   * estate is not period-bound: an attribute, a lexicon term, a register and a
   * delivery agreement simply exist. Only some **questions** are — what
   * arrived, what ran, what held at the time — and a frame that put a month
   * around all of them made the ones that genuinely have a month
   * indistinguishable from the ones that do not.
   *
   * So it is optional, and it is written only where the screen actually asks:
   * see `asksAPeriod`. Absent means the question has no month in it, and every
   * figure on such a screen is counted at the latest close and **names that
   * close in its own sentence** — a reader who cannot see a control must never
   * be left working out which month a number belongs to.
   *
   * Optional rather than defaulted for the reason `tab` is: a view object
   * carrying a period on every screen in the environment would make the
   * round-trip through the URL stop being an identity, and would leave the
   * ambient switch in place under a different name.
   *
   * Every reader goes through `periodAsked`, so there is exactly one place
   * where "no month was asked for" becomes "the latest close".
   */
  askedPeriod?: Period
  query: string
  /**
   * Which tab within the block, where the block has tabs.
   *
   * Optional rather than nullable, and that is the whole shape of it: most
   * destinations have no tabs at all, so a `tab: null` on six of the seven
   * would be a field that means "not applicable" on most screens and "the
   * first one" on one of them. Absent means the block's own default — see
   * `defaultTab` — which is why the first tab never appears in a URL and a
   * link to it is the same link it was before tabs existed.
   *
   * It rides in the URL for the same reason everything else does: a source
   * found in a session is worth nothing if the link back to it lands on the
   * other tab.
   */
  tab?: string
  /**
   * THE FOUR THE LINEAGE TAB ADDS, AND WHY THEY ARE IN THE URL AT ALL.
   *
   * A chain is not a place, it is a question asked of one: *this* datum,
   * walked *this* way, *this* far, with or without the parts that are not
   * there. Four different answers come out of one screen, and three of them
   * are the interesting ones — "what breaks if this changes" is a completely
   * different finding from "where did this come from", and an environment that
   * could not send the second one to a colleague would be back to screenshots.
   *
   * They are written only where the destination actually has a lineage tab,
   * for the same reason `tab` is: the nav carries view state across a block
   * change, and `#/requirements?dir=down` would be an address naming something
   * that screen has never heard of.
   */
  /** The node the chain is anchored on, as a lineage node id. */
  node?: string
  /** Which way the walk runs. Absent means upstream, which is the default. */
  direction?: 'upstream' | 'downstream'
  /** How many edges out from the anchor. Absent means the view's own default. */
  depth?: number
  /** Whether the parts of the chain the estate does not hold are drawn. */
  missing?: boolean
  /**
   * THE THREE THE CHANGE TRIGGER ADDS.
   *
   * Which of the three ways something new arrives · which report the visitor is
   * raising, where they are raising one · and which of the eleven steps of the
   * intake is open. All three ride here for the reason everything else does: an
   * eleven-step flow whose fifth step cannot be sent to a colleague is eleven
   * screens nobody can point at, and the fifth step is the one worth pointing
   * at.
   *
   * Written only on the screen that draws them, under the same rule the tab and
   * the lineage controls follow. The nav carries view state across a
   * destination change, so without it a visitor who was on step six and clicked
   * Requirements would land on `#/requirements?step=6` — an address naming a
   * control that screen has never heard of.
   */
  flow?: ChangeFlow
  /**
   * What the open flow is *about*: the report being raised, the report being
   * changed, or the register or entity whose impact is being traced.
   *
   * One parameter for all three because all three flows have exactly one, and
   * because a URL carrying `demand`, `report` and `origin` where only ever one
   * of them is set would be three fields that each mean "not applicable" on two
   * screens out of three. Which catalogue it names is decided by the flow it
   * sits beside, exactly as a tab is decided by the block it sits beside.
   */
  demand?: string
  /** Which of the eleven steps, one-based. Absent means the flow's own first. */
  step?: number
  /**
   * WHICH WAY IN, INSIDE A WAY IN.
   *
   * Run has four entry points and Prove has four paths, and they are not tabs
   * of a block: `tab` is checked against `isBlockTab`, and a way in is not a
   * block — widening that check to swallow two triggers would have put the
   * lineage tab of the quality block and the coverage path of Prove into one
   * namespace, which is how a URL comes to name a screen that does not exist.
   *
   * One parameter for both triggers, decided by the destination it sits beside,
   * exactly as `demand` is decided by the flow it sits beside. Both screens have
   * exactly one, and two fields that each mean "not applicable" on the other
   * screen would be two chances to write the wrong one.
   *
   * The object inside a path — which report, which entity, which deviation —
   * rides in `selected`, which is free on a way in: a selection only opens a
   * drawer inside a block, and neither trigger is one.
   */
  path?: string
  /**
   * WHICH OF THE BLOCK'S ACTIONS IS OPEN.
   *
   * The triggers were a navigation group of their own — pick a way in, then
   * pick a block — which made a visitor choose twice before seeing anything
   * and turned "do we already have this" into a fifth place in the ecosystem
   * rather than a thing you do in one of the four. The block is where you are;
   * the action is what you do there, and this names the one that is open.
   *
   * Typed as a trigger rather than as an action id, and that is the whole
   * shape of it: a block has at most one action per trigger — see
   * `model/actions.ts` — so the trigger names it unambiguously beside the
   * block it sits next to, exactly as `demand` is decided by the flow beside
   * it and `path` by the destination beside it. An action id in the URL would
   * be a second way of writing the same pair, and two ways of naming one thing
   * is how the address and the screen come to disagree.
   *
   * Written only where the block actually answers that trigger today, under
   * the rule the tab follows: `#/sourcing?do=run` names a screen Sourcing has
   * never drawn, and honouring it would leave the URL claiming otherwise.
   */
  do?: TriggerId
  /**
   * Whether the "where these numbers come from" panel is open. It rides in
   * the URL rather than in component state for the same reason everything
   * else does: the answer to "did you make these up?" is the one thing a
   * visitor is most likely to want to forward to somebody else.
   */
  about: boolean
}

/**
 * The three ways something new arrives, as the URL names them. The type is
 * here rather than in the view because a hash is typed and forwarded, and a
 * flow the address accepted but no screen drew would be the nav disagreeing
 * with the screen in a new place.
 */
export type ChangeFlow = 'new' | 'delta' | 'source'

export const CHANGE_FLOWS: readonly ChangeFlow[] = ['new', 'delta', 'source']

/**
 * The four ways into Run and the four paths through Prove, as the URL names
 * them. Typed and listed here for the reason `ChangeFlow` is: a hash is typed
 * and forwarded, and a path the address accepted but no screen drew would be
 * the nav disagreeing with the screen in a new place.
 */
export type RunPath = 'period' | 'report' | 'entity' | 'deviation'

export const RUN_PATHS: readonly RunPath[] = ['period', 'report', 'entity', 'deviation']

export type ProvePath = 'origin' | 'pack' | 'coverage' | 'reproduce'

export const PROVE_PATHS: readonly ProvePath[] = ['origin', 'pack', 'coverage', 'reproduce']

/**
 * THE WHOLE-ESTATE SEARCH, WHICH IS WIDER THAN THE ACTION THAT REPLACED IT.
 *
 * *Search the repository* is now an action in the requirements block, and it
 * answers the question the search screen was built for. What that screen also
 * holds is the way *out* of a search that came back short — raising a request
 * that carries everything the search already knew, onto a named desk — and that
 * handover is where the lead time of this estate actually lives. So the screen
 * keeps an address, reached from the action rather than from a nav group, on
 * exactly the rule the intake's three flows are kept on.
 */
export type ExplorePath = 'ask'

export const EXPLORE_PATHS: readonly ExplorePath[] = ['ask']

/**
 * WHERE THE FOUR OLD TRIGGER ADDRESSES GO.
 *
 * `#/explore`, `#/change`, `#/run` and `#/prove` were the doors of a
 * navigation group that no longer exists. Each of the four screens behind them
 * turns out to be one block's action of one trigger wearing a nav group as a
 * hat, so the address moves to name the block and the action: the Explore
 * screen searches the requirements repository, which is spec §5.1's Explore
 * action; the Change screen's three flows are dominated by deriving
 * requirements for a new demand, which is §5.1's Change action; Run reads a
 * month's checks and their deviations and Prove assembles the evidence behind
 * them, which are §5.4's.
 *
 * A redirect rather than a removal, because links to all four have been shared
 * and this project has already recorded what a shared finding that dies costs.
 * Everything the old address carried — the path, the selection, the month —
 * rides across unchanged, so a link into the fourth way through Prove still
 * lands on the fourth way through Prove.
 */
const OLD_TRIGGER_HOMES: Record<TriggerId, BlockId> = {
  explore: 'requirements',
  change: 'requirements',
  run: 'quality',
  prove: 'quality',
}

/**
 * Whether this block answers this trigger *today*.
 *
 * Two ways it can. An action **declared** in `model/actions.ts` is run by the
 * shell, which is how the fifteen will eventually all be answered; the four
 * that predate the shell still have a screen of their own behind them. An
 * action that is neither would be an address claiming a screen the block cannot
 * draw, which is the nav disagreeing with the screen in a new place, so it is
 * dropped exactly as an unknown tab is.
 */
function answersTrigger(destination: Landing, trigger: string): trigger is TriggerId {
  const action = actionFor(destination as BlockId, trigger as TriggerId)
  if (action === null) return false
  return action.runs !== undefined || action.answeredBy === trigger
}

/**
 * THE SCREENS WHOSE QUESTION HAS A MONTH IN IT.
 *
 * Five, and each one is a question about a month rather than a view of the
 * estate wearing a month:
 *
 * - **Run** — *run the checks on ▾ June 2024.* The month is the question.
 * - **Prove** — *what held in ▾ June 2024.* Likewise.
 * - **Sourcing · delivering entities** — what arrived, how completely, how
 *   late. Every column is an event in a month.
 * - **Integration · this period** — the rebuilds of a month.
 * - **Quality · this period** — the checks that ran in a month.
 *
 * The last three keep a control of their own rather than losing the month
 * altogether, and the control sits *inside the screen's own question* — the
 * select is labelled "Rebuilds in", not "Reporting period". The rule being
 * held to is that the period is never **ambient**: it is either part of a
 * question somebody is asking, or named in the sentence reporting the figure.
 * A screen whose every figure is an event in a month is asking the question,
 * so it may ask for the month.
 *
 * Everywhere else the estate is read as it stands and says so.
 */
export function asksAPeriod(view: Pick<ViewState, 'destination' | 'tab' | 'do'>): boolean {
  /*
    Run and Prove ask a month, and they are open actions inside a block now
    rather than destinations of their own — so the question is named by `do`.
  */
  if (view.do === 'run' || view.do === 'prove') return true
  /* An open action decides the screen, so a tab underneath it asks nothing. */
  if (view.do !== undefined) return false
  if (view.destination === 'sourcing') return view.tab === 'entities'
  if (view.destination === 'integration' || view.destination === 'quality') return view.tab === 'period'
  return false
}

/**
 * The month a screen is answering at: what it was asked for, or the latest
 * close where it was asked for nothing.
 *
 * One function, so that "no month in the question" becomes "the latest close"
 * in exactly one place. Two expressions for one quantity is the thing this
 * environment argues about, and a screen defaulting for itself is how a
 * dashboard comes to date its figures a month apart from the block behind it.
 */
export function periodAsked(view: ViewState): Period {
  return view.askedPeriod ?? CURRENT_PERIOD
}

/**
 * The paths a screen draws. Anything else in the URL is dropped rather than
 * honoured.
 *
 * Keyed on the open action rather than on the destination, because Run and
 * Prove are actions inside a block now rather than places of their own.
 */
function pathsFor(view: Pick<ViewState, 'do'>): readonly string[] {
  if (view.do === 'run') return RUN_PATHS
  if (view.do === 'prove') return PROVE_PATHS
  if (view.do === 'explore') return EXPLORE_PATHS
  return []
}

/** The eleven steps of the intake. A step outside them is dropped rather than honoured. */
export const MAX_STEP = 11

/**
 * THE FRONT DOOR, AND WHY THE OLD ONE STILL WORKS.
 *
 * A visitor with no address arrives at the dashboard rather than at one of the
 * blocks. The block that used to be here is unchanged as an address —
 * `#/requirements` resolves to the requirements block exactly as it did — so
 * every link already shared into this environment still lands where it always
 * did. What changed is only where somebody with no link at all begins.
 */
export const DEFAULT_VIEW: ViewState = {
  destination: 'home',
  selected: null,
  query: '',
  about: false,
}

export function parseHash(hash: string): ViewState {
  const cleaned = hash.replace(/^#\/?/, '')
  const [path = '', search = ''] = cleaned.split('?')
  const params = new URLSearchParams(search)

  const named = isDestination(path) ? path : DEFAULT_VIEW.destination

  /*
    THE FOUR ADDRESSES THE NAV GROUP USED TO OWN.

    A way in is not a place any more, so `#/run` becomes the quality block with
    its Run action open — see OLD_TRIGGER_HOMES. Everything the old address
    carried rides across untouched, because the parameters below are read from
    the same query string either way.
  */
  const redirected = isWayIn(named)
  const destination: Landing = redirected ? OLD_TRIGGER_HOMES[named] : named
  const asked = params.get('do')
  const open_ = redirected ? named : asked !== null && answersTrigger(destination, asked) ? asked : undefined

  const period = params.get('period')
  const selected = params.get('sel')
  const tab = params.get('tab')
  const node = params.get('node')
  const direction = params.get('dir')
  const depth = Number(params.get('depth'))
  const flow = params.get('flow')
  const demand = params.get('demand')
  const step = Number(params.get('step'))
  const path_ = params.get('path')
  /*
    THE SUBJECT BELONGS TO EVERY ACTION; THE ELEVEN STEPS BELONG TO ONE.

    `demand` names what an open action is *about* — the report that was raised,
    the datum that was chosen, the month that was asked about — and every one of
    the fifteen has exactly one, which is what makes an answer forwardable. It
    was written only beside Change because Change was the only trigger with a
    declared action; an Explore search or a Prove chain that could not be sent
    to somebody would be this environment back to screenshots.

    The flow and the step are the intake's own furniture and exist only in the
    requirements block, so a `flow=` beside the sourcing block's Change action
    is an address naming a screen that block has never drawn, and it is dropped
    exactly as an unknown tab is.
  */
  const onAction = open_ !== undefined
  const onIntake = open_ === 'change' && destination === 'requirements'

  // Checked against the block it is named beside, not merely against a list
  // of tab names: `#/requirements?tab=entities` names a real tab of a
  // different block, and honouring it would leave the URL claiming a place
  // the screen has never heard of.
  const onTab = tab && isBlockTab(destination, tab) ? tab : undefined

  return {
    destination,
    selected: selected && selected.length > 0 ? selected : null,
    /*
      Checked against the screen that asks it, exactly as the tab and the
      lineage controls are. A `period=` on a screen with no month in its
      question is an address naming a control that screen does not draw — and
      honouring it would put the ambient switch back, invisibly, for anybody
      who followed an old link.

      Dropped rather than refused. Links carrying `period=` into the four
      blocks have been shared, and a shared finding that dies is a finding
      wasted: the address resolves to the screen it names, at the latest
      close, which the screen then states in words.
    */
    askedPeriod:
      period !== null && isPeriod(period) && asksAPeriod({ destination, tab: onTab, do: open_ })
        ? period
        : undefined,
    query: params.get('q') ?? '',
    about: params.get('about') === '1',
    tab: onTab,
    /*
      Checked against the same gate the tab is, and for the same reason: a
      lineage parameter on a block with no lineage tab is an address naming a
      control that screen does not draw. The depth is bounded rather than
      trusted — `depth=9999` on a graph that fans out to the whole estate is a
      hung tab, which is a worse answer than a shallower chain.
    */
    node: node && node.length > 0 && isBlockTab(destination, 'lineage') ? node : undefined,
    direction:
      isBlockTab(destination, 'lineage') && (direction === 'upstream' || direction === 'downstream')
        ? direction
        : undefined,
    depth:
      isBlockTab(destination, 'lineage') && Number.isInteger(depth) && depth >= 1 && depth <= MAX_DEPTH
        ? depth
        : undefined,
    /*
      Absent rather than false where it does not apply. A view object that
      carried `missing: false` on every screen in the environment would make
      the round-trip through the URL stop being an identity, and the round-trip
      is the only thing keeping a forwarded link honest.
    */
    missing: isBlockTab(destination, 'lineage') && params.get('missing') === '1' ? true : undefined,
    /*
      Checked against the screen that draws them, exactly as the lineage
      controls are. The step is bounded rather than trusted: `step=99` on an
      eleven-step flow is an address naming a screen that does not exist, and
      honouring it would leave a visitor on a blank panel under a URL claiming
      otherwise.
    */
    flow: onIntake && flow !== null && CHANGE_FLOWS.includes(flow as ChangeFlow) ? (flow as ChangeFlow) : undefined,
    demand: onAction && demand !== null && demand !== '' ? demand : undefined,
    step: onIntake && Number.isInteger(step) && step >= 1 && step <= MAX_STEP ? step : undefined,
    /*
      Checked against the destination it is named beside rather than against a
      list of every path in the environment: `#/run?path=coverage` names a real
      path of a different trigger, and honouring it would leave the URL claiming
      a screen Run has never heard of.
    */
    path: path_ !== null && pathsFor({ do: open_ }).includes(path_) ? path_ : undefined,
    do: open_,
  }
}

/**
 * The furthest a chain may be walked from a URL. Not a modelling limit — the
 * derivation walks as far as it is asked — but a screen one: past this the
 * drawing stops being a chain somebody can read and starts being an estate,
 * and a hand-edited address should not be able to produce that.
 */
export const MAX_DEPTH = 8

export function toHash(view: ViewState): string {
  const params = new URLSearchParams()
  if (view.selected) params.set('sel', view.selected)
  if (view.query) params.set('q', view.query)
  if (view.about) params.set('about', '1')
  /*
    Only where the screen asks one, under the same rule the tab follows. A
    visitor who set a month on the rebuilds and then clicked the products tab
    would otherwise get `#/integration?period=2024-06` — an address naming a
    control that screen does not draw, which parseHash would then silently
    drop. Leaving the question leaves the month behind at both ends instead.
  */
  if (view.askedPeriod !== undefined && asksAPeriod(view)) params.set('period', view.askedPeriod)
  /*
    Only where the block actually answers that trigger, under the rule the tab
    follows. The nav carries view state across a block change, so a visitor who
    had the quality block's Run action open and then clicked Sourcing would
    otherwise get `#/sourcing?do=run` — an address naming a screen that block
    has never drawn, which parseHash would then silently drop.
  */
  if (view.do !== undefined && answersTrigger(view.destination, view.do)) params.set('do', view.do)
  /*
    Only where the destination actually has it. The nav carries the rest of the
    view state across a block change and drops only the selection, so a visitor
    who was on the entities tab and clicked Requirements would otherwise get
    `#/requirements?tab=entities` — an address naming a place that screen has
    never heard of, which parseHash would then silently drop. The URL and the
    screen agree at both ends instead.
  */
  if (view.tab && isBlockTab(view.destination, view.tab)) params.set('tab', view.tab)

  /* Only on the block that has a lineage tab, under the rule above. */
  if (isBlockTab(view.destination, 'lineage')) {
    if (view.node) params.set('node', view.node)
    if (view.direction === 'downstream') params.set('dir', view.direction)
    if (view.depth !== undefined) params.set('depth', String(view.depth))
    if (view.missing) params.set('missing', '1')
  }

  /* Only on the two actions that draw paths, under the rule above. */
  if (view.path && pathsFor(view).includes(view.path)) params.set('path', view.path)

  /* Only inside an open action, under the rule above. */
  if (view.do !== undefined && answersTrigger(view.destination, view.do)) {
    if (view.demand) params.set('demand', view.demand)

    /* And the eleven steps only on the one action that has them. */
    if (view.do === 'change' && view.destination === 'requirements') {
      if (view.flow) params.set('flow', view.flow)
      if (view.step !== undefined) params.set('step', String(view.step))
    }
  }

  const search = params.toString()
  return search ? `#/${view.destination}?${search}` : `#/${view.destination}`
}
