import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import AuthContext from '../../context/AuthContext'
import { SearchProvider } from '@okjt/dashboard'
import AdminCalendar from './AdminCalendar'
import { monthGrid, toKey } from '../../config/calendar'

const day = (offset) => { const d = new Date(); d.setDate(d.getDate() + offset); return toKey(d) }
vi.mock('../../hooks/useApiHooks', () => ({
  usePlanCalendar: () => ({ data: {
    items: [
      { kind: 'payment', date: day(0), time: null, title: 'Pay the tent balance', detail: null, person: null, done: false, link: '/admin/dashboard/tasks' },
      { kind: 'task', date: day(0), time: null, title: 'Call the caterer', detail: null, person: { id: 7, name: 'Mama Amina' }, done: false, link: '/admin/dashboard/tasks' },
      { kind: 'event', date: day(3), time: '10:00', title: 'Ruracio', detail: 'Bride’s home', event_id: 2, person: null, done: false, link: '/admin/dashboard/run-sheet' },
    ],
    events: [{ id: 2, name: 'Ruracio' }],
  }, isLoading: false, refetch: vi.fn() }),
}))

const renderPage = () => render(
  <QueryClientProvider client={new QueryClient()}>
    <AuthContext.Provider value={{ user: { id: 1, role: 'owner' }, isAuthenticated: true }}>
      <MemoryRouter><SearchProvider><AdminCalendar /></SearchProvider></MemoryRouter>
    </AuthContext.Provider>
  </QueryClientProvider>,
)

describe('Calendar page', () => {
  it('lists today’s items and what’s coming, and filters by kind and person', () => {
    renderPage()
    expect(screen.getAllByText('Pay the tent balance').length).toBeGreaterThan(0)
    fireEvent.click(within(screen.getByRole('complementary')).getByRole('button', { name: /Coming up/ }))
    expect(screen.getAllByRole('link', { name: 'Ruracio' })).toHaveLength(1)

    fireEvent.click(screen.getByRole('button', { name: /Payments/ }))
    expect(screen.queryByRole('link', { name: 'Pay the tent balance' })).not.toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('For'), { target: { value: '7' } })
    expect(screen.getAllByRole('link', { name: 'Call the caterer' }).length).toBeGreaterThan(0)
    expect(screen.queryByRole('link', { name: 'Ruracio' })).not.toBeInTheDocument()
  })
})

describe('monthGrid', () => {
  it('fills whole weeks starting on Monday', () => {
    const days = monthGrid(2026, 12)
    expect(days[0]).toBe('2026-11-30')
    expect(days).toHaveLength(35)
    expect(days.at(-1)).toBe('2027-01-03')
  })
})
