import { useState } from 'react'
import { StartView, type Selection } from './views/StartView'
import { OwnerView } from './views/OwnerView'
import { FlowView } from './components/FlowView'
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

  function handleSession(next: SessionState) {
    setSession(next)
    const saved = saveSession(next)
    if (!saved) setSaveFailed(true)
  }

  if (selection === null) {
    return <StartView onSelect={setSelection} showFullNames={SHOW_FULL_NAMES} />
  }

  return (
    <>
      {saveFailed && (
        <p className="abn-save-warning" role="status">
          Changes are no longer being saved on this device. Keep going, but note anything important separately —
          it may not be here after a reload.
        </p>
      )}

      <button
        type="button"
        onClick={() => setSelection(null)}
        style={{
          background: 'none',
          border: 0,
          padding: 0,
          font: 'inherit',
          color: 'var(--teal)',
          cursor: 'pointer',
          margin: 'var(--space-lg) var(--space-lg) 0',
        }}
      >
        &larr; Back to start
      </button>

      {selection === 'overview' ? (
        <div style={{ maxWidth: 1120, margin: '0 auto', padding: 'var(--space-lg) var(--space-lg) var(--space-xl)' }}>
          <span className="abn-kicker">Cross-initiative</span>
          <h1 style={{ fontSize: 'var(--fs-page-title)', marginTop: 'var(--space-xs)' }}>Overview</h1>
          <hr className="abn-gold-line" />
          <p style={{ margin: 'var(--space-lg) 0' }}>
            The end-to-end flow, provisionally shown here — task 18 adds the landscape-grid view around it.
          </p>
          <FlowView stepNumbers={null} />
        </div>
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
