import { destinationAfterSignIn, safeNext } from './AdminLogin'

const weddings = [{ slug: 'amina-tom' }, { slug: 'zara-joe' }]

describe('where signing in leads', () => {
  it('opens the wedding whose sign-in page you used, if it is yours', () => {
    expect(destinationAfterSignIn(weddings, 'zara-joe')).toEqual({ to: '/admin/dashboard' })
    expect(destinationAfterSignIn(weddings, 'someone-else').error).toMatch(/doesn’t have access/)
  })

  it('on Naoa’s own sign-in, opens your only wedding or lets you choose', () => {
    expect(destinationAfterSignIn([weddings[0]], null)).toEqual({ href: '/w/amina-tom/admin/dashboard' })
    expect(destinationAfterSignIn(weddings, null)).toEqual({ to: '/weddings' })
    expect(destinationAfterSignIn([], null)).toEqual({ to: '/weddings' })
  })
})

describe('coming back after signing in', () => {
  it('returns to the page that asked, on Naoa’s own sign-in', () => {
    expect(destinationAfterSignIn([], null, '/traditions/luo#community')).toEqual({ to: '/traditions/luo#community' })
    // A wedding's own sign-in still goes to its dashboard.
    expect(destinationAfterSignIn([{ slug: 'amina-tom' }], 'amina-tom', '/traditions/luo')).toEqual({ to: '/admin/dashboard' })
  })

  it('never sends you to another site', () => {
    expect(safeNext('//evil.example/x')).toBe(false)
    expect(safeNext('https://evil.example')).toBe(false)
    expect(safeNext('/\\evil.example')).toBe(false)
    expect(destinationAfterSignIn([], null, '//evil.example')).toEqual({ to: '/weddings' })
  })
})
