import type { DomainId } from './types'

/**
 * The four domains, and what a screen calls them.
 *
 * ONE TABLE, FIVE READERS. This map was written out separately in five view
 * files — the requirements list, the sourcing list, the integration list and
 * two drawers — with identical contents, which is the same defect as one
 * quantity computed twice: five copies agree until somebody renames a domain in
 * the file they happen to be working in, and then two screens disagree about
 * what a row belongs to while both look counted.
 *
 * The order is the order they are shown in, so a screen that needs the list
 * rather than a lookup gets one it can print.
 */
export const domains: readonly DomainId[] = ['credits', 'consumer', 'markets', 'accounting']

export const DOMAIN_LABELS: Record<DomainId, string> = {
  credits: 'Credits',
  consumer: 'Consumer',
  markets: 'Markets',
  accounting: 'Accounting',
}

export function domainLabel(id: DomainId): string {
  return DOMAIN_LABELS[id]
}
