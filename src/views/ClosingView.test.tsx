import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { ClosingView } from './ClosingView'
import { emptySession, parseSession, serialiseSession } from '../session/store'
import { content } from '../content'
import type { SessionState } from '../session/types'

const sourcingOpportunity = content.opportunities.find((o) => o.initiativeId === 'sourcing')!
const otherSourcingOpportunity = content.opportunities.find(
  (o) => o.initiativeId === 'sourcing' && o.id !== sourcingOpportunity.id,
)!

function setup(session: SessionState = emptySession()) {
  let current = session
  const onSession = (next: SessionState) => {
    current = next
  }
  const utils = render(<ClosingView initiativeId="sourcing" session={current} onSession={onSession} />)
  return {
    ...utils,
    get session() {
      return current
    },
    onSession,
  }
}

beforeEach(() => {
  // jsdom does not implement blob URLs or anchor navigation - stub both so the
  // export path can run without a real download, and capture what would have
  // been downloaded so the test can inspect it.
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => 'blob:mock')
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
})

afterEach(() => {
  vi.restoreAllMocks()
})

test('shows the four headings, even with nothing recorded yet', () => {
  setup()
  expect(screen.getByRole('heading', { name: /what you believe in/i })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: /what you ruled out/i })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: /what could work if/i })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: /what you take on/i })).toBeInTheDocument()
})

test('an empty session says so plainly rather than rendering empty sections', () => {
  setup()
  const believeRegion = screen.getByRole('region', { name: /what you believe in/i })
  const ruledOutRegion = screen.getByRole('region', { name: /what you ruled out/i })
  const conditionalRegion = screen.getByRole('region', { name: /what could work if/i })
  expect(within(believeRegion).getByText(/nothing recorded/i)).toBeInTheDocument()
  expect(within(ruledOutRegion).getByText(/nothing recorded/i)).toBeInTheDocument()
  expect(within(conditionalRegion).getByText(/nothing recorded/i)).toBeInTheDocument()
})

test('a believed opportunity appears under "what you believe in"', () => {
  const session = emptySession()
  session.responses.push({
    opportunityId: sourcingOpportunity.id,
    verdict: 'believe',
    note: '',
    buildSize: null,
    materialitySize: null,
  })
  setup(session)
  const region = screen.getByRole('region', { name: /what you believe in/i })
  expect(within(region).getByText(sourcingOpportunity.title)).toBeInTheDocument()
})

test('a ruled-out opportunity shows the reason the owner gave', () => {
  const session = emptySession()
  session.responses.push({
    opportunityId: sourcingOpportunity.id,
    verdict: 'blocked',
    note: 'The provider will never agree to this.',
    buildSize: null,
    materialitySize: null,
  })
  setup(session)
  const region = screen.getByRole('region', { name: /what you ruled out/i })
  expect(within(region).getByText(sourcingOpportunity.title)).toBeInTheDocument()
  expect(within(region).getByText('The provider will never agree to this.')).toBeInTheDocument()
})

test('a conditional opportunity shows the condition the owner gave', () => {
  const session = emptySession()
  session.responses.push({
    opportunityId: otherSourcingOpportunity.id,
    verdict: 'conditional',
    note: 'Only if the catalogue is reliable first.',
    buildSize: null,
    materialitySize: null,
  })
  setup(session)
  const region = screen.getByRole('region', { name: /what could work if/i })
  expect(within(region).getByText(otherSourcingOpportunity.title)).toBeInTheDocument()
  expect(within(region).getByText('Only if the catalogue is reliable first.')).toBeInTheDocument()
})

test('an own addition appears under "what you believe in", credited as the owner\'s', () => {
  const session = emptySession()
  session.additions.push({
    id: 'own-1',
    initiativeId: 'sourcing',
    stepNumber: 3,
    title: 'Reuse the previous sourcing agreement',
    note: '',
  })
  setup(session)
  const region = screen.getByRole('region', { name: /what you believe in/i })
  expect(within(region).getByText('Reuse the previous sourcing agreement')).toBeInTheDocument()
  expect(within(region).getByText(/your own idea/i)).toBeInTheDocument()
})

test('an own addition for a different initiative is not shown', () => {
  const session = emptySession()
  session.additions.push({
    id: 'own-1',
    initiativeId: 'translation',
    stepNumber: 1,
    title: 'Something from a different owner',
    note: '',
  })
  setup(session)
  expect(screen.queryByText('Something from a different owner')).not.toBeInTheDocument()
})

test('typing a commitment records it against this initiative', async () => {
  const s = setup()
  await userEvent.type(screen.getByLabelText(/what you take on/i), 'Make the sourcing agreements machine-readable')
  expect(s.session.commitments['sourcing']).toContain('machine-readable')
})

test('offers export and import controls, and warns that import replaces the whole session', () => {
  setup()
  expect(screen.getByRole('button', { name: /export this session/i })).toBeInTheDocument()
  expect(screen.getByLabelText(/load a session file/i)).toBeInTheDocument()
  expect(screen.getByText(/replaces the whole session/i)).toBeInTheDocument()
})

test('export produces JSON that parseSession can read back as this session', async () => {
  const session = emptySession()
  session.commitments['sourcing'] = 'Free up two SMEs.'
  let capturedBlob: Blob | null = null
  vi.spyOn(URL, 'createObjectURL').mockImplementation((obj: Blob | MediaSource) => {
    capturedBlob = obj as Blob
    return 'blob:mock'
  })
  setup(session)
  await userEvent.click(screen.getByRole('button', { name: /export this session/i }))
  expect(capturedBlob).not.toBeNull()
  const text = await capturedBlob!.text()
  expect(parseSession(text)).toEqual(session)
})

test('the exported file is named after the initiative', async () => {
  let capturedName = ''
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    capturedName = this.download
  })
  setup()
  await userEvent.click(screen.getByRole('button', { name: /export this session/i }))
  expect(capturedName).toContain('sourcing')
  expect(capturedName.endsWith('.json')).toBe(true)
})

test('importing a valid session file replaces the whole session', async () => {
  const incoming = emptySession()
  incoming.commitments['translation'] = 'Imported commitment'
  const file = new File([serialiseSession(incoming)], 'session.json', { type: 'application/json' })
  const s = setup()
  await userEvent.upload(screen.getByLabelText(/load a session file/i), file)
  await waitFor(() => expect(s.session).toEqual(incoming))
})

test('a failed import surfaces a message rather than failing silently', async () => {
  const file = new File(['not valid json'], 'session.json', { type: 'application/json' })
  const s = setup()
  await userEvent.upload(screen.getByLabelText(/load a session file/i), file)
  expect(await screen.findByRole('alert')).toHaveTextContent(/could not/i)
  // The session must not have been silently replaced or cleared.
  expect(s.session).toEqual(emptySession())
})
