import { render } from '@testing-library/react'
import { Spark } from './Spark'

test('is decorative — hidden from assistive technology and not focusable', () => {
  const { container } = render(<Spark />)
  const svg = container.querySelector('svg')!
  expect(svg.getAttribute('aria-hidden')).toBe('true')
  expect(svg.getAttribute('focusable')).toBe('false')
})

test('takes the colour of whatever it sits in, so a caller never has to pass one', () => {
  const { container } = render(<Spark />)
  for (const path of container.querySelectorAll('path')) {
    expect(path.getAttribute('fill')).toBe('currentColor')
  }
})

test('renders at the requested size', () => {
  const { container } = render(<Spark size={22} />)
  const svg = container.querySelector('svg')!
  expect(svg.getAttribute('width')).toBe('22')
  expect(svg.getAttribute('height')).toBe('22')
})
