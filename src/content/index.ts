import { bands, steps } from './process'
import { initiatives } from './initiatives'
import { agents } from './agents'
import { opportunities } from './opportunities'
import { flow } from './flow'
import { attributes } from './attributes'
import { useCases } from './useCases'
import { grids } from './grids'
import { agentScreens } from './agentScreens'
import { workflow } from './workflow'
import type { Content } from './types'

export const content: Content = {
  bands,
  steps,
  initiatives,
  agents,
  opportunities,
  flow,
  attributes,
  useCases,
  grids,
  agentScreens,
  workflow,
}

export * from './types'
