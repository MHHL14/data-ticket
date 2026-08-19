import type { Touchpoint } from '../model/types'
import { touchpoints as requirementsView } from './RequirementsView'
import { touchpoints as attributeDrawer } from './AttributeDrawer'
import { touchpoints as sourcingView } from './SourcingView'
import { touchpoints as sourceDrawer } from './SourceDrawer'
import { touchpoints as entityDrawer } from './EntityDrawer'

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
export const declaredTouchpoints: readonly Touchpoint[] = [...requirementsView, ...attributeDrawer, ...sourcingView, ...sourceDrawer, ...entityDrawer]
