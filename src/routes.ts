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
   * Whether the "where these numbers come from" panel is open. It rides in
   * the URL rather than in component state for the same reason everything
   * else does: the answer to "did you make these up?" is the one thing a
   * visitor is most likely to want to forward to somebody else.
   */
  about: boolean
}

export const DEFAULT_VIEW: ViewState = {
  destination: 'requirements',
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

  const search = params.toString()
  return search ? `#/${view.destination}?${search}` : `#/${view.destination}`
}
