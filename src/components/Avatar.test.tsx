import { render, screen } from '@testing-library/react'
import { Avatar } from './Avatar'

test('renders with the given accessible label', () => {
  render(<Avatar id={1} label="Willem Klomp" />)
  expect(screen.getByRole('img', { name: 'Willem Klomp' })).toBeInTheDocument()
})

test('defaults to a 32px square', () => {
  render(<Avatar id={2} label="Owner two" />)
  const svg = screen.getByRole('img', { name: 'Owner two' })
  expect(svg).toHaveAttribute('width', '32')
  expect(svg).toHaveAttribute('height', '32')
})

test('respects a custom size', () => {
  render(<Avatar id={3} label="Owner three" size={48} />)
  const svg = screen.getByRole('img', { name: 'Owner three' })
  expect(svg).toHaveAttribute('width', '48')
  expect(svg).toHaveAttribute('height', '48')
})

test('each id renders a visually distinct portrait', () => {
  render(
    <>
      <Avatar id={1} label="One" />
      <Avatar id={2} label="Two" />
      <Avatar id={3} label="Three" />
      <Avatar id={4} label="Four" />
    </>,
  )
  const svgs = ['One', 'Two', 'Three', 'Four'].map((name) => screen.getByRole('img', { name }))
  const circleFills = svgs.map((svg) => svg.querySelector('circle')?.getAttribute('fill'))
  expect(new Set(circleFills).size).toBe(4)
})
