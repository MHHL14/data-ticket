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
export {
  activityAttentions,
  activityById,
  activityNumber,
  activityTabs,
  nextActivity,
  stepForActivity,
  workflowActivities,
} from './workflow'
import { roles } from './roles'
import { platformLinks, platforms } from './platforms'
import { followedRequests, queueItems } from './queues'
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
  roles,
  platforms,
  platformLinks,
  queueItems,
  followedRequests,
}

export * from './types'
export { GOVERNANCE_STEP_NUMBER, changeStep, changeSteps, governanceLane } from './process'
export { roleById, roles, stepsForRole } from './roles'
export {
  agentSupportedSteps,
  platformById,
  platformLinks,
  platforms,
  platformsForStep,
  stepsForPlatform,
} from './platforms'
export {
  followedRequests,
  queueForRole,
  queueItems,
  requestLabel,
  requestsInFlight,
  requestTriggers,
  stepCount,
  stepFor,
  triggerScopeNote,
} from './queues'
