/**
 * The abstract network behind the dark hero — two stepped paths climbing to
 * the right with nodes where they turn, taken from the `.hero svg.bg` artwork
 * in public/ux/v2.html. It says "a chain with hand-offs" without illustrating
 * anything literal, and it is the only decoration on a screen that is
 * otherwise all type.
 *
 * Purely decorative: aria-hidden, positioned by .abn-hero__art in the
 * stylesheet rather than by any prop, so every hero in the app gets the same
 * crop.
 */
export function HeroArtwork() {
  return (
    <svg className="abn-hero__art" width="520" height="380" viewBox="0 0 520 380" fill="none" aria-hidden="true">
      <path
        d="M40 300 L160 300 L160 200 L280 200 L280 120 L400 120 L400 40 L520 40"
        stroke="var(--fresh-green)"
        strokeWidth="2"
      />
      <path d="M0 340 L120 340 L120 260 L240 260 L240 180 L360 180 L360 100 L480 100" stroke="var(--green)" strokeWidth="2" />
      <circle cx="160" cy="300" r="6" fill="var(--yellow)" />
      <circle cx="280" cy="200" r="6" fill="var(--yellow)" />
      <circle cx="400" cy="120" r="6" fill="var(--yellow)" />
      <circle cx="240" cy="260" r="6" fill="var(--fresh-green)" />
      <circle cx="360" cy="180" r="6" fill="var(--fresh-green)" />
    </svg>
  )
}
