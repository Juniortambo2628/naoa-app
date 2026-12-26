import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import AuthContext from '../../context/AuthContext'
import { SearchProvider } from '@okjt/dashboard'
import AdminTasks from './AdminTasks'

const day = (offset) => {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const tasks = [
  { id: 1, title: 'Pay the tent deposit', category: 'budget', priority: 'high', due_date: day(-2), assigned_to: 7, assignee: { id: 7, name: 'Mama Amina' }, completed_at: null },
  { id: 2, title: 'Book the photographer', category: 'vendors', priority: 'normal', due_date: day(3), assigned_to: 1, assignee: { id: 1, name: 'Amina' }, completed_at: null, remind_at: '2030-01-01T06:00:00Z' },
  { id: 3, title: 'Agree on a total budget', category: 'budget', priority: 'normal', due_date: null, completed_at: '2026-10-01T10:00:00Z' },
]
vi.mock('../../hooks/useApiHooks', () => ({
  useSuggestions: () => ({ data: [] }),
  useTasks: () => ({ data: { tasks, people: [{ id: 1, name: 'Amina' }, { id: 7, name: 'Mama Amina' }], wedding_date: '2026-12-12' }, isLoading: false, refetch: vi.fn() }),
}))

const renderPage = () => render(
  <QueryClientProvider client={new QueryClient()}>
    <AuthContext.Provider value={{ user: { id: 1, role: 'owner' }, isAuthenticated: true }}>
      <MemoryRouter><SearchProvider><AdminTasks /></SearchProvider></MemoryRouter>
    </AuthContext.Provider>
  </QueryClientProvider>,
)

describe('To-do list page', () => {
  it('groups open tasks by when they are due', () => {
    renderPage()
    expect(screen.getByRole('heading', { name: /Overdue/ })).toBeInTheDocument()
    expect(screen.getByText('Pay the tent deposit')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /This Week/ })).toBeInTheDocument()
    expect(screen.queryByText('Agree on a total budget')).not.toBeInTheDocument()
  })

  it('switches to my tasks and to done', () => {
    renderPage()
    const panel = screen.getByRole('complementary', { name: 'Tasks' })
    fireEvent.click(within(panel).getByRole('button', { name: /Mine/ }))
    expect(screen.getByText('Book the photographer')).toBeInTheDocument()
    expect(screen.queryByText('Pay the tent deposit')).not.toBeInTheDocument()

    fireEvent.click(within(panel).getByRole('button', { name: /Done/ }))
    expect(screen.getByText('Agree on a total budget')).toBeInTheDocument()
  })
})
