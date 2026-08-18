import type { Persona } from '../content'

interface Props {
  persona: Persona
  /** Diameter in pixels. Defaults to 40. */
  size?: number
}

/**
 * A photo substitute for a stand-in colleague: a disc in that persona's own
 * accent colour, with their initials in it. Not a photograph and not a stock
 * portrait — this prototype never pictures a person — but distinct enough
 * that seven of them side by side read as seven different people.
 *
 * The accent carries the ring and a wash of the fill; the initials are always
 * set in the dark heading colour rather than in the accent, so a light accent
 * such as the brand yellow stays as readable as a dark one. That is why this
 * component exists beside Avatar, which has four fixed palettes and no room
 * for a seventh.
 */
export function PersonaAvatar({ persona, size = 40 }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      role="img"
      aria-label={`${persona.name}, ${persona.jobTitle}`}
      style={{ flexShrink: 0, display: 'block' }}
    >
      <circle cx="20" cy="20" r="19" fill={persona.accentColor} opacity="0.18" />
      <circle cx="20" cy="20" r="19" fill="none" stroke={persona.accentColor} strokeWidth="2" />
      <text
        x="20"
        y="20"
        dy="0.36em"
        textAnchor="middle"
        fill="var(--green-dark)"
        fontFamily="var(--font-base)"
        fontSize="15"
        fontWeight="700"
        letterSpacing="0.5"
      >
        {persona.initials}
      </text>
    </svg>
  )
}
