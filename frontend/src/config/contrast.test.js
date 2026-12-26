// WCAG AA contrast for the dashboard's colours (plan §5.2, Phase 5 "done
// when"): read straight from okjt.config.js and the admin overrides in
// index.css, so a colour change that makes text unreadable fails the build.
import config from '../../okjt.config.js'

const hex = (h) => {
  const v = h.replace('#', '')
  return [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16) / 255)
}
const luminance = (h) => {
  const [r, g, b] = hex(h).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export const contrast = (a, b) => {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (l1 + 0.05) / (l2 + 0.05)
}

const base = config.theme.colors
const dash = { ...base, ...config.theme.dashboard.colors }
const WHITE = '#FFFFFF'
// Admin-only greys (src/index.css, .admin-theme) and the sidebar.
const TONE_400 = '#6e6660'
const TONE_500 = '#615a54'
const SIDEBAR = ['#2B221C', '#1F1813']
const BADGE = '#E8C9A8'

// [what, text, background, minimum] — 4.5 for text, 3 for large text and non-text (focus rings, icons).
const PAIRS = [
  ['Primary button text', WHITE, dash.accent, 4.5],
  ['Primary button text (gradient end)', WHITE, dash.inkDeep, 4.5],
  ['Primary button text (pressed)', WHITE, dash.accentDark, 4.5],
  ['Primary as text/links on white', dash.accent, WHITE, 4.5],
  ['Primary as text on the page', dash.accent, dash.paper, 4.5],
  ['Primary as text on a tint', dash.accent, dash.tint, 4.5],
  ['Body text on the page', dash.body, dash.paper, 4.5],
  ['Secondary text on white', dash.soft, WHITE, 4.5],
  ['Hints (tone-500) on white', TONE_500, WHITE, 4.5],
  ['Captions (tone-400) on white', TONE_400, WHITE, 4.5],
  ['Captions (tone-400) on the page', TONE_400, dash.paper, 4.5],
  ['Brown highlight headings (large)', dash.accentStrong, WHITE, 3],
  ['Focus ring on white', dash.accent, WHITE, 3],
  ['Sidebar text', WHITE, SIDEBAR[0], 4.5],
  ['Sidebar text (bottom)', WHITE, SIDEBAR[1], 4.5],
  ['Sidebar section titles (white at 50% ≈ #958F8B)', '#958F8B', SIDEBAR[0], 4.5],
  ['Sidebar badge', dash.body, BADGE, 4.5],
  ['Active sidebar item (ink on white pill)', dash.accent, WHITE, 4.5],
]

/** A translucent colour over a background, as the eye sees it (blur only averages what's behind). */
const over = (rgb, alpha, bg) => '#' + hex(bg).map((c, i) => Math.round((rgb[i] / 255) * alpha * 255 + c * (1 - alpha) * 255)).map((v) => v.toString(16).padStart(2, '0')).join('')

// The phone toolbar's glass (src/index.css): rgba(255, 249, 245, 0.88), checked over the
// darkest content that can sit behind it (inkDeep) and over the page.
const GLASS = [255, 249, 245]
const GLASS_ALPHA = 0.88
const TONE_700 = '#44403c'
const TOOLBAR = [
  ['Toolbar text over the darkest content', TONE_700, over(GLASS, GLASS_ALPHA, dash.inkDeep), 4.5],
  ['Toolbar body text over the darkest content', dash.body, over(GLASS, GLASS_ALPHA, dash.inkDeep), 4.5],
  ['Toolbar icons and hints over the darkest content', TONE_400, over(GLASS, GLASS_ALPHA, dash.inkDeep), 3],
  ['Toolbar text over the page', TONE_700, over(GLASS, GLASS_ALPHA, dash.paper), 4.5],
  ['Toolbar primary button', WHITE, dash.accent, 4.5],
]

// The dashboard's dark look (theme.dashboard.dark and .admin-theme[data-theme="dark"]).
const night = { ...dash, ...config.theme.dark.colors, ...config.theme.dashboard.dark.colors }
const NIGHT_CARD = '#211912' // --okjt-glass-solid
const DARK_GLASS = [26, 20, 15]
const DARK_GLASS_ALPHA = 0.9
const NIGHT = [
  ['Headings on a card', night.ink, NIGHT_CARD, 4.5],
  ['Body text on a card', night.body, NIGHT_CARD, 4.5],
  ['Hints (tone-500) on a card', '#b3a89e', NIGHT_CARD, 4.5],
  ['Captions (tone-400) on a card', '#a3978d', NIGHT_CARD, 4.5],
  ['Links on a card', night.accent, NIGHT_CARD, 4.5],
  ['Filled button text', '#2B221C', '#F6EEE6', 4.5],
  ['Warnings on a card', '#e9b765', NIGHT_CARD, 4.5],
  ['Errors on a card', '#f3907f', NIGHT_CARD, 4.5],
  ['Toolbar text over the lightest content', night.body, over(DARK_GLASS, DARK_GLASS_ALPHA, WHITE), 4.5],
]

describe('dashboard colour contrast (WCAG AA)', () => {
  it.each(NIGHT)('dark: %s', (_, text, bg, min) => {
    expect(contrast(text, bg)).toBeGreaterThanOrEqual(min)
  })

  it.each(TOOLBAR)('%s', (_, text, bg, min) => {
    expect(contrast(text, bg)).toBeGreaterThanOrEqual(min)
  })

  it('uses the glass opacity the stylesheet uses', async () => {
    // The phone toolbar's glass is the OKJT kit's stylesheet, at its default
    // colour; Naoa doesn't override it.
    const kit = (await import('@okjt/dashboard/toolbar-glass.css?raw')).default
    expect(kit).toContain(`background: var(--okjt-toolbar-glass-bg, rgba(255, 249, 245, ${GLASS_ALPHA})) !important;`)
    const own = (await import('../index.css?raw')).default
    const [light, dark] = own.split('.admin-theme[data-theme="dark"] {')
    expect(light).not.toContain('--okjt-toolbar-glass-bg:')
    expect(dark).toContain(`--okjt-toolbar-glass-bg: rgb(${DARK_GLASS.join(' ')} / ${DARK_GLASS_ALPHA})`)
  })

  it.each(PAIRS)('%s', (_, text, bg, min) => {
    expect(contrast(text, bg)).toBeGreaterThanOrEqual(min)
  })

  it('makes ink the dashboard primary and keeps the brown for highlights', () => {
    expect(dash.accent).toBe(base.ink)
    expect(dash.accentDark).toBe(base.inkDeep)
    expect(dash.accentStrong).toBe(base.accentStrong)
    expect(dash.accentSoft).toBe(base.accentSoft)
  })
})

// The website's own text, on each of its light backgrounds.
describe('website text is readable', () => {
  it.each(['muted', 'faint', 'accent', 'accentStrong'].flatMap((text) => [['white', WHITE], ['paper', base.paper], ['tint', base.tint]].map(([name, bg]) => [text, name, bg])))('%s on %s', (text, name, bg) => {
    expect(contrast(base[text], bg)).toBeGreaterThanOrEqual(4.5)
  })
})
