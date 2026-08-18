export type AvatarId = 1 | 2 | 3 | 4

interface Props {
  /** Which of the four portrait palettes to render. */
  id: AvatarId
  /** Diameter in pixels. Defaults to 32. */
  size?: number
  /** Accessible label — who this stands for (a name, or e.g. "Initiative owner 2"). */
  label: string
}

/** bg = the disc behind the figure, fill = head and shoulders. Every colour
 * comes from src/styles/tokens.css — four different families so the four
 * portraits stay distinguishable side by side, the way the four initiative
 * lane colours do. */
const PALETTE: Record<AvatarId, { bg: string; fill: string }> = {
  1: { bg: 'var(--green-vlight)', fill: 'var(--petrol)' },
  2: { bg: 'var(--green-lighter)', fill: 'var(--green-dark)' },
  3: { bg: 'var(--yellow-vlight)', fill: 'var(--olive-green)' },
  4: { bg: 'var(--surface-card)', fill: 'var(--blue)' },
}

/**
 * Abstract head-and-shoulders portrait — deliberately not a photograph of a
 * real person. Lifted from the #p1–#p4 symbols in public/ux/index.html: a
 * flat disc behind a simple figure, four brand-coloured variants picked by
 * `id`. Used wherever this prototype needs to stand in for a person without
 * naming or picturing one — the start screen's owner avatars today, the demo
 * rebuild's personas next.
 */
export function Avatar({ id, size = 32, label }: Props) {
  const { bg, fill } = PALETTE[id]
  return (
    <svg
      viewBox="0 0 40 40"
      width={size}
      height={size}
      role="img"
      aria-label={label}
      style={{ borderRadius: '50%', flexShrink: 0, display: 'block' }}
    >
      <rect width="40" height="40" fill={bg} />
      <circle cx="20" cy="15.5" r="7" fill={fill} />
      <path d="M4 40c1.4-9.4 8-14 16-14s14.6 4.6 16 14z" fill={fill} />
    </svg>
  )
}
