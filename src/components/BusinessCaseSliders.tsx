import { calculateSensitivity, calculateStep, MAX_REDUCTION } from '../session/businessCase'
import type { StepInput } from '../session/types'

interface Props {
  input: StepInput
  onChange: (next: StepInput) => void
}

const SENSITIVITY_DROP = 10

/** Above any real step's headcount — a ceiling that catches a fat-fingered exponent
 * (e.g. "3e5") without ever being mistaken for a plausible value. */
const FTE_CEILING = 1000

function formatFte(value: number): string {
  return `${value.toFixed(1)} FTE`
}

/**
 * The business case for one process step: two sliders (re-explaining, checking) and
 * the freed capacity they produce. Controlled — holds no state of its own, every
 * change goes out through onChange and comes back as a new input.
 *
 * Three rules shape this, all deliberate:
 *  - Waiting time has no slider. It is a process problem, not an AI problem, and
 *    showing a slider for it would misrepresent what the tool can fix.
 *  - Neither slider can pass MAX_REDUCTION (85). A human keeps reviewing, so the
 *    residual review effort is shown as its own line, not rounded away.
 *  - A missing FTE baseline (fte === null) is not rendered as zero. It is the first
 *    question to ask this owner, and the copy says so plainly.
 */
export function BusinessCaseSliders({ input, onChange }: Props) {
  const result = calculateStep(input)
  const sensitivity = calculateSensitivity(input, SENSITIVITY_DROP)

  function changeFte(raw: string) {
    if (raw.trim() === '') {
      onChange({ ...input, fte: null })
      return
    }
    const parsed = Number(raw)
    // Reject rather than clamp: a clamped value would show the owner a number they
    // did not type, and this component's whole purpose is that its figures are
    // trustworthy. Leave the current value unchanged, exactly as for a non-numeric
    // string.
    if (Number.isNaN(parsed) || parsed < 0 || parsed > FTE_CEILING) return
    onChange({ ...input, fte: parsed })
  }

  function changeReduction(key: 'reexplaining' | 'checking', raw: string) {
    onChange({ ...input, reductions: { ...input.reductions, [key]: Number(raw) } })
  }

  return (
    <div className="abn-bcs">
      <div className="abn-bcs__baseline">
        <label className="abn-kicker" htmlFor="abn-bcs-fte">
          FTE in this step
        </label>
        {input.fte === null ? (
          <p className="abn-bcs__missing">
            We do not have this number yet. Ask the owner — do not guess it.
          </p>
        ) : (
          <span className="abn-bcs__assumption-tag">Assumption — correct it if it is wrong</span>
        )}
        <input
          id="abn-bcs-fte"
          type="number"
          inputMode="decimal"
          min={0}
          step={0.5}
          value={input.fte ?? ''}
          onChange={(e) => changeFte(e.target.value)}
          className="abn-bcs__fte-input"
        />
      </div>

      <div className="abn-bcs__waiting">
        <span className="abn-kicker">
          Waiting on someone else — {input.timeSplit.waiting}% of the time
        </span>
        <p className="abn-bcs__waiting-text">
          This is a process, not AI problem. No slider touches it — fixing it means
          changing who has to wait for whom, not adding automation.
        </p>
      </div>

      <div className="abn-bcs__slider">
        <label className="abn-bcs__slider-label" htmlFor="abn-bcs-reexplaining">
          Re-explaining — {input.timeSplit.reexplaining}% of the time, reduced by{' '}
          {input.reductions.reexplaining}%
        </label>
        <input
          id="abn-bcs-reexplaining"
          type="range"
          min={0}
          max={MAX_REDUCTION}
          value={input.reductions.reexplaining}
          aria-valuetext={`reduced by ${input.reductions.reexplaining} percent`}
          onChange={(e) => changeReduction('reexplaining', e.target.value)}
          className="abn-bcs__slider-input"
        />
      </div>

      <div className="abn-bcs__slider">
        <label className="abn-bcs__slider-label" htmlFor="abn-bcs-checking">
          Checking afterwards — {input.timeSplit.checking}% of the time, reduced by{' '}
          {input.reductions.checking}%
        </label>
        <input
          id="abn-bcs-checking"
          type="range"
          min={0}
          max={MAX_REDUCTION}
          value={input.reductions.checking}
          aria-valuetext={`reduced by ${input.reductions.checking} percent`}
          onChange={(e) => changeReduction('checking', e.target.value)}
          className="abn-bcs__slider-input"
        />
      </div>

      {result.hasBaseline ? (
        <>
          <div className="abn-bcs__freed">
            <span className="abn-kicker abn-bcs__freed-kicker">Freed capacity</span>
            <p className="abn-bcs__freed-value">{formatFte(result.freedFte)}</p>
          </div>

          <div className="abn-bcs__residual">
            <span className="abn-kicker abn-bcs__residual-kicker">
              Review effort that always remains
            </span>
            <p className="abn-bcs__residual-value">{formatFte(result.residualReviewFte)}</p>
            <p className="abn-bcs__residual-text">
              A human keeps reviewing, so no reduction reaches 100%. This is what stays,
              on top of what is freed above.
            </p>
          </div>

          <div className="abn-bcs__sensitivity">
            <span className="abn-kicker">
              If the owner is {SENSITIVITY_DROP} points less optimistic
            </span>
            <p className="abn-bcs__sensitivity-value">{formatFte(sensitivity.freedFte)} freed</p>
          </div>
        </>
      ) : (
        <p className="abn-bcs__no-result">
          No FTE baseline yet, so there is no freed-capacity number to show — supply the
          baseline above once it is known.
        </p>
      )}
    </div>
  )
}
