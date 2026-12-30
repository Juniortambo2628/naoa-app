/**
 * Naoa's settings for the OKJT kit (@okjt/ui). The theme here is the source of
 * the colours and fonts the public pages and dashboard use (`text-ink`,
 * `bg-accent`, `border-tone-200`); src/okjt-theme.css is generated from it.
 *
 * After changing it, regenerate that file from frontend/:
 *
 *   npx -p @okjt/ui okjt-theme
 *
 * The guest wedding sites keep their own theme in src/index.css.
 *
 * The dashboard's primary colour is ink (decided 10 Nov 2026, plan §5.2):
 * `dashboard.colors` re-points the kit's primary (`accent`, which buttons,
 * active states and focus rings use) at ink, with inkDeep as its pressed
 * shade; the brown stays as the secondary highlight (`accentStrong`,
 * `accentSoft`). Contrast is checked by
 * src/config/contrast.test.js.
 */
export default {
  theme: {
    // Naoa is light by design. The marketing pages (the ones with the kit's
    // top bar) also have a dark mode (theme.dark, below): visitors switch
    // with the toggle in the top bar, and on those pages a device set to dark
    // gets it too. src/colorModeScope.js and the head script in index.html
    // decide which pages those are; the dashboard can be dark too, but only
    // if you choose it (theme.dashboard.dark); sign-in, billing and the
    // wedding sites stay light. followSystem is off so the CSS itself never
    // turns a page dark: only data-theme="dark" on <html> does.
    // Either way each mode declares `only`, so browsers that darken pages on
    // their own (Safari's Adaptive Dark Mode, Chrome's Auto Dark Mode) show
    // these colours as they are.
    colorScheme: 'light',
    // Cards lifted off the page: a soft shadow in Naoa's own brown, or in the
    // dark a card a little lighter with a thin edge.
    cards: 'soft',
    followSystem: false,
    colors: {
      ink: '#2B221C',
      inkDeep: '#1F1813',
      body: '#4A3F35',
      soft: '#6B5D52',
      muted: '#756759',
      faint: '#7B6857',
      accent: '#8C6142',
      accentStrong: '#875736',
      accentDark: '#744A2C',
      accentSoft: '#C8A68E',
      line: '#E8DDD3',
      lineStrong: '#D9CBBE',
      tint: '#F3EDE7',
      paper: '#FBF8F5',
      paperWarm: '#FAF7F2',
      positive: '#7C8B6A',
      positiveDark: '#56634A',
      tone: 'stone',
    },
    // The marketing pages in dark mode: a warm espresso page with cream
    // words, and Naoa's copper lightened so it reads as text on it. Buttons
    // turn cream with dark words.
    dark: {
      colors: {
        ink: '#F6EEE6',
        inkDeep: '#0E0A08',
        body: '#E2D4C6',
        soft: '#C9B8A8',
        muted: '#AE9C8D',
        faint: '#96847A',
        accent: '#D6A684',
        accentStrong: '#E0B593',
        accentDark: '#EAC6A8',
        accentSoft: '#C8A68E',
        accentOnFill: '#744A2C',
        line: '#3A2F27',
        lineStrong: '#4A3D33',
        tint: '#1E1813',
        paper: '#16110D',
        paperWarm: '#1A140F',
        surface: '#241C16',
        contrast: '#ffffff',
        positive: '#A9BB93',
        positiveDark: '#C3D1AE',
        fill: '#F6EEE6',
        fillHover: '#ffffff',
        onInk: '#2B221C',
        panel: '#0E0A08',
        // Tailwind's stone, dark to light.
        tone: {
          50: 'oklch(14.7% 0.004 49.25)',
          100: 'oklch(21.6% 0.006 56.043)',
          200: 'oklch(26.8% 0.007 34.298)',
          300: 'oklch(37.4% 0.01 67.558)',
          400: 'oklch(44.4% 0.011 73.639)',
          500: 'oklch(55.3% 0.013 58.071)',
          600: 'oklch(70.9% 0.01 56.259)',
          700: 'oklch(86.9% 0.005 56.366)',
          800: 'oklch(92.3% 0.003 48.717)',
          900: 'oklch(97% 0.001 106.424)',
          950: 'oklch(98.5% 0.001 106.423)',
        },
      },
    },
    dashboard: {
      colors: {
        accent: '#2B221C',
        accentDark: '#1F1813',
        action: '#2B221C',
      },
      // Buttons, badges and the floating bar in Mkreativity's two designs,
      // filled and outlined (Kevin, 23 December 2026). The dashboard only:
      // the wedding sites keep their own buttons.
      controls: 'pill',
      // The dashboard's dark look (Kevin, 23 December 2026: "options for
      // both"): the marketing pages' espresso, with copper as the highlight.
      // It shows only when someone picks it (src/colorModeScope.js).
      dark: {
        colors: {
          accent: '#D6A684',
          accentDark: '#EAC6A8',
          action: '#8B5E3C',
          onAccent: '#1F1813',
        },
      },
    },
    fonts: {
      sans: "'Lato', sans-serif",
      display: "'Manrope Variable', 'Lato', sans-serif",
    },
  },
};
