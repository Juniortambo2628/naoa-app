import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { DARK_PAGES, DASHBOARD_PAGES, applyColorModeFor, colorModeFor } from './colorModeScope'

describe('dark mode is kept to the marketing pages and the dashboard', () => {
  it.each(['/', '/features', '/for-couples', '/for-planners', '/traditions', '/traditions/kikuyu', '/vendors', '/vendors/some-studio', '/terms', '/privacy', '/community-guidelines', '/features/'])('%s may be dark', (path) => {
    expect(DARK_PAGES.test(path)).toBe(true)
    expect(colorModeFor(path, { saved: 'dark', prefersDark: false })).toBe('dark')
    expect(colorModeFor(path, { saved: null, prefersDark: true })).toBe('dark')
    expect(colorModeFor(path, { saved: 'light', prefersDark: true })).toBe('light')
    expect(colorModeFor(path, { saved: null, prefersDark: false })).toBe(null)
  })

  it.each(['/sign-in', '/sign-up', '/billing', '/console', '/team', '/weddings', '/new-wedding', '/plan/kikuyu', '/storefront', '/w/amina-and-tom', '/w/amina-and-tom/rsvp', '/admin/dashboard', '/traditions/a/b'])('%s stays light', (path) => {
    expect(colorModeFor(path, { saved: 'dark', prefersDark: true })).toBe(null)
  })

  it.each(['/w/amina-and-tom/admin/dashboard', '/w/amina-and-tom/admin/dashboard/guests'])('%s is light until someone chooses dark', (path) => {
    expect(colorModeFor(path, { saved: 'dark', prefersDark: false })).toBe('dark')
    expect(colorModeFor(path, { saved: null, prefersDark: true })).toBe(null)
    expect(colorModeFor(path, { saved: 'light', prefersDark: true })).toBe(null)
  })

  it('uses the same test before the page draws (index.html)', () => {
    const html = readFileSync(resolve(__dirname, '../index.html'), 'utf8')
    expect(html).toContain(`var p=/${DARK_PAGES.source}/;`)
    expect(html).toContain(`var d=/${DASHBOARD_PAGES.source}/.test(location.pathname);`)
  })

  it('sets and clears data-theme on <html>', () => {
    localStorage.setItem('okjt-color-mode', 'dark')
    applyColorModeFor('/features')
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    applyColorModeFor('/sign-in')
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false)
    expect(localStorage.getItem('okjt-color-mode')).toBe('dark')
    localStorage.clear()
  })
})

describe('mock-ups stay light in dark mode (.stay-light)', () => {
  const read = (file) => readFileSync(resolve(__dirname, file), 'utf8')
  const vars = (block) => Object.fromEntries([...block.matchAll(/(--color-[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]))

  it('has the light value of every colour the dark mode changes', () => {
    const theme = read('okjt-theme.css')
    const light = vars(theme.split(/\n(?:\.okjt-panel|:root) \{/)[0])
    const dark = vars(theme.match(/:root\[data-theme="dark"\] \{([^}]*)\}/)[1])
    const stay = vars(read('index.css').match(/\.stay-light \{([^}]*)\}/)[1])
    expect(Object.keys(stay).sort()).toEqual(Object.keys(dark).sort())
    for (const name of Object.keys(dark)) expect([name, stay[name]]).toEqual([name, light[name]])
  })
})

describe('dialogs are white in both looks (kit 0.56)', () => {
  it('has the light value of every colour the dark dashboard changes', () => {
    const css = readFileSync(resolve(__dirname, 'index.css'), 'utf8')
    const names = (block) => [...block.matchAll(/(--(?:color|okjt)-[\w-]+):/g)].map((m) => m[1])
    const dark = names(css.match(/\n\.admin-theme\[data-theme="dark"\] \{([^}]*)\}/)[1])
    const dialog = names(css.match(/\n\.admin-theme\[data-theme="dark"\] \.okjt-dialog \{([^}]*)\}/)[1])
    expect(dark.filter((name) => !dialog.includes(name) && name !== '--okjt-dialog-backdrop')).toEqual([])
  })
})
