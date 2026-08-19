/**
 * The four initiatives that carry this work, and who owns each. An
 * initiative's `primaryBlock` is where most of its work lands, not where all
 * of it does — two capabilities deliberately cross a block boundary:
 * availability & readiness is asked at intake but answered by sourcing, and
 * the impact of a sourcing change leans on the lineage initiative to answer
 * it. Making those crossings visible, instead of forcing every capability
 * into a single owner's lane, is one of the reasons this view exists.
 */

import type { BlockId } from './types'

export interface Initiative {
  id: string
  name: string
  /** One name, or two separated by " / " where an initiative is deliberately shared. */
  owner: string
  primaryBlock: BlockId
}

export const initiatives: readonly Initiative[] = [
  {
    id: 'translation',
    name: 'Translation from regulation to data requirements',
    owner: 'Willem Klomp',
    primaryBlock: 'requirements',
  },
  {
    id: 'sourcing',
    name: 'Data availability & sourcing',
    owner: 'Christel Rademan',
    primaryBlock: 'sourcing',
  },
  {
    id: 'control',
    name: 'Control framework & data quality',
    owner: 'Martijn Blaak / Cynthia Moussa',
    primaryBlock: 'quality',
  },
  {
    id: 'lineage',
    name: 'Data lineage & impact analysis',
    owner: 'Cynthia Moussa',
    primaryBlock: 'quality',
  },
]

export function initiativeById(id: string): Initiative {
  const initiative = initiatives.find((candidate) => candidate.id === id)
  if (!initiative) throw new Error(`Unknown initiative: ${id}`)
  return initiative
}
