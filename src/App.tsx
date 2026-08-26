import { useEffect, useState } from 'react'
import { parseHash, periodAsked, toHash, type ViewState } from './routes'
import { PasswordGate } from './gate/PasswordGate'
import { Shell } from './ui/Shell'
import { SessionProvider } from './ui/SessionContext'
import { RequirementsView } from './views/RequirementsView'
import { SourcingView } from './views/SourcingView'
import { IntegrationView } from './views/IntegrationView'
import { QualityView } from './views/QualityView'
import { ToBeBuiltView } from './views/ToBeBuiltView'
import { ArchitectureView } from './views/ArchitectureView'
import { InitiativeView } from './views/InitiativeView'
import { ProvenancePanel } from './views/ProvenancePanel'
import { DecidedView } from './views/DecidedView'
import { SituationsView } from './views/SituationsView'
import { AgentsView } from './views/AgentsView'
import { ExploreView } from './views/triggers/ExploreView'
import { ChangeView } from './views/triggers/ChangeView'
import { RunView } from './views/triggers/RunView'
import { ProveView } from './views/triggers/ProveView'
import { AttributeDrawer } from './views/AttributeDrawer'
import { SourceDrawer } from './views/SourceDrawer'
import { EntityDrawer } from './views/EntityDrawer'
import { DataProductDrawer } from './views/DataProductDrawer'
import { TransformationDrawer } from './views/TransformationDrawer'
import { RuleDrawer } from './views/RuleDrawer'
import { ControlDrawer } from './views/ControlDrawer'
import { CapabilityDrawer } from './views/CapabilityDrawer'
import { findAttribute } from './model/attributes'
import { findSource } from './model/sources'
import { findDataProduct } from './model/dataProducts'
import { findTransformation } from './model/transformations'
import { findRule } from './model/dqRules'
import { findControl } from './model/controls'
import { parseLineageNodeId, type LineageNodeKind } from './model/nodeIds'
import { entities } from './model/entities'
import { capabilities } from './model/capabilities'
import { blockById } from './model/blocks'
import { isClosing, isEntrance, isHome, isUnderneath } from './model/destinations'
import { HomeView } from './views/HomeView'
import { BlockActions, CloseAction } from './ui/BlockActions'
import { Action as ActionShell } from './ui/Action'
import { actionFor, type Action as ActionRecord, type ActionRun } from './model/actions'
import { situationRunFor } from './situations'
import { soloRunFor } from './solo'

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

/**
 * The same again for the two kinds of object the sourcing block holds.
 *
 * Four kinds of thing can now be named by one `sel=` parameter — an attribute,
 * a register, a delivering entity, a capability — and each one opens a
 * different drawer. They are narrowed separately, by the block the visitor is
 * in and then by whether the id resolves there, rather than by trying each
 * drawer in turn and taking whichever does not throw: a register id that
 * happened to match an attribute would open the wrong panel under a URL
 * claiming the right one, which is the nav disagreeing with the screen wearing
 * a different hat.
 */
function selectedSourceId(view: ViewState): string | null {
  if (view.selected === null) return null
  return findSource(view.selected) === null ? null : view.selected
}

function selectedEntityId(view: ViewState): string | null {
  if (view.selected === null) return null
  return entities.some((candidate) => candidate.id === view.selected) ? view.selected : null
}

/**
 * And the two the integration block holds. A product is selected from either
 * of its tables; a transformation step is only ever reached by opening a
 * product and clicking a step in its chain, which is why both resolve inside
 * the same block rather than one of them living somewhere of its own.
 */
function selectedDataProductId(view: ViewState): string | null {
  if (view.selected === null) return null
  return findDataProduct(view.selected) === null ? null : view.selected
}

function selectedTransformationId(view: ViewState): string | null {
  if (view.selected === null) return null
  return findTransformation(view.selected) === null ? null : view.selected
}

/**
 * AND THE TWO THE QUALITY BLOCK HOLDS, PLUS THE ONE ITS FOURTH TAB HOLDS.
 *
 * Three of its tabs select a rule or a control, and both ids are looked up in
 * their own catalogue rather than tried in turn. The fourth tab selects a node
 * of the lineage graph, and a node id carries its own kind — `source:x`,
 * `rule:y` — which is exactly why it does: one selection parameter now names
 * eleven kinds of object across four blocks, and a graph node that had to be
 * guessed at would open the wrong drawer under a URL claiming the right one.
 */
