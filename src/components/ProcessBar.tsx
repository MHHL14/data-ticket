import { content } from '../content'

interface Props {
  /** Step numbers that belong to the initiative currently being walked through. */
  highlightedSteps: number[]
  /** The step number currently on screen. */
  activeStep: number
  onSelect: (stepNumber: number) => void
}

/**
 * Always renders all seven steps of the process, full stop. This bar's job is not
 * navigation within one owner's steps — it is to keep the owner aware that his steps
 * are a segment of a longer chain the other three parties own. Steps outside the
 * current initiative are dimmed, never hidden, and stay just as clickable.
 */
export function ProcessBar({ highlightedSteps, activeStep, onSelect }: Props) {
  return (
    <nav aria-label="Seven-step data change process" className="abn-process-bar">
      <ol className="abn-process-bar__list">
        {content.steps.map((step) => {
          const isHighlighted = highlightedSteps.includes(step.number)
          const isActive = step.number === activeStep

          return (
            <li key={step.number} className="abn-process-bar__item">
              <button
                type="button"
                onClick={() => onSelect(step.number)}
                data-dimmed={isHighlighted ? 'false' : 'true'}
                aria-current={isActive ? 'step' : undefined}
                className="abn-process-bar__step"
              >
                <span className="abn-kicker abn-process-bar__kicker">
                  {isActive && (
                    <span aria-hidden="true" className="abn-process-bar__marker">
                      ◌{' '}
                    </span>
                  )}
                  Step {step.number}
                </span>
                <span className="abn-process-bar__title">{step.title}</span>
                <span className="abn-process-bar__responsible">{step.responsible}</span>
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
