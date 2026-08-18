import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { OwnerView } from './OwnerView'
import { emptySession } from '../session/store'
import { content } from '../content'
import type { InitiativeId } from '../content'

function setup(initiativeId: InitiativeId = 'sourcing') {
  let session = emptySession()
  const onSession = (next: typeof session) => { session = next }
  const utils = render(<OwnerView initiativeId={initiativeId} session={session} onSession={onSession} showFullNames />)
  return { ...utils, get session() { return session }, onSession }
}

test('shows the chain and opens on the first step of this initiative', () => {
  setup()
  expect(screen.getByRole('navigation', { name: /change process/i })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: /how this works today/i })).toBeInTheDocument()
})

test('names the owner', () => {
  setup()
  expect(screen.getByText(/Christel Rademan/)).toBeInTheDocument()
})

test('moving to another step changes the panel', async () => {
  setup('translation')
  const bar = screen.getByRole('navigation', { name: /change process/i })
  await userEvent.click(within(bar).getByRole('button', { name: /step 2/i }))
  const region = screen.getByRole('region', { name: /what could change/i })
  const stepTwo = content.opportunities.find((o) => o.initiativeId === 'translation' && o.stepNumber === 2)!
  expect(within(region).getByText(stepTwo.title)).toBeInTheDocument()
})

test('lets the owner add an opportunity of their own', async () => {
  const s = setup()
  await userEvent.click(screen.getByRole('button', { name: /add your own/i }))
  await userEvent.type(screen.getByLabelText(/what would really help/i), 'Reuse the previous sourcing agreement')
  await userEvent.click(screen.getByRole('button', { name: /save this/i }))
  expect(s.session.additions).toHaveLength(1)
  expect(s.session.additions[0]!.title).toBe('Reuse the previous sourcing agreement')
  expect(s.session.additions[0]!.initiativeId).toBe('sourcing')
})

test('does not save an empty addition', async () => {
  const s = setup()
  await userEvent.click(screen.getByRole('button', { name: /add your own/i }))
  await userEvent.click(screen.getByRole('button', { name: /save this/i }))
  expect(s.session.additions).toHaveLength(0)
})

test('shows the additions the owner has already made', async () => {
  let session = emptySession()
  session.additions.push({ id: 'own-1', initiativeId: 'sourcing', stepNumber: 3, title: 'Reuse the previous agreement', note: '' })
  render(<OwnerView initiativeId="sourcing" session={session} onSession={() => {}} showFullNames />)
  // Scoped to the "own ideas" section — the closing view at the end of the
  // page credits the same addition again, so an unscoped query would match twice.
  const ownSection = screen.getByRole('region', { name: /add an opportunity of your own/i })
  expect(within(ownSection).getByText(/Reuse the previous agreement/)).toBeInTheDocument()
})

test('also credits the addition to the owner in the closing view at the end', async () => {
  let session = emptySession()
  session.additions.push({ id: 'own-1', initiativeId: 'sourcing', stepNumber: 3, title: 'Reuse the previous agreement', note: '' })
  render(<OwnerView initiativeId="sourcing" session={session} onSession={() => {}} showFullNames />)
  const closingSection = screen.getByRole('region', { name: /what you believe in/i })
  expect(within(closingSection).getByText(/Reuse the previous agreement/)).toBeInTheDocument()
  expect(within(closingSection).getByText(/your own idea/i)).toBeInTheDocument()
})
