import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import AuthContext from '../../context/AuthContext'
import { SearchProvider } from '@okjt/dashboard'
import AdminFAQ from './AdminFAQ'

// Drawn over and over, the page would never stop: this stops it, and fails.
let draws = 0
vi.mock('../../hooks/useApiHooks', () => ({
  useFAQs: () => {
    draws += 1
    if (draws > 30) throw new Error('The page keeps redrawing itself')
    return { data: undefined, isLoading: true, refetch: () => {} }
  },
}))

it('waits for the questions without redrawing itself over and over', () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AuthContext.Provider value={{ user: { id: 1, role: 'owner' }, isAuthenticated: true }}>
        <MemoryRouter><SearchProvider><AdminFAQ /></SearchProvider></MemoryRouter>
      </AuthContext.Provider>
    </QueryClientProvider>,
  )
  expect(screen.getAllByText(/FAQ/).length).toBeGreaterThan(0)
  expect(draws).toBeLessThan(10)
})
