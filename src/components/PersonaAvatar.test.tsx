import { render, screen } from '@testing-library/react'
import { PersonaAvatar } from './PersonaAvatar'
import { roleById, roles } from '../content'

const persona = roleById('lexicon-expert').persona

test('names who it stands for, so it is not a decorative blob in a list of people', () => {
  render(<PersonaAvatar persona={persona} />)
  expect(screen.getByRole('img', { name: `${persona.name}, ${persona.jobTitle}` })).toBeInTheDocument()
})

test('shows the initials rather than a portrait — this prototype pictures no one', () => {
  const { container } = render(<PersonaAvatar persona={persona} />)
  expect(container.querySelector('text')!.textContent).toBe(persona.initials)
  expect(container.querySelector('image')).toBeNull()
})

test("takes its ring from the persona's own accent colour", () => {
  const { container } = render(<PersonaAvatar persona={persona} />)
  const ring = container.querySelectorAll('circle')[1]!
  expect(ring.getAttribute('stroke')).toBe(persona.accentColor)
})

test('the initials never take the accent colour, so a light accent stays readable', () => {
  for (const role of roles) {
    const { container, unmount } = render(<PersonaAvatar persona={role.persona} />)
    expect(container.querySelector('text')!.getAttribute('fill')).toBe('var(--green-dark)')
    unmount()
  }
})

test('renders at the requested size', () => {
  const { container } = render(<PersonaAvatar persona={persona} size={64} />)
  expect(container.querySelector('svg')!.getAttribute('width')).toBe('64')
})

/* The chip sits on the petrol header, where the default dark ink is invisible. */
test('sets the initials in white on a dark surface, and in dark ink otherwise', () => {
  const gridUser = roleById('grid-user').persona

  const { unmount } = render(<PersonaAvatar persona={gridUser} onDark />)
  expect(screen.getByText(gridUser.initials)).toHaveAttribute('fill', '#fff')
  unmount()

  render(<PersonaAvatar persona={gridUser} />)
  expect(screen.getByText(gridUser.initials)).toHaveAttribute('fill', 'var(--green-dark)')
})
