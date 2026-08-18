import { content } from '../content'
import type { InitiativeId, Owner } from '../content'

export type Selection = InitiativeId | 'overview' | 'workflow'

interface Props {
  onSelect: (selection: Selection) => void
  showFullNames: boolean
}

function ownerLabel(owners: Owner[], showFullNames: boolean): string {
  return owners.map((owner) => (showFullNames ? owner.fullName : owner.initials)).join(' & ')
}

export function StartView({ onSelect, showFullNames }: Props) {
  return (
    <div style={{ maxWidth: 1120, margin: '0 auto', padding: 'var(--space-xl) var(--space-lg)' }}>
      <img
        src="/brand/abn-amro-logo.png"
        alt="ABN AMRO"
        style={{ height: 40, width: 'auto', marginBottom: 'var(--space-lg)' }}
      />

      <span className="abn-kicker">Finance &amp; Risk · AI programme</span>
      <h1 style={{ fontSize: 'var(--fs-hero)', marginTop: 'var(--space-xs)' }}>Change process — AI opportunities</h1>
      <hr className="abn-gold-line" />

      <p style={{ marginTop: 'var(--space-md)', maxWidth: 640 }}>
        Choose an initiative to walk through its part of the seven-step data change process, or open the overview to
        see all four together.
      </p>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, 1fr)',
          gap: 'var(--card-gap)',
          marginTop: 'var(--space-lg)',
        }}
      >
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
              } as React.CSSProperties
            }
          >
            <span className="abn-kicker">Initiative {initiative.number}</span>
            <span style={{ fontSize: 'var(--fs-heading)', fontWeight: 'var(--fw-bold)', color: 'var(--text-body)' }}>
              {initiative.title}
            </span>
            <p style={{ fontSize: 'var(--fs-body-sm)', margin: 0 }}>{initiative.objective}</p>
            <span style={{ fontSize: 'var(--fs-body-sm)', fontWeight: 'var(--fw-bold)', color: 'var(--text-body)', marginTop: 'auto' }}>
              {ownerLabel(initiative.owners, showFullNames)}
            </span>
          </button>
        ))}
      </div>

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
            width: '100%',
            marginTop: 'var(--card-gap)',
          } as React.CSSProperties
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
            marginTop: 'var(--space-sm)',
          } as React.CSSProperties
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
    </div>
  )
}
