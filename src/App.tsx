import { useEffect, useState } from 'react'
import { StartView, type Selection } from './views/StartView'
import { OwnerView } from './views/OwnerView'
import { OverviewView } from './views/OverviewView'
import { WorkflowView } from './views/WorkflowView'
import { BrainstormingHubView } from './views/BrainstormingHubView'
import { RolePickerView } from './views/RolePickerView'
import { QueueView } from './views/QueueView'
import { FollowView } from './views/FollowView'
import { OversightView } from './views/OversightView'
import { roleById } from './content'
import type { RoleId } from './content'
import { loadSession, saveSession } from './session/store'
import type { SessionState } from './session/types'

const SHOW_FULL_NAMES = true

export function App() {
  const [selection, setSelection] = useState<Selection | null>(null)
  const [session, setSession] = useState<SessionState>(() => loadSession())
  // Sticky once tripped: a save failure that later "clears" on its own would be
  // easy for a facilitator to miss mid-session, and everything written between
  // the failure and the fix is still at risk of never having landed.
  const [saveFailed, setSaveFailed] = useState(false)

  // The demo's own state. Who you are today comes first — there is no
  // explainer screen between picking a person and landing in their work —
  // and the walkthrough is something you dive into from there, with the way
  // back always present.
  const [roleId, setRoleId] = useState<RoleId | null>(null)
  const [inWalkthrough, setInWalkthrough] = useState(false)

  // Each of these is a whole new screen, not a section of the one before it.
  // Without this you arrive at the workbench already scrolled halfway down,
  // looking at the middle of a step you have not seen the top of.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [selection, roleId, inWalkthrough])

  function handleSession(next: SessionState) {
    setSession(next)
    const saved = saveSession(next)
    if (!saved) setSaveFailed(true)
  }

  function backToStart() {
    setSelection(null)
    setRoleId(null)
    setInWalkthrough(false)
  }

  if (selection === null) {
    return <StartView onSelect={setSelection} showFullNames={SHOW_FULL_NAMES} />
  }

  const backToStartButton = (
    <button type="button" onClick={backToStart} className="abn-app__back">
      &larr; Back to start
    </button>
  )

  if (selection === 'brainstorming') {
    return (
      <>
        {backToStartButton}
        <BrainstormingHubView onOpen={setSelection} showFullNames={SHOW_FULL_NAMES} />
      </>
    )
  }

  if (selection === 'workflow') {
    const role = roleId === null ? null : roleById(roleId)

    return (
      <div className="abn-demo">
        <div className="abn-demo__strip">
          {backToStartButton}
          {role !== null && inWalkthrough && (
            <button type="button" onClick={() => setInWalkthrough(false)} className="abn-app__back">
              &larr; Back to {role.screen === 'follow' ? 'your requests' : role.screen === 'queue' ? 'your queue' : 'the portfolio'}
            </button>
          )}
        </div>

        {role === null ? (
          <RolePickerView onPick={setRoleId} />
        ) : inWalkthrough ? (
          <WorkflowView session={session} onSession={handleSession} />
        ) : role.screen === 'follow' ? (
          <FollowView role={role} onSwitchRole={() => setRoleId(null)} onOpenWalkthrough={() => setInWalkthrough(true)} />
        ) : role.screen === 'queue' ? (
          <QueueView role={role} onSwitchRole={() => setRoleId(null)} onOpenWalkthrough={() => setInWalkthrough(true)} />
        ) : (
          <OversightView role={role} onSwitchRole={() => setRoleId(null)} onOpenWalkthrough={() => setInWalkthrough(true)} />
        )}
      </div>
    )
  }

  return (
    <>
      {saveFailed && (
        <p className="abn-save-warning" role="status">
          Changes are no longer being saved on this device. Keep going, but note anything important separately —
          it may not be here after a reload.
        </p>
      )}

      {backToStartButton}

      {selection === 'overview' ? (
        <OverviewView session={session} showFullNames={SHOW_FULL_NAMES} />
      ) : (
        <OwnerView
          initiativeId={selection}
          session={session}
          onSession={handleSession}
          showFullNames={SHOW_FULL_NAMES}
        />
      )}
    </>
  )
}
