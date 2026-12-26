import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import BrandFavicon from './BrandFavicon'

const iconFor = (path) => {
  document.head.innerHTML = '<link rel="icon" href="/x.png"><link rel="apple-touch-icon" href="/y.png">'
  render(<MemoryRouter initialEntries={[path]}><BrandFavicon /></MemoryRouter>)
  return document.querySelector('link[rel="icon"]').getAttribute('href')
}

describe('favicon', () => {
  it('is dark on public pages and light on the wedding dashboard', () => {
    expect(iconFor('/')).toBe('/brand/favicon-dark-32.png')
    expect(iconFor('/traditions/luo')).toBe('/brand/favicon-dark-32.png')
    expect(iconFor('/rsvp')).toBe('/brand/favicon-dark-32.png')
    expect(iconFor('/admin/dashboard/guests')).toBe('/brand/favicon-light-32.png')
    expect(iconFor('/admin')).toBe('/brand/favicon-light-32.png')
    expect(document.querySelector('link[rel="apple-touch-icon"]').getAttribute('href')).toBe('/brand/favicon-light-180.png')
  })
})
