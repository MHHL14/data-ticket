import type { Touchpoint } from '../model/types'
import { touchpoints as requirementsView } from './RequirementsView'
import { touchpoints as attributeDrawer } from './AttributeDrawer'
import { touchpoints as sourcingView } from './SourcingView'
import { touchpoints as sourceDrawer } from './SourceDrawer'
import { touchpoints as entityDrawer } from './EntityDrawer'
/*
  Gathered from a file beside the view rather than from the view itself. The
  integration screen is the first that both declares what it cannot answer and
  counts the total, and importing it here while it imported the count from here
  is a cycle that resolves differently depending on which module loaded first.
  See `integrationTouchpoints.ts`.
*/
import { integrationTouchpoints as integrationView } from './integrationTouchpoints'
import { touchpoints as transformationDrawer } from './TransformationDrawer'
/*
  The data product drawer declares nothing and is listed all the same. An
  absent import and a deliberate empty list read identically in a diff, and one
  of them is a screen that forgot — which is the whole reason this file exists
  as a list somebody can look at rather than as a scan.
*/
import { touchpoints as dataProductDrawer } from './DataProductDrawer'
import { touchpoints as qualityView } from './QualityView'
import { touchpoints as ruleDrawer } from './RuleDrawer'
import { touchpoints as controlDrawer } from './ControlDrawer'
import { touchpoints as lineageView } from './LineageView'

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
]
