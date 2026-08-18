import type { CSSProperties } from 'react'
import { content } from '../content'
import type { InitiativeId, Owner } from '../content'
import { Avatar, type AvatarId } from '../components/Avatar'

export type Selection = InitiativeId | 'overview' | 'workflow'

interface Props {
  onSelect: (selection: Selection) => void
  showFullNames: boolean
}

function ownerLabel(owners: Owner[], showFullNames: boolean): string {
  return owners.map((owner) => (showFullNames ? owner.fullName : owner.initials)).join(' & ')
}

const OWNER_AVATAR_IDS: AvatarId[] = [1, 2, 3, 4]

/**
 * Three ways in, for three audiences — built to screen 1 of public/ux/index.html.
 * Brainstorming is where the four initiative owners were judged, kept here as
 * cards but no longer the front door. The MT storyline is the business case
 * end to end; it does not exist yet, so its card says so plainly instead of
 * pretending with a stub screen. The demo is the product, walked step by step.
 */
export function StartView({ onSelect, showFullNames }: Props) {
  return (
    <div className="abn-start">
      <img src="/brand/abn-amro-logo.png" alt="ABN AMRO" className="abn-start__logo" />

      <span className="abn-kicker">Finance &amp; Risk · AI programme</span>
      <h1 className="abn-start__title">Change process — AI opportunities</h1>
      <hr className="abn-gold-line" />

      <p className="abn-start__intro">One process, three ways to look at it — depending on who is in the room.</p>

      <section className="abn-start__section">
        <div className="abn-start__tile" style={{ '--card-accent-color': 'var(--blue)' } as CSSProperties}>
          <span className="abn-kicker">For the four initiative owners, one at a time</span>
          <h2 className="abn-start__tile-title">Brainstorming</h2>
          <p className="abn-start__tile-text">
            Walk an initiative owner through their part of the chain, capture what they believe in, what they rule
            out and what they take on — plus the cross-initiative overview.
          </p>
          <div className="abn-start__avatars" aria-hidden="true">
            {OWNER_AVATAR_IDS.map((id) => (
              <Avatar key={id} id={id} size={28} label={`Initiative owner ${id}`} />
            ))}
          </div>
          <span className="abn-start__tile-cta">Open one of the sessions below</span>
        </div>

        <div className="abn-start__grid">
          {content.initiatives.map((initiative) => (
            <button
              key={initiative.id}
              type="button"
              onClick={() => onSelect(initiative.id)}
              className="abn-card abn-card--accent"
              style={
                {
                  '--card-accent-color': initiative.laneColor,
                  textAlign: 'left',
                  cursor: 'pointer',
                  font: 'inherit',
                  color: 'inherit',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 'var(--space-xs)',
                } as CSSProperties
              }
            >
              <span className="abn-kicker">Initiative {initiative.number}</span>
              <span style={{ fontSize: 'var(--fs-heading)', fontWeight: 'var(--fw-bold)', color: 'var(--text-body)' }}>
                {initiative.title}
              </span>
              <p style={{ fontSize: 'var(--fs-body-sm)', margin: 0 }}>{initiative.objective}</p>
              <span
                style={{
                  fontSize: 'var(--fs-body-sm)',
                  fontWeight: 'var(--fw-bold)',
                  color: 'var(--text-body)',
                  marginTop: 'auto',
                }}
              >
                {ownerLabel(initiative.owners, showFullNames)}
              </span>
            </button>
          ))}

          <button
            type="button"
            onClick={() => onSelect('overview')}
            className="abn-card abn-card--accent"
            style={
              {
                '--card-accent-color': 'var(--yellow)',
                textAlign: 'left',
                cursor: 'pointer',
                font: 'inherit',
                color: 'inherit',
                display: 'flex',
                flexDirection: 'column',
                gap: 'var(--space-xs)',
                gridColumn: '1 / -1',
              } as CSSProperties
            }
          >
            <span className="abn-kicker">Cross-initiative</span>
            <span style={{ fontSize: 'var(--fs-heading)', fontWeight: 'var(--fw-bold)', color: 'var(--text-body)' }}>
              Overview
            </span>
            <p style={{ fontSize: 'var(--fs-body-sm)', margin: 0 }}>
              See all four initiatives side by side across the seven-step process.
            </p>
          </button>
        </div>
      </section>

      <section className="abn-start__section">
        <div className="abn-start__tile" style={{ '--card-accent-color': 'var(--yellow)' } as CSSProperties}>
          <span className="abn-kicker">For a management team</span>
          <h2 className="abn-start__tile-title">MT storyline</h2>
          <p className="abn-start__tile-text">
            The business case, end to end — what the work costs today, what the agents would take on, what has to
            be built underneath it, and in what order.
          </p>
        </div>

        <div className="abn-start__not-built">
          <span className="abn-pill abn-pill--amber">Not built yet</span>
          <span className="abn-start__not-built-title">MT storyline</span>
          <p className="abn-start__not-built-text">
            This walk-through does not exist yet — it is on the roadmap. For now, the business case lives inside the
            brainstorming sessions and the overview.
          </p>
        </div>
      </section>

      <section className="abn-start__section">
        <div className="abn-start__tile" style={{ '--card-accent-color': 'var(--green)' } as CSSProperties}>
          <span className="abn-kicker">For anyone who needs to see the product working</span>
          <h2 className="abn-start__tile-title">Demo</h2>
          <p className="abn-start__tile-text">
            Follow one request through all ten steps of the intake — with the agents doing the work and a person
            deciding at every gate.
          </p>
          <span className="abn-start__tile-cta">Open the walkthrough below</span>
        </div>

        <button
          type="button"
          onClick={() => onSelect('workflow')}
          className="abn-card abn-card--accent"
          style={
            {
              '--card-accent-color': 'var(--cyan-blue)',
              textAlign: 'left',
              cursor: 'pointer',
              font: 'inherit',
              color: 'inherit',
              display: 'flex',
              flexDirection: 'column',
              gap: 'var(--space-xs)',
              width: '100%',
            } as CSSProperties
          }
        >
          <span className="abn-kicker">Ten-step walkthrough</span>
          <span style={{ fontSize: 'var(--fs-heading)', fontWeight: 'var(--fw-bold)', color: 'var(--text-body)' }}>
            Data requirements workflow
          </span>
          <p style={{ fontSize: 'var(--fs-body-sm)', margin: 0 }}>
            Walk one request through the process as it would actually run — from an informal ask to a signed-off
            submission — with the agents that could take on each step.
          </p>
        </button>
      </section>
    </div>
  )
}
