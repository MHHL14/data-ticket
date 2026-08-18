import { changeSteps, content } from '../content'
import type { InitiativeId } from '../content'
import { Avatar, type AvatarId } from '../components/Avatar'
import { HeroArtwork } from '../components/HeroArtwork'
import { Spark } from '../components/Spark'

export type Selection = InitiativeId | 'overview' | 'workflow' | 'brainstorming'

interface Props {
  onSelect: (selection: Selection) => void
  showFullNames: boolean
}

const OWNER_AVATAR_IDS: AvatarId[] = [1, 2, 3, 4]

/* Every figure in the stat band is read out of the content model. A number
   typed into a front page is a number that quietly stops being true. */
const useCaseCount = content.useCases.length
const requirementTotal = content.useCases.reduce((total, useCase) => total + useCase.requirementCount, 0)
const entityCount = content.useCases.find((useCase) => useCase.isWalkthrough)!.entityCoverage.length
const stepCount = changeSteps.length

type ArtVariant = 'network' | 'bars' | 'line'

/**
 * The banded artwork at the top of each tile, from the three `.art` blocks in
 * public/ux/v2.html. A gradient plus one flat white shape at low opacity —
 * enough to tell three tiles apart at a glance without any of them
 * illustrating a concept literally.
 */
function TileArt({ variant }: { variant: ArtVariant }) {
  const gradients: Record<ArtVariant, string> = {
    network: 'linear-gradient(160deg, var(--blue) 0%, var(--green-dark) 100%)',
    bars: 'linear-gradient(160deg, var(--yellow) 0%, var(--olive-green) 100%)',
    line: 'linear-gradient(160deg, var(--green) 0%, var(--green-mid) 100%)',
  }

  return (
    <div className="abn-start__art" style={{ background: gradients[variant] }} aria-hidden="true">
      <svg width="100%" height="132" viewBox="0 0 400 132" preserveAspectRatio="none" focusable="false">
        {variant === 'network' && (
          <g fill="#fff" opacity="0.28">
            <circle cx="70" cy="40" r="26" />
            <circle cx="150" cy="88" r="26" />
            <circle cx="240" cy="34" r="26" />
            <circle cx="320" cy="92" r="26" />
            <path d="M70 40 L150 88 L240 34 L320 92" stroke="#fff" strokeWidth="2.5" fill="none" />
          </g>
        )}
        {variant === 'bars' && (
          <g fill="#fff" opacity="0.3">
            <rect x="40" y="70" width="42" height="62" />
            <rect x="102" y="46" width="42" height="86" />
            <rect x="164" y="86" width="42" height="46" />
            <rect x="226" y="26" width="42" height="106" />
            <rect x="288" y="58" width="42" height="74" />
          </g>
        )}
        {variant === 'line' && (
          <g opacity="0.32">
            <path
              d="M0 100 L60 100 L60 74 L120 74 L120 100 L180 100 L180 48 L240 48 L240 84 L300 84 L300 30 L400 30"
              stroke="#fff"
              strokeWidth="3"
              fill="none"
            />
            <g fill="#fff">
              <circle cx="120" cy="74" r="7" />
              <circle cx="240" cy="48" r="7" />
              <circle cx="300" cy="30" r="7" />
            </g>
          </g>
        )}
      </svg>
    </div>
  )
}

/**
 * The front door — three ways in, for three audiences, built to the approved
 * visual direction in public/ux/v2.html: a dark hero with the wordmark set as
 * plain text, a stat band in large numerals, and three tiles with banded
 * artwork, each carrying its own entries beneath it.
 *
 * The wordmark is text on purpose. The brand mark is a fixed asset and
 * recolouring it to sit on a dark surface is not allowed, so the hero spells
 * the name instead of tinting a logo.
 *
 * Brainstorming is where the four owners were walked through their part of
 * the chain — kept, but no longer the front door. The MT storyline does not
 * exist yet and says so plainly rather than pretending with a stub. The demo
 * is the product, and it opens by asking who you are.
 */
