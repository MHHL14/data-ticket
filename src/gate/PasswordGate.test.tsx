import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PasswordGate, isUnlocked, clearUnlock } from './PasswordGate'

describe('PasswordGate', () => {
  beforeEach(() => {
    clearUnlock()
  })

  test('shows the children once the right password is entered', async () => {
    const user = userEvent.setup()
    render(
      <PasswordGate>
        <p>the estate</p>
      </PasswordGate>,
    )

    expect(screen.queryByText('the estate')).not.toBeInTheDocument()

    await user.type(screen.getByLabelText('Password'), 'abn')
    await user.click(screen.getByRole('button', { name: 'Enter' }))

    expect(screen.getByText('the estate')).toBeInTheDocument()
  })

  test('reports a wrong password without revealing anything', async () => {
    const user = userEvent.setup()
    render(
      <PasswordGate>
        <p>the estate</p>
      </PasswordGate>,
    )

    await user.type(screen.getByLabelText('Password'), 'wrong')
    await user.click(screen.getByRole('button', { name: 'Enter' }))

    expect(screen.getByRole('alert')).toHaveTextContent('That password is not correct.')
    expect(screen.queryByText('the estate')).not.toBeInTheDocument()
  })

  test('says plainly that the data is synthetic', () => {
    render(
      <PasswordGate>
        <p>the estate</p>
      </PasswordGate>,
    )
    expect(screen.getByText(/synthetic/i)).toBeInTheDocument()
  })

  test('remembers the unlock for the session', async () => {
    const user = userEvent.setup()
    const { unmount } = render(
      <PasswordGate>
        <p>the estate</p>
      </PasswordGate>,
    )
    await user.type(screen.getByLabelText('Password'), 'abn')
    await user.click(screen.getByRole('button', { name: 'Enter' }))
    expect(isUnlocked()).toBe(true)
    unmount()

    render(
      <PasswordGate>
        <p>the estate</p>
      </PasswordGate>,
    )
    expect(screen.getByText('the estate')).toBeInTheDocument()
  })
})
