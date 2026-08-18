import { render } from '@testing-library/react'
import { HeroArtwork } from './HeroArtwork'

test('is decorative — it carries no meaning an assistive reader would miss', () => {
  const { container } = render(<HeroArtwork />)
  expect(container.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
})

test('draws in brand tokens rather than hard-coded hex, so a palette change reaches it', () => {
  const { container } = render(<HeroArtwork />)
  const colours = [...container.querySelectorAll('path, circle')].map(
    (node) => node.getAttribute('stroke') ?? node.getAttribute('fill'),
  )
  expect(colours.length).toBeGreaterThan(0)
  for (const colour of colours) {
    expect(colour).toMatch(/^var\(--[a-z-]+\)$/)
  }
})
