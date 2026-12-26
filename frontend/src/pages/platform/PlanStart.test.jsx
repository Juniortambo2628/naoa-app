import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import AuthContext from '../../context/AuthContext'
import PlanStart from './PlanStart'
import { pendingPlan, clearPlan } from '../../utils/planning'

const renderAt = (auth) => render(
  <AuthContext.Provider value={{ loading: false, weddings: [], ...auth }}>
    <MemoryRouter initialEntries={['/plan/luo']}>
      <Routes>
        <Route path="/plan/:tradition" element={<PlanStart />} />
        <Route path="/sign-up" element={<p>Sign up page</p>} />
        <Route path="/new-wedding" element={<p>New wedding page</p>} />
        <Route path="/weddings" element={<p>Wedding picker</p>} />
      </Routes>
    </MemoryRouter>
  </AuthContext.Provider>,
)

describe('Start planning from a tradition page', () => {
  afterEach(() => clearPlan())

  it('remembers the community and sends a new visitor to sign up', async () => {
    renderAt({ isAuthenticated: false })
    expect(await screen.findByText('Sign up page')).toBeInTheDocument()
    expect(pendingPlan()).toBe('luo')
  })

  it('sends someone without a wedding to set one up', async () => {
    renderAt({ isAuthenticated: true })
    expect(await screen.findByText('New wedding page')).toBeInTheDocument()
  })

  it('lets a planner with several weddings choose which', async () => {
    renderAt({ isAuthenticated: true, weddings: [{ slug: 'a' }, { slug: 'b' }] })
    expect(await screen.findByText('Wedding picker')).toBeInTheDocument()
  })

  it('takes someone with one wedding straight to its wizard', () => {
    const assign = vi.fn()
    vi.stubGlobal('location', { ...window.location, assign })
    renderAt({ isAuthenticated: true, weddings: [{ slug: 'amina-tom' }] })
    expect(assign).toHaveBeenCalledWith('/w/amina-tom/admin/dashboard/plan?tradition=luo')
    vi.unstubAllGlobals()
  })
})
