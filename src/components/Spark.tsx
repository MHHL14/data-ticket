interface Props {
  /** Edge length in pixels. Defaults to 14 — the size it appears at inline, beside a line of text. */
  size?: number
  /** Extra class, so a caller can colour it without this component knowing about any one screen. */
  className?: string
}

/**
 * The mark that means "an agent did this". Lifted verbatim from the #spark
 * symbol in public/ux/v2.html — a four-point star with a smaller one beside
 * it, drawn in currentColor so it takes the colour of whatever it sits in.
 *
 * Deliberately not a robot: a robot promises autonomy, and nothing in this
 * chain is autonomous — every agent output stops at a person. The spark says
 * "prepared", which is the honest claim.
 */
export function Spark({ size = 14, className }: Props) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className={className} focusable="false">
      <path
        d="M12 2.6c.9 5.3 3.5 7.9 8.8 8.8-5.3.9-7.9 3.5-8.8 8.8-.9-5.3-3.5-7.9-8.8-8.8 5.3-.9 7.9-3.5 8.8-8.8z"
        fill="currentColor"
      />
      <path
        d="M19.2 2.4c.36 2.1 1.4 3.14 3.5 3.5-2.1.36-3.14 1.4-3.5 3.5-.36-2.1-1.4-3.14-3.5-3.5 2.1-.36 3.14-1.4 3.5-3.5z"
        fill="currentColor"
        opacity=".55"
      />
    </svg>
  )
}
