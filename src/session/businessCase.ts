import type { StepInput, StepResult } from './types'

/** A human keeps reviewing, so no reduction can ever reach 100 percent. */
export const MAX_REDUCTION = 85

function clamp(value: number): number {
  if (value < 0) return 0
  if (value > MAX_REDUCTION) return MAX_REDUCTION
  return value
}

export function calculateStep(input: StepInput): StepResult {
  if (input.fte === null) {
    return { hasBaseline: false, freedFte: 0, residualReviewFte: 0 }
  }

  const reexplainingFte = (input.fte * input.timeSplit.reexplaining) / 100
  const checkingFte = (input.fte * input.timeSplit.checking) / 100

  const freedFte =
    (reexplainingFte * clamp(input.reductions.reexplaining)) / 100 +
    (checkingFte * clamp(input.reductions.checking)) / 100

  const reducibleFte = reexplainingFte + checkingFte
  const residualReviewFte = reducibleFte * (1 - MAX_REDUCTION / 100)

  return { hasBaseline: true, freedFte, residualReviewFte }
}

export function calculateSensitivity(input: StepInput, drop: number): StepResult {
  return calculateStep({
    ...input,
    reductions: {
      reexplaining: Math.max(0, input.reductions.reexplaining - drop),
      checking: Math.max(0, input.reductions.checking - drop),
    },
  })
}
