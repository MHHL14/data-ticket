import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BlockPlaceholder } from './BlockPlaceholder'
import { DEFAULT_VIEW } from '../routes'

describe('BlockPlaceholder', () => {
  test('carries the block name as its heading, so the nav and the screen agree', () => {
    render(<BlockPlaceholder view={{ ...DEFAULT_VIEW, block: 'sourcing' }} onChange={() => {}} />)
    expect(screen.getByRole('heading', { name: 'Sourcing', level: 1 })).toBeInTheDocument()
  })

  test('states the question the block answers', () => {
    render(<BlockPlaceholder view={{ ...DEFAULT_VIEW, block: 'integration' }} onChange={() => {}} />)
    expect(screen.getByText(/how it gets built and delivered/i)).toBeInTheDocument()
  })

  test('says plainly that it is not built yet', () => {
    render(<BlockPlaceholder view={{ ...DEFAULT_VIEW, block: 'quality' }} onChange={() => {}} />)
    expect(screen.getByText(/not built yet/i)).toBeInTheDocument()
  })

  test('names what the block will hold', () => {
    render(<BlockPlaceholder view={{ ...DEFAULT_VIEW, block: 'sourcing' }} onChange={() => {}} />)
    expect(screen.getByText(/delivery agreements/i)).toBeInTheDocument()
  })

  test('offers a route back to the block that is built', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<BlockPlaceholder view={{ ...DEFAULT_VIEW, block: 'sourcing' }} onChange={onChange} />)

    await user.click(screen.getByRole('button', { name: /Requirements & Definitions/ }))
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ block: 'requirements', selected: null }))
  })

  test('accounts for the number the nav shows beside the block', () => {
    render(<BlockPlaceholder view={{ ...DEFAULT_VIEW, block: 'sourcing' }} onChange={() => {}} />)
    expect(screen.getByTestId('placeholder-count')).toHaveTextContent('6')
  })

  test('says there is nothing to count where the nav shows no number', () => {
    render(<BlockPlaceholder view={{ ...DEFAULT_VIEW, block: 'integration' }} onChange={() => {}} />)
    expect(screen.getByTestId('placeholder-count')).toHaveTextContent(/nothing to count/i)
  })
})
