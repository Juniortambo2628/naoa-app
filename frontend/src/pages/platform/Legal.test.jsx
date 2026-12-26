import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import AuthContext from '../../context/AuthContext'
import Privacy from './Privacy'
import Terms from './Terms'
import { LEGAL, contactLine } from '../../config/legal'
import { SiteProvider } from '@okjt/site'
import { site } from '../../site.config'

const renderPage = (page) => render(
  <AuthContext.Provider value={{ isAuthenticated: false }}>
    <SiteProvider site={site}><MemoryRouter>{page}</MemoryRouter></SiteProvider>
  </AuthContext.Provider>,
)

describe('legal pages', () => {
  it('privacy policy explains who decides about guest data and lists the services used', () => {
    renderPage(<Privacy />)
    expect(screen.getAllByText('Privacy policy').length).toBeGreaterThan(0)
    expect(screen.getByText(/data processor/)).toBeInTheDocument()
    expect(screen.getAllByText(/Paystack/).length).toBeGreaterThan(0)
    expect(screen.getByRole('link', { name: 'odpc.go.ke' })).toHaveAttribute('href', 'https://www.odpc.go.ke')
    // The sidebar's contents link to each section.
    expect(screen.getAllByRole('link', { name: /Your rights/ })[0]).toHaveAttribute('href', '#rights')
  })

  it('switches between the two documents from the sidebar', () => {
    renderPage(<Terms />)
    expect(screen.getByRole('navigation', { name: 'Legal' })).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Privacy policy' })[0]).toHaveAttribute('href', '/privacy')
  })

  it('terms cover plans and refunds and link to the privacy policy', () => {
    renderPage(<Terms />)
    expect(screen.getAllByText('Terms of service').length).toBeGreaterThan(0)
    expect(screen.getByText(/One-off plans/)).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: /privacy policy/i })[0]).toHaveAttribute('href', '/privacy')
  })

  it('points to the operator until a contact email is set', () => {
    expect(contactLine()).toBe(LEGAL.contactEmail ? `by email at ${LEGAL.contactEmail}` : 'through the contact details on okjtech.co.ke')
  })
})
