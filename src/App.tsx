import { useState } from 'react'
import { StartView, type Selection } from './views/StartView'
import { ProcessBar } from './components/ProcessBar'
import { StepPanel } from './components/StepPanel'
import { content } from './content'
import { emptySession } from './session/store'
import type { SessionState } from './session/types'

export function App() {
  const [selection, setSelection] = useState<Selection | null>(null)
  const [activeStep, setActiveStep] = useState(1)
  // TEMPORARY — task 16 wires session state through the real owner view (load/save,
  // export/import). Local state here only so StepPanel can be seen and clicked
  // through in the browser ahead of that.
  const [session, setSession] = useState<SessionState>(emptySession())

  if (selection === null) {
    return <StartView onSelect={setSelection} showFullNames />
  }

  // TEMPORARY — task 16 wires ProcessBar into the real owner view. This is here only
  // so ProcessBar can be seen and judged in the browser; the placeholder below it
  // remains an obvious placeholder, not a stand-in for the owner screen.
  const initiative = content.initiatives.find((i) => i.id === selection)
  const highlightedSteps = initiative?.stepNumbers ?? []

  return (
    <div style={{ maxWidth: 1120, margin: '0 auto', padding: 'var(--space-xl) var(--space-lg)' }}>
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
          marginBottom: 'var(--space-lg)',
        }}
      >
        &larr; Back to start
      </button>

      <ProcessBar highlightedSteps={highlightedSteps} activeStep={activeStep} onSelect={setActiveStep} />

      <div style={{ maxWidth: 760, margin: '0 auto' }}>
        <span className="abn-kicker" style={{ display: 'block', marginTop: 'var(--space-lg)' }}>
          Placeholder — task 16 replaces this with the real owner view
        </span>
        <h1 style={{ fontSize: 'var(--fs-page-title)', marginTop: 'var(--space-xs)' }}>Selected: {selection}</h1>
        <hr className="abn-gold-line" />

        {/* TEMPORARY — task 16 wires StepPanel into the real owner view (with real
            session load/save). Here only so it can be seen and clicked through in
            the browser ahead of that; the overview entry point has no single step,
            so it falls back to a plain note. */}
        <div style={{ marginTop: 'var(--space-lg)' }}>
          {selection === 'overview' ? (
            <p>This cross-initiative entry point has no single step to show — task 18 builds its own view.</p>
          ) : (
            <StepPanel
              step={content.steps.find((s) => s.number === activeStep)!}
              initiativeId={selection}
              session={session}
              onSession={setSession}
            />
          )}
        </div>
      </div>
    </div>
  )
}
