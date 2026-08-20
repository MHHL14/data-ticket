import { isDestination, type Destination } from './model/destinations'
import { isBlockTab } from './model/blocks'
import { CURRENT_PERIOD, isPeriod, type Period } from './model/periods'

/**
 * View state lives in the URL because a finding nobody can send to a
 * colleague dies in the session. A hash route rather than a path route:
 * this is a static deployment with no rewrite rules, so a path route would
 * 404 on refresh, and a 404 in a demo costs more than the neatness of a
 * clean URL.
 */

export interface ViewState {
  /**
   * Where the visitor is. One of the four blocks, or one of the three
   * destinations underneath them — see `model/destinations.ts` for why those
   * three are not blocks and are not typed as ones.
   */
  destination: Destination
  selected: string | null
  period: Period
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

/** The paths a destination draws. Anything else in the URL is dropped rather than honoured. */
function pathsFor(destination: Destination): readonly string[] {
  if (destination === 'run') return RUN_PATHS
  if (destination === 'prove') return PROVE_PATHS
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
  period: CURRENT_PERIOD,
  query: '',
  about: false,
}

export function parseHash(hash: string): ViewState {
  const cleaned = hash.replace(/^#\/?/, '')
  const [path = '', search = ''] = cleaned.split('?')
  const params = new URLSearchParams(search)

  const destination = isDestination(path) ? path : DEFAULT_VIEW.destination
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
  const onChange = destination === 'change'

  return {
    destination,
    selected: selected && selected.length > 0 ? selected : null,
    period: period && isPeriod(period) ? period : DEFAULT_VIEW.period,
    query: params.get('q') ?? '',
    about: params.get('about') === '1',
    // Checked against the block it is named beside, not merely against a list
    // of tab names: `#/requirements?tab=entities` names a real tab of a
    // different block, and honouring it would leave the URL claiming a place
    // the screen has never heard of.
    tab: tab && isBlockTab(destination, tab) ? tab : undefined,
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
    flow: onChange && flow !== null && CHANGE_FLOWS.includes(flow as ChangeFlow) ? (flow as ChangeFlow) : undefined,
    demand: onChange && demand !== null && demand !== '' ? demand : undefined,
    step: onChange && Number.isInteger(step) && step >= 1 && step <= MAX_STEP ? step : undefined,
    /*
      Checked against the destination it is named beside rather than against a
      list of every path in the environment: `#/run?path=coverage` names a real
      path of a different trigger, and honouring it would leave the URL claiming
      a screen Run has never heard of.
    */
    path: path_ !== null && pathsFor(destination).includes(path_) ? path_ : undefined,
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
  if (view.period !== DEFAULT_VIEW.period) params.set('period', view.period)
  if (view.query) params.set('q', view.query)
  if (view.about) params.set('about', '1')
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

  /* Only on the two triggers that draw paths, under the rule above. */
  if (view.path && pathsFor(view.destination).includes(view.path)) params.set('path', view.path)

  /* Only on the trigger that has them, under the rule above. */
  if (view.destination === 'change') {
    if (view.flow) params.set('flow', view.flow)
    if (view.demand) params.set('demand', view.demand)
    if (view.step !== undefined) params.set('step', String(view.step))
  }

  const search = params.toString()
  return search ? `#/${view.destination}?${search}` : `#/${view.destination}`
}
