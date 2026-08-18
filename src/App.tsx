import { useState } from 'react'
import { StartView, type Selection } from './views/StartView'
import { ProcessBar } from './components/ProcessBar'
import { OpportunityCard } from './components/OpportunityCard'
import { BusinessCaseSliders } from './components/BusinessCaseSliders'
import { content } from './content'
import type { OpportunityResponse, StepInput } from './session/types'

export function App() {
  const [selection, setSelection] = useState<Selection | null>(null)
  const [activeStep, setActiveStep] = useState(1)
  // TEMPORARY — task 15 puts OpportunityCard in the real step panel. Local state here
  // only so the card can be seen and clicked through in the browser.
  const [responses, setResponses] = useState<Record<string, OpportunityResponse>>({})
  // TEMPORARY — task 15 puts BusinessCaseSliders in the real step panel. Local state
  // here only so the sliders can be seen and dragged in the browser.
  const [stepInput, setStepInput] = useState<StepInput>({
    fte: 22,
    timeSplit: { waiting: 40, reexplaining: 30, checking: 30 },
    reductions: { reexplaining: 40, checking: 40 },
  })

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

        {/* TEMPORARY — task 15 wires BusinessCaseSliders into the real step panel. */}
        <div style={{ marginTop: 'var(--space-lg)' }}>
          <BusinessCaseSliders input={stepInput} onChange={setStepInput} />
        </div>

        {/* TEMPORARY — task 15 wires OpportunityCard into the real step panel. */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)', marginTop: 'var(--space-lg)' }}>
          {content.opportunities
            .filter((o) => o.initiativeId === selection)
            .slice(0, 2)
            .map((opportunity) => (
              <OpportunityCard
                key={opportunity.id}
                opportunity={opportunity}
                response={responses[opportunity.id] ?? null}
                onRespond={(r) => setResponses((prev) => ({ ...prev, [opportunity.id]: r }))}
              />
            ))}
        </div>
      </div>
    </div>
  )
}
