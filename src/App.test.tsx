import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from './App'
import { clearUnlock } from './gate/PasswordGate'

async function enter() {
  const user = userEvent.setup()
  render(<App />)
  await user.type(screen.getByLabelText('Password'), 'abn')
  await user.click(screen.getByRole('button', { name: 'Enter' }))
  return user
}

describe('App', () => {
  beforeEach(() => {
    clearUnlock()
    window.location.hash = ''
  })

  test('the gate stands in front of the environment', () => {
    render(<App />)
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Password')).toBeInTheDocument()
  })

  test('the requirements list is the landing view', async () => {
    await enter()
    expect(screen.getByRole('heading', { name: 'Requirements & Definitions', level: 1 })).toBeInTheDocument()
  })

  test('selecting an attribute opens the drawer and writes it to the URL', async () => {
    const user = await enter()
    await user.click(screen.getByRole('button', { name: /Default status of the instrument/ }))

    expect(screen.getByRole('complementary', { name: 'Default status of the instrument' })).toBeInTheDocument()
    expect(window.location.hash).toContain('sel=default-status')
  })

  test('an opened URL restores the same view', async () => {
    window.location.hash = '#/requirements?sel=sme-indicator&period=2024-06'
    const user = userEvent.setup()
    render(<App />)
    await user.type(screen.getByLabelText('Password'), 'abn')
    await user.click(screen.getByRole('button', { name: 'Enter' }))

    expect(screen.getByRole('complementary', { name: 'SME indicator' })).toBeInTheDocument()
    expect(screen.getByLabelText('Reporting period')).toHaveValue('2024-06')
  })

  /**
   * The nav puts a count beside every block, which is an invitation to click.
   * Three of the four have nothing behind them yet, and the failure that
   * costs the most is not an empty screen but a screen that contradicts the
   * nav: Sourcing marked current while the heading says Requirements. Every
   * block must own its heading.
   */
  test.each([
    ['requirements', 'Requirements & Definitions'],
    ['sourcing', 'Sourcing'],
    ['integration', 'Integration & Products'],
    ['quality', 'Quality, Controls & Lineage'],
  ])('the %s block renders a heading matching its nav label', async (block, label) => {
    window.location.hash = `#/${block}`
    const user = userEvent.setup()
    render(<App />)
    await user.type(screen.getByLabelText('Password'), 'abn')
    await user.click(screen.getByRole('button', { name: 'Enter' }))

    expect(screen.getByRole('heading', { name: label, level: 1 })).toBeInTheDocument()
  })

  test('the built block still renders the table; an unbuilt one does not', async () => {
    const user = await enter()
    expect(screen.getByRole('table')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^Sourcing/ }))
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  test('a placeholder block offers a route back to the block that is built', async () => {
    window.location.hash = '#/integration'
    const user = userEvent.setup()
    render(<App />)
    await user.type(screen.getByLabelText('Password'), 'abn')
    await user.click(screen.getByRole('button', { name: 'Enter' }))

    await user.click(screen.getByRole('button', { name: /^Open Requirements & Definitions/ }))
    expect(screen.getByRole('table')).toBeInTheDocument()
    expect(window.location.hash).toContain('requirements')
  })

  test('closing the drawer clears it from the URL', async () => {
    const user = await enter()
    await user.click(screen.getByRole('button', { name: /Default status of the instrument/ }))
    await user.click(screen.getByRole('button', { name: 'Close' }))

    expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
    expect(window.location.hash).not.toContain('sel=')
  })
})
