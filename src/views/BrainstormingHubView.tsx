import type { CSSProperties } from 'react'
import { content } from '../content'
import type { InitiativeId, Owner } from '../content'

interface Props {
  onOpen: (selection: InitiativeId | 'overview') => void
  showFullNames: boolean
}

function ownerLabel(owners: Owner[], showFullNames: boolean): string {
  return owners.map((owner) => (showFullNames ? owner.fullName : owner.initials)).join(' & ')
}

/**
 * Behind the Brainstorming tile: the four owner sessions and the overview that
 * puts them side by side.
 *
 * These used to sit on the front page under their tile, which made the front
 * page a list of nine things rather than a choice between three. They live one
 * click in now — you decide which of the three rooms you are in first, and only
 * then which session.
 */
export function BrainstormingHubView({ onOpen, showFullNames }: Props) {
  return (
    <div className="abn-hub">
      <span className="abn-kicker">For the four owners, one at a time</span>
      <h1 className="abn-hub__title">Brainstorming</h1>
      <p className="abn-hub__lead">
        Walk an owner through their part of the chain. Capture what they believe in, what they rule out, and what they
        take on.
      </p>

      <div className="abn-hub__entries">
        {content.initiatives.map((initiative) => (
          <button
            key={initiative.id}
            type="button"
            onClick={() => onOpen(initiative.id)}
            className="abn-hub__entry"
            style={{ '--card-accent-color': initiative.laneColor } as CSSProperties}
          >
            <span className="abn-hub__entry-title">{initiative.title}</span>
            <span className="abn-hub__entry-meta">{ownerLabel(initiative.owners, showFullNames)}</span>
          </button>
        ))}

        <button
          type="button"
          onClick={() => onOpen('overview')}
          className="abn-hub__entry"
          style={{ '--card-accent-color': 'var(--yellow)' } as CSSProperties}
        >
          <span className="abn-hub__entry-title">Overview</span>
          <span className="abn-hub__entry-meta">All four side by side, across the process</span>
        </button>
      </div>
    </div>
  )
}
