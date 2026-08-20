import type { Touchpoint } from '../model/types'
import { touchpoints as requirementsView } from './requirementsTouchpoints'
import { touchpoints as attributeDrawer } from './attributeTouchpoints'
import { touchpoints as sourcingView } from './sourcingTouchpoints'
import { touchpoints as sourceDrawer } from './sourceTouchpoints'
import { touchpoints as entityDrawer } from './entityTouchpoints'
/*
  Every one of them is gathered from a file beside the view rather than from
  the view itself, and the integration screen was only the first to need it.
  Once every screen read its figures through the session layer — which reads
  this count — a declaration living in a view module put the whole environment
  in a cycle that resolved differently depending on which module the browser
  loaded first. See `integrationTouchpoints.ts` for the argument in full.
*/
import { integrationTouchpoints as integrationView } from './integrationTouchpoints'
import { touchpoints as transformationDrawer } from './transformationTouchpoints'
/*
  The data product drawer declares nothing and is listed all the same. An
  absent import and a deliberate empty list read identically in a diff, and one
  of them is a screen that forgot — which is the whole reason this file exists
  as a list somebody can look at rather than as a scan.
*/
import { touchpoints as dataProductDrawer } from './dataProductTouchpoints'
import { touchpoints as qualityView } from './qualityTouchpoints'
import { touchpoints as ruleDrawer } from './ruleTouchpoints'
import { touchpoints as controlDrawer } from './controlTouchpoints'
import { touchpoints as lineageView } from './lineageTouchpoints'
import { touchpoints as exploreView } from './triggers/exploreTouchpoints'
import { touchpoints as changeView } from './triggers/changeTouchpoints'
import { touchpoints as runView } from './triggers/runTouchpoints'
import { touchpoints as proveView } from './triggers/proveTouchpoints'

/**
 * Every view's declarations, gathered in one file on purpose.
 *
 * The alternative — the collector scanning for them, or each view registering
 * itself at import time — hides an omission. Here a view that forgets to
 * declare what it depends on is a missing line in a list of five, which a
 * reviewer sees; there it would be a number that is quietly one too low, which
 * nobody sees, on the screen whose entire argument is the number.
 *
 * This list grows with every block a later plan builds. That is the point: the
 * count of places a capability is needed is not maintained anywhere, it is the
 * sum of what the screens have said about themselves.
 */
export const declaredTouchpoints: readonly Touchpoint[] = [
  ...requirementsView,
  ...attributeDrawer,
  ...sourcingView,
  ...sourceDrawer,
  ...entityDrawer,
  ...integrationView,
  ...dataProductDrawer,
  ...transformationDrawer,
  ...qualityView,
  ...ruleDrawer,
  ...controlDrawer,
  ...lineageView,
  ...exploreView,
  ...changeView,
  ...runView,
  ...proveView,
]
