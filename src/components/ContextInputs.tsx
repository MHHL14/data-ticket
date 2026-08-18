import type { ContextInput } from '../content'
import type { ActivityState } from '../session/types'

interface Props {
  inputs: ContextInput[]
  state: ActivityState
  onToggleOption: (inputId: string, optionId: string, multiple: boolean) => void
  onText: (inputId: string, value: string) => void
  onImport: (inputId: string, fileName: string) => void
  /** Locked once the agents have run — the point is that the agent worked inside what it was given. */
  disabled: boolean
}

/**
 * What the human supplies, before any agent runs.
 *
 * This is the part that decides whether the tool reads as controllable or as
 * magical, so none of it is described in prose: every input is a control
 * somebody can actually change, and each one says plainly what happens if you
 * leave something out. An agent that "just knows" the scope is an agent
 * nobody can be accountable for.
 *
 * They lock once the action has been pressed, because the output on screen
 * belongs to the context it was produced from. Changing the scope afterwards
 * would quietly make the rows a lie.
 */
export function ContextInputs({ inputs, state, onToggleOption, onText, onImport, disabled }: Props) {
  if (inputs.length === 0) return null

  return (
    <section className="abn-context" aria-label="What you supply before the agents run">
      <div className="abn-context__head">
        <span className="abn-kicker">You supply this first</span>
        <p className="abn-context__lead">
          The agents work inside what you give them here. Nothing outside this scope is read, proposed or checked.
        </p>
      </div>

      <div className="abn-context__inputs">
        {inputs.map((input) => (
          <div key={input.id} className="abn-context__input" data-kind={input.kind}>
            {input.kind === 'selection' ? (
              <fieldset className="abn-context__fieldset" disabled={disabled}>
                <legend className="abn-context__label">{input.label}</legend>
                <p className="abn-context__help">{input.help}</p>
                <ul className="abn-context__options">
                  {input.options.map((option) => {
                    const selected = (state.selections[input.id] ?? []).includes(option.id)
                    return (
                      <li key={option.id}>
                        <label className="abn-context__option" data-selected={selected}>
                          <input
                            type={input.multiple ? 'checkbox' : 'radio'}
                            name={`${input.id}-${input.multiple ? option.id : 'choice'}`}
                            checked={selected}
                            onChange={() => onToggleOption(input.id, option.id, input.multiple)}
                          />
                          <span className="abn-context__option-label">{option.label}</span>
                          {option.detail !== undefined && (
                            <span className="abn-context__option-detail">{option.detail}</span>
                          )}
                        </label>
                      </li>
                    )
                  })}
                </ul>
              </fieldset>
            ) : input.kind === 'free-text' ? (
              <>
                <label className="abn-context__label" htmlFor={`abn-context-${input.id}`}>
                  {input.label}
                </label>
                <p className="abn-context__help">{input.help}</p>
                <textarea
                  id={`abn-context-${input.id}`}
                  className="abn-context__textarea"
                  rows={3}
                  disabled={disabled}
                  placeholder={input.placeholder}
                  value={state.text[input.id] ?? ''}
                  onChange={(event) => onText(input.id, event.target.value)}
                />
              </>
            ) : (
              <>
                <span className="abn-context__label">{input.label}</span>
                <p className="abn-context__help">{input.help}</p>
                <div className="abn-context__drop" data-attached={state.imports[input.id] !== undefined}>
                  <label className="abn-context__drop-label" htmlFor={`abn-context-${input.id}`}>
                    Drop a file here, or choose one — {input.accepts.join(' or ')}
                  </label>
                  <input
                    id={`abn-context-${input.id}`}
                    type="file"
                    className="abn-context__file"
                    accept={input.accepts.join(',')}
                    disabled={disabled}
                    onChange={(event) => {
                      const file = event.target.files?.[0]
                      if (file) onImport(input.id, file.name)
                    }}
                  />
                  {state.imports[input.id] !== undefined && (
                    <p className="abn-context__imported">
                      <b>{state.imports[input.id]}</b> attached. Nothing is read out of it in this prototype — the rows
                      below are prepared in advance.
                    </p>
                  )}
                </div>
              </>
            )}
          </div>
        ))}
      </div>
    </section>
  )
}
