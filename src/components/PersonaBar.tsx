import { content } from '../content'
import type { Role } from '../content'
import { PersonaAvatar } from './PersonaAvatar'

interface Props {
  role: Role
  /** Back to "who are you today". Every screen keeps this within reach — the switch is the demo. */
  onSwitchRole: () => void
}

/**
 * The application bar, carried by all three screen archetypes. Built to the
 * `.bar` block in public/ux/v2.html: dark green, the wordmark set as plain
 * text — never a recoloured brand mark — the product name, and the person
 * you currently are on the right.
 *
 * The persona chip is the whole point of the demo being a demo. A request
 * does not get faster because one analyst gets faster; it moves between
 * seven desks, and the chip changing is what makes that visible. So the way
 * to change it sits in the chip itself rather than behind a menu.
 */
export function PersonaBar({ role, onSwitchRole }: Props) {
  return (
    <header className="abn-persona-bar">
      <span className="abn-persona-bar__wordmark">ABN AMRO</span>
      <span className="abn-persona-bar__product">{content.workflow.context.productName}</span>
      <span className="abn-persona-bar__env">Prototype</span>

      <div className="abn-persona-bar__persona">
        <div className="abn-persona-bar__identity">
          <span className="abn-persona-bar__name">{role.persona.name}</span>
          <span className="abn-persona-bar__job">
            {role.persona.jobTitle} · {role.persona.department}
          </span>
        </div>
        <PersonaAvatar persona={role.persona} size={36} onDark />
        <button type="button" className="abn-persona-bar__switch" onClick={onSwitchRole}>
          Switch role
        </button>
      </div>
    </header>
  )
}
