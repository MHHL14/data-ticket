import type { CSSProperties } from 'react'
import { changeSteps, content, roles, stepsForRole } from '../content'
import type { Role, RoleId, RoleScreen } from '../content'
import { PersonaAvatar } from '../components/PersonaAvatar'
import { Spark } from '../components/Spark'
import { HeroArtwork } from '../components/HeroArtwork'

interface Props {
  onPick: (roleId: RoleId) => void
}

/** What each archetype is called on screen. The user picks a person, not an architecture. */
const SCREEN_LABEL: Record<RoleScreen, string> = {
  follow: 'My requests',
  queue: 'Work queue',
  oversight: 'Portfolio',
}

/** "Steps 4–5" for a run, "Steps 1 and 6" for the requester, "Every step" when a role spans all six. */
function stepRange(role: Role): string {
  const numbers = [...role.stepNumbers].sort((a, b) => a - b)
  if (numbers.length === changeSteps.length) return 'Every step'
  if (numbers.length === 1) return `Step ${numbers[0]}`

  const runs: number[][] = []
  for (const number of numbers) {
    const last = runs[runs.length - 1]
    if (last && number === last[last.length - 1]! + 1) last.push(number)
    else runs.push([number])
  }

  const parts = runs.map((run) => (run.length === 1 ? `${run[0]}` : `${run[0]}–${run[run.length - 1]}`))
  return `Steps ${parts.slice(0, -1).join(', ')}${parts.length > 1 ? ' and ' : ''}${parts[parts.length - 1]}`
}

/**
 * The front door of the demo: who are you today. There is no explainer
 * screen behind it — picking a card lands you straight in that person's
 * work, because the thing being demonstrated is what the work looks like
 * from inside one desk rather than from above the process.
 *
 * Seven cards, seven accents, seven jobs. Nothing here says how many steps
 * the programme has or what any of it would cost; that vocabulary belongs to
 * the other two ways into this app.
 */
export function RolePickerView({ onPick }: Props) {
  return (
    <div className="abn-rolepicker">
      <section className="abn-hero">
        <HeroArtwork />
        <span className="abn-hero__wordmark">ABN AMRO</span>
        <span className="abn-hero__kicker">{content.workflow.context.productName}</span>
        <h1 className="abn-hero__title">Who are you today?</h1>
        <p className="abn-hero__lead">
          The change process is {changeSteps.length} steps, but it passes seven desks before it is answered. Pick one
          and you land straight in that person&rsquo;s work — their queue, their requests, their view of the chain.
        </p>
      </section>

      <ul className="abn-rolepicker__grid">
        {roles.map((role) => {
          const steps = stepsForRole(role.id)
          return (
            <li key={role.id}>
              <button
                type="button"
                className="abn-rolepicker__card"
                style={{ '--card-accent-color': role.persona.accentColor } as CSSProperties}
                onClick={() => onPick(role.id)}
              >
                <span className="abn-rolepicker__accent" aria-hidden="true" />

                <span className="abn-rolepicker__head">
                  <PersonaAvatar persona={role.persona} size={48} />
                  <span className="abn-rolepicker__identity">
                    <span className="abn-rolepicker__name">{role.persona.name}</span>
                    <span className="abn-rolepicker__job">{role.persona.jobTitle}</span>
                    <span className="abn-rolepicker__department">{role.persona.department}</span>
                  </span>
                </span>

                {/* For some people the desk and the job title are the same words —
                    printing both just reads as a stutter on the card. */}
                {role.name === role.persona.jobTitle ? null : (
                  <span className="abn-rolepicker__role">{role.name}</span>
                )}
                <span className="abn-rolepicker__accountable">{role.accountableFor}</span>

                <span className="abn-rolepicker__foot">
                  <span className="abn-rolepicker__steps">
                    <span className="abn-kicker abn-rolepicker__steps-label">{stepRange(role)}</span>
                    <span className="abn-rolepicker__steps-titles">{steps.map((step) => step.title).join(' · ')}</span>
                  </span>
                  <span className="abn-pill abn-rolepicker__screen">{SCREEN_LABEL[role.screen]}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>

      <p className="abn-rolepicker__note">
        <Spark size={13} />
        Agents prepare the work at every desk. Nobody in this chain is replaced by one — the preparation lands on a
        person, and the person decides.
      </p>
    </div>
  )
}