function selectedRuleId(view: ViewState): string | null {
  if (view.selected === null) return null
  return findRule(view.selected) === null ? null : view.selected
}

function selectedControlId(view: ViewState): string | null {
  if (view.selected === null) return null
  return findControl(view.selected) === null ? null : view.selected
}

/**
 * The drawer a lineage node opens, decided by the kind the node id names and
 * by nothing else. A kind with no drawer of its own answers null, and the
 * graph does not draw it as a control in the first place.
 */
function selectedLineageNode(view: ViewState): { kind: LineageNodeKind; modelId: string } | null {
  if (view.selected === null || !view.selected.includes(':')) return null
  const parsed = parseLineageNodeId(view.selected)

  switch (parsed.kind) {
    case 'attribute':
      return findAttribute(parsed.modelId) === null ? null : parsed
    case 'source':
      return findSource(parsed.modelId) === null ? null : parsed
    case 'entity':
      return entities.some((candidate) => candidate.id === parsed.modelId) ? parsed : null
    case 'data-product':
      return findDataProduct(parsed.modelId) === null ? null : parsed
    case 'transformation':
      return findTransformation(parsed.modelId) === null ? null : parsed
    case 'rule':
      return findRule(parsed.modelId) === null ? null : parsed
    case 'control':
      return findControl(parsed.modelId) === null ? null : parsed
    default:
      return null
  }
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
  /**
   * THE MONTH THE DRAWERS ARE READ AT.
   *
   * A drawer is opened over a screen, so it answers at the month that screen
   * is asking at — which on the four screens that ask one is what the visitor
   * chose there, and everywhere else is the latest close. It goes through
   * `periodAsked` rather than being decided here, because `askedPeriod` is
   * only ever written on a screen that asks: one function turns "no month in
   * the question" into "the latest close", and there is nowhere else it can be
   * turned into something different.
   *
   * The drawers name the month in their own sentences. They used to write "at
   * this period", which read fine under a switch a reader could see and reads
   * as a riddle without one.
   */
  const shownPeriod = periodAsked(view)

  /**
   * WHERE THE WAY-IN BRANCH WENT.
   *
   * A fifth kind stood here and rendered the four trigger screens. There is no
   * such destination any more: `parseHash` rewrites the four old addresses
   * into the block that owns the work with its action open, so nothing can
   * reach a way-in destination and a branch drawing one would be a screen
   * nobody can get to — which is exactly what misleads the next person to read
   * this file. The four screens are rendered below, inside the block.
   */
  const where = isHome(view.destination)
    ? ({ kind: 'home', id: view.destination } as const)
    : /*
        THE TWO WAYS IN, WHICH ARE NEITHER BLOCKS NOR VIEWS OF THE ESTATE.

        They are the two shapes a problem arrives in — several agents working
        through it in turn, or one agent on its own — so they are narrowed here
        before the fall-through to a block. Without this branch `blockById`
        would be handed `situations` and throw on an address the nav itself
        writes, which is the loudest possible version of the contradiction this
        narrowing exists to prevent.
      */
      isEntrance(view.destination)
      ? ({ kind: 'entrance', id: view.destination } as const)
      : isClosing(view.destination)
        ? ({ kind: 'closing', id: view.destination } as const)
        : isUnderneath(view.destination)
          ? ({ kind: 'underneath', id: view.destination } as const)
          : ({ kind: 'block', id: view.destination } as const)
  const built = where.kind === 'block' && blockById(where.id).built
  /*
    The action open inside this block, where one is. It decides the screen, so
    the block's own list and its drawers stand down while it is open — a row
    selected in the estate means nothing inside an action, and a drawer beside
    one would be two answers to two different questions on one screen.
  */
  const openAction = where.kind === 'block' ? view.do : undefined
  /*
    THE DECLARATION BEHIND THE OPEN ACTION, WHERE THERE IS ONE.

    An action declared in `model/actions.ts` is drawn by the shell and nothing
    else; the four that predate the shell keep their own screen underneath.
    Resolved here rather than inside the shell so that this file goes on being
    the one place where a destination decides a screen.

    ALL FIFTEEN ARE DECLARED NOW, SO THE FOUR OLDER SCREENS ARE REACHED BY
    NAMING ONE OF THEIR OWN PATHS.

    Each of the four turns out to hold rather more than the one action that
    replaced it: the intake's eleven steps and its two other ways a change
    arrives, Run's report and supplier readings, Prove's coverage list and its
    reproduce-and-compare, and the search screen's way *out* of an answer that
    came back short. None of those is a longer version of the action beside it —
    they are different questions about the same estate — and each is offered
    from the action's own "where this goes on to" rather than from a nav group.

    So a `flow=` or a `path=` in the address is what says "not the shell". Both
    are checked against the trigger they are named beside before they get this
    far, so an address cannot invent one.
  */
  const declared: (ActionRecord & { runs: ActionRun }) | null = (() => {
    if (where.kind !== 'block' || openAction === undefined) return null
    if (view.flow !== undefined || view.path !== undefined) return null
    const action = actionFor(where.id, openAction)
    return action !== null && action.runs !== undefined ? (action as ActionRecord & { runs: ActionRun }) : null
  })()
  /*
    THE SITUATION THE ADDRESS NAMES, WHERE IT NAMES ONE.

    Resolved here for the reason the declared action above it is: this file is
    the one place where a destination decides a screen. `situationRunFor`
    answers null on an id nothing declares, so `#/situations?sel=nonsense`
    lands on the list rather than on a stack trace.
  */
  const openSituation =
    where.kind === 'entrance' && where.id === 'situations' && view.selected !== null
      ? situationRunFor(view.selected)
      : null
  /*
    AND THE AGENT THE ADDRESS NAMES, WHERE IT NAMES ONE THAT RUNS ALONE.

    The same move at the other entrance, and deliberately the same shape: a run
    of one agent is a chain of one, drawn by the shell that draws the eight and
    the fifteen. `soloRunFor` answers null for an agent that has no run of its
    own — the sourcing impact agent — and for an id nothing declares, so both
    `#/agents?sel=impact-of-sourcing-change` and `#/agents?sel=nonsense` land on
    the list rather than on a stack trace.
  */
  const openSoloRun =
    where.kind === 'entrance' && where.id === 'agents' && view.selected !== null
      ? soloRunFor(view.selected)
      : null

  /*
    Which block decides which kind of selection means anything. Two blocks have
    rows now and they hold different objects, so an id is resolved against the
    block it was selected in and nowhere else.
  */
  const selectable = built && !view.about && openAction === undefined
  const selected = selectable && where.id === 'requirements' ? selectedAttributeId(view) : null
  const selectedSource = selectable && where.id === 'sourcing' ? selectedSourceId(view) : null
  const selectedEntity = selectable && where.id === 'sourcing' ? selectedEntityId(view) : null
  const selectedProduct = selectable && where.id === 'integration' ? selectedDataProductId(view) : null
  const selectedStep = selectable && where.id === 'integration' ? selectedTransformationId(view) : null

  /*
    The quality block resolves three ways, and which one applies is decided by
    the tab rather than by trying each in turn: its lineage tab selects a node
    of the graph, whose id carries its own kind, and its other three select a
    rule or a control out of their own catalogues.
  */
  const onLineage = where.id === 'quality' && view.tab === 'lineage'
  const selectedNode = selectable && onLineage ? selectedLineageNode(view) : null
  const selectedRule = selectable && where.id === 'quality' && !onLineage ? selectedRuleId(view) : null
  const selectedControl = selectable && where.id === 'quality' && !onLineage ? selectedControlId(view) : null

  /* What the graph's own selection opens, by the kind its id names. */
  const nodeIs = (kind: LineageNodeKind): string | null =>
    selectedNode !== null && selectedNode.kind === kind ? selectedNode.modelId : null

  const attributeDrawerId = selected ?? nodeIs('attribute')
  const sourceDrawerId = selectedSource ?? nodeIs('source')
  const entityDrawerId = selectedEntity ?? nodeIs('entity')
  const productDrawerId = selectedProduct ?? nodeIs('data-product')
  const stepDrawerId = selectedStep ?? nodeIs('transformation')
  const ruleDrawerId = selectedRule ?? nodeIs('rule')
  const controlDrawerId = selectedControl ?? nodeIs('control')

  /**
   * The way through from an answer to the chain behind it. It crosses a block
   * boundary, so it carries the anchor across rather than keeping a selection:
   * the destination becomes the quality block on its lineage tab and the
   * selection is dropped, because an attribute id selected beside a drawing of
   * a chain would name a row that screen does not have.
   */
  const openLineage = (nodeId: string) =>
    change({ ...view, destination: 'quality', tab: 'lineage', node: nodeId, selected: null })

  /**
   * All three screens underneath have things to select, and every one of them
   * is a capability rather than an attribute. Both drawers are the same column
   * of the same grid, so the split is decided by whether either of them
   * resolved.
   *
   * This was the investment list alone, which was true when the investment list
   * was the only screen down here. It is not any more: a chip clicked on the
   * architecture drawing wrote an id into the URL that nothing on the page then
   * rendered, which is the nav disagreeing with the screen one layer down —
   * exactly the failure this app has already paid for once.
   */
  const selectedCapability = where.kind === 'underneath' && !view.about ? selectedCapabilityId(view) : null
  const drawerOpen =
    attributeDrawerId !== null ||
    sourceDrawerId !== null ||
    entityDrawerId !== null ||
    productDrawerId !== null ||
    stepDrawerId !== null ||
    ruleDrawerId !== null ||
    controlDrawerId !== null ||
    selectedCapability !== null

  /**
   * The URL named something and the environment is showing something else, so
   * it says why. Rendering the list alone is not a crash, but it is a silent
   * substitution: the visitor followed a link to one attribute and landed on
   * two hundred, with nothing to tell them whether the link was wrong or the
   * environment was.
   */
  const unknownSelection = selectable && view.selected !== null && !drawerOpen ? view.selected : null

  /**
   * ESCAPE CLOSES THE DRAWER.
   *
   * Bound here rather than inside each of the eight drawers, because there are
   * eight of them and a key that closed seven would be worse than a key that
   * closed none: the reader would learn it worked and then meet the one where
   * it does not.
   *
   * Unconditional while a drawer is open, including from inside a text field.
   * The alternative — escape belongs to the field the cursor is in — sounds
   * more correct and is wrong here: nothing in this environment is a
   * half-finished form somebody would lose, and a reader pressing escape in a
   * drawer means close the drawer whatever their cursor happens to be sitting
   * in. Where focus was inside the drawer, the list puts it back on the row it
   * was opened from; see `ObjectList`.
   */
  useEffect(() => {
    if (!drawerOpen) return

    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      event.preventDefault()
      change({ ...view, selected: null })
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  return (
    <PasswordGate>
      {/*
        Everything inside here counts the visitor's decisions. The provider
        wraps the whole shell rather than one screen, because a decision taken
        in one place has to have moved every figure that depends on it by the
        time somebody clicks through to the next — see `derive/withSession.ts`.
      */}
      <SessionProvider>
        <Shell view={view} onChange={change}>
        <div className={drawerOpen ? 'workspace workspace--split' : 'workspace'}>
          <div className="workspace__list">
            {unknownSelection !== null && (
              <p className="notice" data-testid="unknown-selection">
                The link named <strong>{unknownSelection}</strong>, and this block holds nothing by that id — so the
                full list is below rather than a detail panel. Nothing has gone wrong: an address can outlive the thing
                it pointed at, and saying so is better than opening the wrong drawer.
              </p>
            )}
            {view.about ? (
              <ProvenancePanel view={view} onChange={change} />
            ) : where.kind === 'home' ? (
              /*
                The front door. Not a block and not a view of one: four tiles
                over all four, each carrying that block's figures, what in it
                needs attention, and what a visitor can do about it.
              */
              <HomeView view={view} onChange={change} />
            ) : where.kind === 'entrance' ? (
              /*
                One of the two ways in. Not a part of the estate and not a view
                of one: the eight situations a person can be in, or the twelve
                agents listed under the four blocks that used to be the nav.
              */
              where.id === 'situations' ? (
                /*
                  ONE OF THE EIGHT, OPEN, OR THE LIST OF THEM.

                  A situation runs through the same shell an action does — see
                  `ui/Action.tsx`, which knows nothing about which of the two it
                  is drawing — so what decides the screen here is only whether
                  the address names a situation that has a declaration behind
                  it. An address naming one that does not resolves to the list,
                  on the rule every other lookup reached from a URL follows.
                */
                openSituation !== null ? (
                  <ActionShell key={openSituation.id} action={openSituation} view={view} onChange={change} />
                ) : (
                  <SituationsView view={view} onChange={change} />
                )
              ) : /*
                  ONE OF THE TWELVE, RUNNING ALONE, OR THE LIST OF THEM.

                  Eleven of the twelve open a run of their own; the twelfth says
                  on the list why it does not. Which of the two happens here is
                  decided only by whether the address names an agent with a
                  declaration behind it — nothing in this file, and nothing in
                  the shell, knows which agent that is.
                */
              openSoloRun !== null ? (
                <ActionShell key={openSoloRun.id} action={openSoloRun} view={view} onChange={change} />
              ) : (
                <AgentsView view={view} onChange={change} />
              )
            ) : where.kind === 'closing' ? (
              /*
                Where the visitor comes out. Not a way in and not a part of the
                estate: a view of what they decided, what it did, and what they
                would be taking on.
              */
              <DecidedView view={view} onChange={change} />
            ) : where.kind === 'underneath' ? (
              /*
                All three underneath have their own screen now, and each renders
                it rather than borrowing another's. The placeholder that stood
                here is gone: a destination with nothing behind it had to say so,
                and none of them is that any more.
              */
              where.id === 'to-be-built' ? (
                <ToBeBuiltView view={view} onChange={change} />
              ) : where.id === 'architecture' ? (
                <ArchitectureView view={view} onChange={change} />
              ) : (
                <InitiativeView view={view} onChange={change} />
              )
            ) : openAction !== undefined ? (
              /*
                AN ACTION, OPEN INSIDE THE BLOCK THAT OWNS IT.

                These four screens were the "ways in" — a navigation group of
                their own, so a visitor picked a way in and then a block, which
                is one choice too many and made one of the four blocks the
                front door. Each of them turns out to be one block's action of
                one trigger; they are addressed through that block now, and
                `#/run` redirects here rather than dying. See `routes.ts`.

                The eleven actions with no screen behind them are named on the
                block and marked as not built rather than drawn as buttons that
                do nothing; the shell that will run them arrives next.
              */
              <>
                <CloseAction blockId={where.id} view={view} onChange={change} />
                {declared !== null ? (
                  /*
                    A DECLARED ACTION, RUN BY THE ONE SHELL.
                    Its sub-questions, its named agents, its result blocks and
                    its decisions all come out of `model/actions.ts`. Nothing
                    here knows which action it is — see `ui/Action.tsx`.
                  */
                  /*
                    KEYED ON THE ACTION, BECAUSE WHAT SOMEBODY SUPPLIED BELONGS
                    TO THE QUESTION THEY SUPPLIED IT TO.

                    Found in a browser: two actions in two blocks are the same
                    component in the same position, so React kept the first
                    one's state when the second opened — and *Run the checks*
                    arrived reading the close of June 2024 because the Prove
                    action before it had been asked about June 2024, under an
                    address carrying no month at all. A screen showing a month
                    its own URL does not name is the ambient period switch back
                    in its worst form: invisible, and wrong.
                  */
                  <ActionShell key={declared.id} action={declared} view={view} onChange={change} />
                ) : openAction === 'explore' ? (
                  <ExploreView view={view} onChange={change} />
                ) : openAction === 'change' ? (
                  <ChangeView view={view} onChange={change} />
                ) : openAction === 'run' ? (
                  <RunView view={view} onChange={change} />
                ) : (
                  <ProveView view={view} onChange={change} />
                )}
              </>
            ) : (
              /*
                The block itself, and underneath it the things a person can
                come here to do. Rendered here rather than inside each of the
                four views, because "every block carries its actions" is a
                property of a block screen rather than of any one of them — and
                four copies of it is how two of them come to disagree about
                what this environment can do.
              */
              <>
                {where.id === 'requirements' ? (
                  <RequirementsView view={view} onChange={change} />
                ) : where.id === 'sourcing' ? (
                  <SourcingView view={view} onChange={change} />
                ) : where.id === 'integration' ? (
                  <IntegrationView view={view} onChange={change} />
                ) : (
                  <QualityView view={view} onChange={change} />
                )}
                <BlockActions blockId={where.id} view={view} onChange={change} />
              </>
            )}
          </div>

          {attributeDrawerId !== null && (
            <AttributeDrawer
              key={attributeDrawerId}
              attributeId={attributeDrawerId}
              period={shownPeriod}
              onClose={() => change({ ...view, selected: null })}
              /*
                The walk this whole layer exists for: an answer on a screen, and
                the thing that would produce it. Without this the capability
                names in the drawer's footers render as plain text — the
                architecture proposal is stated at the bottom of every answer
                and cannot be followed from any of them.

                It crosses a boundary, so it carries the selection across rather
                than keeping it: the destination changes to the investment list
                and the selection becomes the capability, in one move, because
                two moves would leave an attribute id selected on a screen that
                has never heard of attributes.
              */
              onOpenCapability={(capabilityId) =>
                change({ ...view, destination: 'to-be-built', selected: capabilityId })
              }
              onOpenLineage={openLineage}
            />
          )}

          {sourceDrawerId !== null && (
            <SourceDrawer
              /*
                Keyed on the register for the reason the capability drawer is:
                walking from one row to the next remounts the panel rather than
                reusing it, so a reader who clicked a register at the bottom of
                a long drawer does not land three sections into the next one.
              */
              key={sourceDrawerId}
              sourceId={sourceDrawerId}
              period={shownPeriod}
              onClose={() => change({ ...view, selected: null })}
              onOpenCapability={(capabilityId) =>
                change({ ...view, destination: 'to-be-built', selected: capabilityId })
              }
            />
          )}

          {entityDrawerId !== null && (
            <EntityDrawer
              key={entityDrawerId}
              entityId={entityDrawerId}
              period={shownPeriod}
              onClose={() => change({ ...view, selected: null })}
              onOpenCapability={(capabilityId) =>
                change({ ...view, destination: 'to-be-built', selected: capabilityId })
              }
            />
          )}

          {productDrawerId !== null && (
            <DataProductDrawer
              key={productDrawerId}
              dataProductId={productDrawerId}
              period={shownPeriod}
              onClose={() => change({ ...view, selected: null })}
              /*
                The chain is walkable in both directions: a step opens from the
                product that publishes it, and the product opens again from the
                step. Both stay inside this block, so only the selection moves.
              */
              onOpenStep={(transformationId) => change({ ...view, selected: transformationId })}
              onOpenCapability={(capabilityId) =>
                change({ ...view, destination: 'to-be-built', selected: capabilityId })
              }
              onOpenLineage={openLineage}
            />
          )}

          {stepDrawerId !== null && (
            <TransformationDrawer
              key={stepDrawerId}
              transformationId={stepDrawerId}
              period={shownPeriod}
              onClose={() => change({ ...view, selected: null })}
              onOpenProduct={(dataProductId) => change({ ...view, selected: dataProductId })}
              onOpenCapability={(capabilityId) =>
                change({ ...view, destination: 'to-be-built', selected: capabilityId })
              }
            />
          )}

          {ruleDrawerId !== null && (
            <RuleDrawer
              key={ruleDrawerId}
              ruleId={ruleDrawerId}
              period={shownPeriod}
              onClose={() => change({ ...view, selected: null })}
              onOpenCapability={(capabilityId) =>
                change({ ...view, destination: 'to-be-built', selected: capabilityId })
              }
            />
          )}

          {controlDrawerId !== null && (
            <ControlDrawer
              key={controlDrawerId}
              controlId={controlDrawerId}
              period={shownPeriod}
              onClose={() => change({ ...view, selected: null })}
              onOpenCapability={(capabilityId) =>
                change({ ...view, destination: 'to-be-built', selected: capabilityId })
              }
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
      </SessionProvider>
    </PasswordGate>
  )
}
