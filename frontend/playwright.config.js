import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/visual',
  // Tests share nothing (the API is mocked in each page), so two run at once.
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 2,
  reporter: [['html', { open: 'never' }], ['list']],

  use: {
    baseURL: 'http://localhost:5180',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    // No video: recording every test in case it fails slows them all.
    animation: 'disabled',
    // Use a browser already on the machine when its Playwright build differs from this one's
    // (e.g. PLAYWRIGHT_CHROMIUM=/opt/pw-browsers/chromium in Claude's cloud sessions).
    ...(process.env.PLAYWRIGHT_CHROMIUM ? { launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM } } : {}),
    // Start every test with the cookie banner answered and the admin tour
    // finished, so screenshots show the page itself rather than pop-ups.
    storageState: {
      cookies: [],
      origins: [{
        origin: 'http://localhost:5180',
        localStorage: [
          { name: 'cookie-consent', value: 'accepted' },
          { name: 'admin-tutorial-complete', value: 'true' },
        ],
      }],
    },
  },

  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'] },
    },
  ],

  webServer: {
    // On GitHub the built app, as visitors get it: it opens far faster than the
    // development server, which hands over each source file separately.
    command: process.env.CI ? 'npm run build && npx vite preview --port 5180 --strictPort' : 'npm run dev',
    url: 'http://localhost:5180',
    reuseExistingServer: true,
    timeout: 120000,
  },

  expect: {
    toHaveScreenshot: {
      maxDiffPixelRatio: 0.05,
      threshold: 0.4,
      animations: 'disabled',
      timeout: 10000,
    },
    toMatchSnapshot: {
      maxDiffPixelRatio: 0.05,
    },
  },

  outputDir: './tests/visual/test-results',
  snapshotPathTemplate: '{testDir}/__screenshots__/{arg}{ext}',
});
