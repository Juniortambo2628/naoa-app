import { render, screen, waitFor } from '@testing-library/react'
import App from './App'

vi.mock('./services/api', async (original) => ({ ...(await original()), default: { get: vi.fn(() => Promise.reject(new Error('offline'))), post: vi.fn(), defaults: { headers: { common: {} } }, interceptors: { request: { use: vi.fn() }, response: { use: vi.fn() } } } }))

describe('an address that doesn’t exist', () => {
  it('says so on Naoa’s own pages, with a way home', async () => {
    window.history.pushState({}, '', '/no-such-page')
    render(<App />)
    expect(await screen.findByRole('heading', { name: /can’t find that page/ }, { timeout: 8000 })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /go to the home page/i })).toHaveAttribute('href', '/')
    // The page sets its title in an effect, which can run just after the heading is on screen.
    await waitFor(() => expect(document.title).toBe('Page not found | Naoa'))
  }, 10000)
})
