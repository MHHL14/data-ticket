import { render, screen } from '@testing-library/react'
import { App } from './App'

describe('App', () => {
  test('renders the product name', () => {
    render(<App />)
    expect(screen.getByText('Finance & Risk Data Ecosystem')).toBeInTheDocument()
  })
})
