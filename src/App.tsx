import { useEffect, useState } from 'react'
import { parseHash, toHash, type ViewState } from './routes'
import { PasswordGate } from './gate/PasswordGate'
import { Shell } from './ui/Shell'
import { RequirementsView } from './views/RequirementsView'
import { BlockPlaceholder } from './views/BlockPlaceholder'
import { ToBeBuiltView } from './views/ToBeBuiltView'
import { UnderneathPlaceholder } from './views/UnderneathPlaceholder'
import { ProvenancePanel } from './views/ProvenancePanel'
import { AttributeDrawer } from './views/AttributeDrawer'
import { CapabilityDrawer } from './views/CapabilityDrawer'
import { findAttribute } from './model/attributes'
import { capabilities } from './model/capabilities'
import { blockById } from './model/blocks'
import { isUnderneath } from './model/destinations'

/**
 * State flows one way. The view state lives here, in one place; every change
 * goes through change(), which sets the state and then writes the hash. The
 * hash is never read back except on load and on a hashchange the app did not
 * cause — which is exactly what a back button is.
 *
 * That single direction is what keeps a shared link honest without pulling in
 * a router. Two-way binding between a URL and a state object is where this
 * normally goes wrong: the URL updates the state, which updates the URL, and
 * within a week the address bar is showing something the screen is not. Here
 * the state is the source and the URL is a projection of it, so a link a
 * colleague opens reconstructs the same screen — the same period, the same
 * block, the same attribute open — or the link is wrong, and there is exactly
 * one place to look.
 */

/**
 * A selection that names no attribute renders nothing rather than throwing.
 * Selections arrive from the URL, and a URL is typed, truncated, forwarded and
 * edited by hand; attributeById throws on an unknown id, and a blank screen
 * with a stack trace is the one failure this environment cannot afford in
 * front of the people it is being shown to.
 */
function selectedAttributeId(view: ViewState): string | null {
  if (view.selected === null) return null
  return findAttribute(view.selected) === null ? null : view.selected
}

/**
 * The same, for the other kind of selection. A selection is an attribute
 * inside a block and a capability underneath one, and the two never mean the
 * same thing — which is why they are narrowed separately here rather than
 * resolved by trying one and falling back to the other.
 */
function selectedCapabilityId(view: ViewState): string | null {
  if (view.selected === null) return null
  return capabilities.some((candidate) => candidate.id === view.selected) ? view.selected : null
}

export function App() {
  const [view, setView] = useState<ViewState>(() => parseHash(window.location.hash))

  useEffect(() => {
    function onHashChange() {
      // Ignore the echo of our own write; adopt anything else, which is the
      // browser's back and forward buttons and a hand-edited address bar.
      setView((current) => (toHash(current) === window.location.hash ? current : parseHash(window.location.hash)))
    }

    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  /**
   * Typing is not navigating. Every keystroke in the search box went through
   * change(), and assigning to location.hash pushes a history entry, so a
   * ten-character query cost ten entries and leaving the screen took ten
   * presses of back. The first keystroke still pushes — starting a search is
   * a move, and back should return to the unfiltered list — and every edit
   * after it replaces, so the whole search occupies one entry however long
   * the query gets.
   */
  function isQueryEdit(current: ViewState, next: ViewState): boolean {
    if (current.query === '' || next.query === '') return false
    return toHash({ ...current, query: '' }) === toHash({ ...next, query: '' })
  }

  function change(next: ViewState) {
    const editing = isQueryEdit(view, next)
    setView(next)

    const hash = toHash(next)
    if (window.location.hash === hash) return
    if (editing) window.history.replaceState(null, '', hash)
    else window.location.hash = hash
  }

  /**
   * The destination decides the screen. Rendering one view whatever the nav
   * said left three of the four blocks marked current above a heading naming a
   * fourth, which is the one contradiction this environment cannot survive:
   * a visitor who catches the nav disagreeing with the screen has no reason
   * to believe the two hundred numbers below it either.
   *
   * A destination is not always a block — three of the seven sit underneath the
   * environment rather than inside it — so the narrowing happens here, once,
   * and the two kinds of screen are told apart by whether there is a block to
   * name rather than by a list of exceptions.
   *
   * A selection only means something in a block that has rows to select, so
   * the drawer belongs to the built block alone.
   */
  const where = isUnderneath(view.destination)
    ? ({ kind: 'underneath', id: view.destination } as const)
    : ({ kind: 'block', id: view.destination } as const)
  const built = where.kind === 'block' && blockById(where.id).built
  const selected = built && !view.about ? selectedAttributeId(view) : null

  /**
   * The investment list has rows to select too, and what a row opens there is
   * a capability rather than an attribute. Both drawers are the same column of
   * the same grid, so the split is decided by whether either of them resolved.
   */
  const onInvestmentList = where.kind === 'underneath' && where.id === 'to-be-built'
  const selectedCapability = onInvestmentList && !view.about ? selectedCapabilityId(view) : null
  const drawerOpen = selected !== null || selectedCapability !== null

  /**
   * The URL named something and the environment is showing something else, so
   * it says why. Rendering the list alone is not a crash, but it is a silent
   * substitution: the visitor followed a link to one attribute and landed on
   * two hundred, with nothing to tell them whether the link was wrong or the
   * environment was.
   */
  const unknownSelection = built && !view.about && view.selected !== null && selected === null ? view.selected : null

  return (
    <PasswordGate>
      <Shell view={view} onChange={change}>
        <div className={drawerOpen ? 'workspace workspace--split' : 'workspace'}>
          <div className="workspace__list">
            {unknownSelection !== null && (
              <p className="notice" data-testid="unknown-selection">
                The link named <strong>{unknownSelection}</strong>, and this estate holds no attribute by that id — so
                the full list is below rather than a detail panel. Nothing has gone wrong: an address can outlive the
                thing it pointed at, and saying so is better than opening the wrong drawer.
              </p>
            )}
            {view.about ? (
              <ProvenancePanel view={view} onChange={change} />
            ) : where.kind === 'underneath' ? (
              /*
                One of the three underneath has a screen now. The other two
                still say so themselves rather than borrowing this one, for the
                same reason the unbuilt blocks do: a destination that quietly
                renders something else is worse than an empty room.
              */
              where.id === 'to-be-built' ? (
                <ToBeBuiltView view={view} onChange={change} />
              ) : (
                <UnderneathPlaceholder destination={where.id} view={view} onChange={change} />
              )
            ) : built ? (
              <RequirementsView view={view} onChange={change} />
            ) : (
              <BlockPlaceholder blockId={where.id} view={view} onChange={change} />
            )}
          </div>

          {selected !== null && (
            <AttributeDrawer
              attributeId={selected}
              period={view.period}
              onClose={() => change({ ...view, selected: null })}
            />
          )}

          {selectedCapability !== null && (
            <CapabilityDrawer
              /*
                Keyed on the capability so walking the graph remounts the panel
                rather than reusing it. Without this the scroll position
                survives the change: you click a dependency from the bottom of
                one drawer and land three sections into the next one, on a
                heading that has nothing to do with what you clicked.
              */
              key={selectedCapability}
              capabilityId={selectedCapability}
              onClose={() => change({ ...view, selected: null })}
              /* The graph is only walkable if a dependency opens the next drawer. */
              onOpen={(capabilityId) => change({ ...view, selected: capabilityId })}
            />
          )}
        </div>
      </Shell>
    </PasswordGate>
  )
}
