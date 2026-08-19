import { isDestination, type Destination } from './model/destinations'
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

  return {
    destination,
    selected: selected && selected.length > 0 ? selected : null,
    period: period && isPeriod(period) ? period : DEFAULT_VIEW.period,
    query: params.get('q') ?? '',
    about: params.get('about') === '1',
  }
}

export function toHash(view: ViewState): string {
  const params = new URLSearchParams()
  if (view.selected) params.set('sel', view.selected)
  if (view.period !== DEFAULT_VIEW.period) params.set('period', view.period)
  if (view.query) params.set('q', view.query)
  if (view.about) params.set('about', '1')

  const search = params.toString()
  return search ? `#/${view.destination}?${search}` : `#/${view.destination}`
}
