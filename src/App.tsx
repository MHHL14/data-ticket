import { useState } from 'react'
import { StartView, type Selection } from './views/StartView'

export function App() {
  const [selection, setSelection] = useState<Selection | null>(null)

  if (selection === null) {
    return <StartView onSelect={setSelection} showFullNames />
  }

  return (
    <div style={{ maxWidth: 760, margin: '0 auto', padding: 'var(--space-xl) var(--space-lg)' }}>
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

      <span className="abn-kicker">Placeholder</span>
      <h1 style={{ fontSize: 'var(--fs-page-title)', marginTop: 'var(--space-xs)' }}>Selected: {selection}</h1>
      <hr className="abn-gold-line" />
    </div>
  )
}