export function StartView({ onSelect }: Props) {
  return (
    <div className="abn-start">
      <section className="abn-hero">
        <HeroArtwork />
        <span className="abn-hero__wordmark">ABN AMRO</span>
        <span className="abn-hero__kicker">Finance &amp; Risk · Data</span>
        <h1 className="abn-hero__title">Big ticket Data — the AI opportunities</h1>
        <p className="abn-hero__lead">Three ways to look at the same process, depending on who is in the room.</p>
      </section>

      <ul className="abn-stats" aria-label="The process in figures">
        <li className="abn-stat">
          <span className="abn-stat__label">Use cases in scope</span>
          <span className="abn-stat__value">{useCaseCount}</span>
          <span className="abn-stat__sub">each with its own scale</span>
        </li>
        <li className="abn-stat">
          <span className="abn-stat__label">Data requirements</span>
          <span className="abn-stat__value">{requirementTotal}</span>
          <span className="abn-stat__sub">every one through the same chain</span>
        </li>
        <li className="abn-stat">
          <span className="abn-stat__label">Delivering entities</span>
          <span className="abn-stat__value">{entityCount}</span>
          <span className="abn-stat__sub">coverage differs per entity</span>
        </li>
        <li className="abn-stat">
          <span className="abn-stat__label">Steps in the process</span>
          <span className="abn-stat__value">{stepCount}</span>
          <span className="abn-stat__sub">seven desks between them</span>
        </li>
      </ul>

      <div className="abn-start__columns">
        <button type="button" className="abn-start__tile" onClick={() => onSelect('brainstorming')}>
          <TileArt variant="network" />
          <span className="abn-start__tile-body">
            <span className="abn-kicker">For the four owners, one at a time</span>
            <span className="abn-start__tile-title-row">
              <h2 className="abn-start__tile-title">Brainstorming</h2>
            </span>
            <span className="abn-start__tile-text">
              Walk an owner through their part of the chain. Capture what they believe in, what they rule out, and what
              they take on.
            </span>
            <span className="abn-start__avatars" aria-hidden="true">
              {OWNER_AVATAR_IDS.map((id) => (
                <Avatar key={id} id={id} size={30} label={`Owner ${id}`} />
              ))}
            </span>
            <span className="abn-start__tile-cta">
              {content.initiatives.length} sessions and the overview &rarr;
            </span>
          </span>
        </button>

        <div className="abn-start__tile abn-start__tile--off" aria-label="MT storyline — not built yet">
          <TileArt variant="bars" />
          <span className="abn-start__tile-body">
            <span className="abn-kicker">For a management team</span>
            <span className="abn-start__tile-title-row">
              <h2 className="abn-start__tile-title">MT storyline</h2>
              <span className="abn-pill abn-pill--amber abn-start__badge">Not built yet</span>
            </span>
            <span className="abn-start__tile-text">
              What the work costs today, what the agents take on, what has to be built underneath, and in what order.
            </span>
            <span className="abn-start__tile-cta abn-start__tile-cta--off">Coming next</span>
          </span>
        </div>

        <button
          type="button"
          className="abn-start__tile abn-start__tile--primary"
          onClick={() => onSelect('workflow')}
        >
          <TileArt variant="line" />
          <span className="abn-start__tile-body">
            <span className="abn-kicker">For anyone who needs to see it work</span>
            <span className="abn-start__tile-title-row">
              <h2 className="abn-start__tile-title">Demo</h2>
            </span>
            <span className="abn-start__tile-text">
              Pick who you are today and land in that person&rsquo;s work — with agents preparing every step and a
              person deciding at every gate.
            </span>
            <span className="abn-start__tile-cta">
              <Spark size={14} />
              Seven people, {stepCount} steps, one request &rarr;
            </span>
          </span>
        </button>
      </div>
    </div>
  )
}
