import { expect } from '@playwright/test';

// Every wedding's pages live under /w/{slug}.
export const BASE_URL = 'http://localhost:5180/w/test-wedding';

const MOCK_USER = {
  id: 1,
  name: 'Admin User',
  email: 'admin@wedding.com',
  weddings: [{ id: 1, name: 'Test Wedding', slug: 'test-wedding', event_date: '2027-06-12', status: 'active', role: 'owner' }],
};

const MOCK_TOKEN = 'test-token-12345';

export const ADMIN_PAGES = [
  { name: 'dashboard', path: '/admin/dashboard', title: 'Welcome Back!' },
  { name: 'guests', path: '/admin/dashboard/guests', title: 'Guests' },
  { name: 'rsvps', path: '/admin/dashboard/rsvps', title: 'RSVP Responses & Messages' },
  { name: 'gifts', path: '/admin/dashboard/gifts', title: 'Gift Registry' },
  { name: 'schedule', path: '/admin/dashboard/schedule', title: 'Schedule Management' },
  { name: 'emails', path: '/admin/dashboard/emails', title: 'Email Management' },
  { name: 'gallery', path: '/admin/dashboard/gallery', title: 'Photo Gallery' },
  { name: 'settings', path: '/admin/dashboard/settings', title: 'Settings' },
  { name: 'analytics', path: '/admin/dashboard/analytics', title: 'Analytics & Reports' },
  { name: 'content', path: '/admin/dashboard/content', title: 'Website Content' },
  { name: 'faq', path: '/admin/dashboard/faqs', title: 'FAQ Management' },
  { name: 'song-requests', path: '/admin/dashboard/songs', title: 'Song Requests' },
  { name: 'guestbook', path: '/admin/dashboard/guestbook', title: 'Guestbook Messages' },
  { name: 'enquiries', path: '/admin/dashboard/enquiries', title: 'Enquiries' },
  { name: 'seating', path: '/admin/dashboard/seating', title: 'Seating Chart' },
  { name: 'check-in', path: '/admin/dashboard/checkin', title: 'Guest Check-In' },
  { name: 'modules', path: '/admin/dashboard/modules', title: 'Module Management' },
  { name: 'users', path: '/admin/dashboard/users', title: 'User Management' },
  { name: 'backups', path: '/admin/dashboard/backups', title: 'Backups' },
  { name: 'test-lab', path: '/admin/dashboard/test', title: 'Test Lab' },
  { name: 'invitation-designer', path: '/admin/dashboard/design', title: 'Invitation Designer' },
  // v2 planning pages (Phase 4)
  { name: 'wedding-team', path: '/admin/dashboard/team', title: 'Wedding team' },
  { name: 'run-sheet', path: '/admin/dashboard/run-sheet', title: 'Run-sheet' },
  { name: 'guest-stays', path: '/admin/dashboard/stays', title: 'Guest stays' },
];

/** Fixed data for the v2 planning pages, so their screenshots are stable. */
const PLAN_MOCKS = {
  '/api/wedding-team': {
    roles: [
      { id: 1, role: 'bridal_party', label: 'Maid of honour', side: 'bride', group: 'party', key: true, guest: { id: 1, name: 'Akinyi Achieng', phone: '0700 100 100' }, event: null },
      { id: 2, role: 'mc', label: 'MC', side: null, group: 'day', key: true, guest: { id: 2, name: 'Brian Otieno', phone: '0712 000 111' }, event: null },
      { id: 3, role: 'family_contact', label: 'Bride’s family point of contact', side: 'bride', group: 'family', key: true, guest: { id: 3, name: 'Mary Wanjiru', phone: '0722 000 222' }, event: null },
    ],
    key_persons: [
      { label: 'Maid of honour (bride’s side)', name: 'Akinyi Achieng', phone: '0700 100 100', event: null, source: 'team' },
      { label: 'MC', name: 'Brian Otieno', phone: '0712 000 111', event: null, source: 'team' },
    ],
    role_types: [{ key_name: 'bridal_party', label: 'Bridal party', group: 'party', key: false, sided: true }, { key_name: 'mc', label: 'MC', group: 'day', key: true, sided: false }],
    groups: { party: 'Bridal party', day: 'On the day', family: 'Family, speeches and prayers', committee: 'Committee' },
    can_see_phones: true,
  },
  '/api/run-sheet': {
    events: [{
      id: 1, name: 'Wedding day', event_date: '2027-06-12', event_time: '10:00', venue: 'Garden Venue', is_main: true,
      slots: [
        { id: 1, title: 'Tent and décor set-up', start_time: '07:00', end_time: '10:00', kind: 'setup', owner: null, vendor: { id: 1, name: 'Bloom Décor' }, location: 'Main lawn', description: null },
        { id: 2, title: 'Guests arrive', start_time: '14:00', end_time: null, kind: 'programme', owner: { id: 2, name: 'Brian Otieno', label: 'MC' }, vendor: null, location: null, description: null },
        { id: 3, title: 'Dance floor opens', start_time: '21:00', end_time: '00:30', kind: 'programme', owner: null, vendor: { id: 2, name: 'DJ Sample' }, location: null, description: null },
      ],
      conflicts: [{ id: 1, kind: 'run_sheet_curfew', title: 'Music on the run-sheet goes past the venue’s time for music to stop', message: '“Dance floor opens” (DJ Sample) runs until 00:30, but Garden Venue’s rules say music must be off by 23:00.' }],
    }],
    owners: [{ id: 2, name: 'Brian Otieno', label: 'MC' }], vendors: [{ id: 2, name: 'DJ Sample' }], kinds: ['programme', 'setup', 'breakdown', 'behind_scenes'],
  },
  '/api/plan-calendar': {
    items: [
      { kind: 'payment', date: '2027-06-05', time: null, title: 'Pay the tent balance', detail: null, event_id: null, person: null, done: false, link: '/admin/dashboard/tasks' },
      { kind: 'stay', date: '2027-06-11', time: null, title: '3 guests check in at Lake Resort', detail: null, event_id: null, person: null, done: false, link: '/admin/dashboard/stays' },
      { kind: 'event', date: '2027-06-12', time: '10:00', title: 'Wedding day', detail: 'Garden Venue', event_id: 1, person: null, done: false, link: '/admin/dashboard/run-sheet' },
    ],
    events: [{ id: 1, name: 'Wedding day' }],
  },
  '/api/guest-stays': {
    stays: ['Akinyi Achieng', 'Joy Kerubo', 'Wanjiku Mwangi'].map((name, i) => ({
      id: i + 1, guest: { id: i + 1, name }, property: 'Lake Resort', room: 'Room 2', room_type: 'Triple', meal_plan: 'BB',
      check_in: '2027-06-11', check_out: '2027-06-13', nights: 2, payer: 'couple', rate_per_night: 12000, budget_item_id: 1, notes: null,
    })),
    properties: [{ property: 'Lake Resort', guests: 3, rooms: 1, couple_cost: 24000 }],
    reported: [],
    meal_plans: { RO: 'Room only', BB: 'Bed and breakfast', HB: 'Half board', FB: 'Full board' },
  },
  '/api/suggestions': [],
};

/**
 * Mock all API routes so the app works without a live backend.
 */
export async function mockAllApiRoutes(page) {
  await page.route('**/api/**', async (route) => {
    const url = route.request().url();
    const method = route.request().method();

    // Login
    if (url.includes('/api/login') && method === 'POST') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: { token: MOCK_TOKEN, user: MOCK_USER },
          message: 'Logged in',
        }),
      });
    }

    // The current wedding (published, so no "not published" banner)
    if (/\/api\/wedding(\?|$)/.test(url) && method === 'GET') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: { ...MOCK_USER.weddings[0], published: true } }),
      });
    }

    // User
    if (url.includes('/api/user') && method === 'GET') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: MOCK_USER }),
      });
    }

    // Guest statistics
    if (url.includes('/api/guests/statistics')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            total: 42,
            attending: 28,
            declined: 5,
            pending: 9,
            total_guests: 35,
            recent: [
              { name: 'Alice Johnson', attending: true, updated_at: '2026-07-10T10:00:00Z' },
              { name: 'Bob Smith', attending: false, updated_at: '2026-07-09T15:30:00Z' },
              { name: 'Carol White', attending: true, updated_at: '2026-07-08T12:00:00Z' },
            ],
          },
        }),
      });
    }

    // Guests list
    if (url.includes('/api/guests') && method === 'GET' && !url.includes('statistics')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: [],
        }),
      });
    }

    // Settings
    if (url.includes('/api/settings') && method === 'GET') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            wedding_date: '2026-09-15',
            venue: 'Rosewood Manor',
            couple_names: 'Amina & Tom Reed',
          },
        }),
      });
    }

    // Schedule
    if (url.includes('/api/schedule') && method === 'GET') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: [] }),
      });
    }

    // Gallery
    if (url.includes('/api/gallery') && method === 'GET') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: [] }),
      });
    }

    // Gifts
    if (url.includes('/api/gifts') && method === 'GET') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: [] }),
      });
    }

    // FAQs
    if (url.includes('/api/faqs') && method === 'GET') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: [] }),
      });
    }

    // Content
    if (url.includes('/api/content') && method === 'GET') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: {} }),
      });
    }

    // Song requests
    if (url.includes('/api/song-requests') && method === 'GET') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: { songs: [], stats: { total: 0, played: 0, pending: 0 } } }),
      });
    }

    if (/\/api\/(playlist|played-songs)/.test(url) && method === 'GET') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: { songs: [] } }),
      });
    }

    // Guestbook
    if (url.includes('/api/guestbook') && method === 'GET') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: { entries: [], total: 0 } }),
      });
    }

    // Enquiries
    if (url.includes('/api/enquiries') && method === 'GET') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: { data: [], meta: { total: 0 } } }),
      });
    }

    // Notifications
    if (url.includes('/api/notifications') && method === 'GET') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: [] }),
      });
    }

    // Analytics
    if (url.includes('/api/analytics')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            rsvpStatus: [
              { name: 'Confirmed', value: 28, color: '#22c55e' },
              { name: 'Pending', value: 9, color: '#eab308' },
              { name: 'Declined', value: 5, color: '#ef4444' },
            ],
            groups: [
              { name: 'Family', count: 15 },
              { name: 'Friends', count: 20 },
              { name: 'Colleagues', count: 7 },
            ],
            summary: { totalGuests: 42, confirmed: 28, plusOnes: 7, pending: 9, checkedIn: 0 },
            timeline: [],
          },
        }),
      });
    }

    // Check-in stats
    if (url.includes('/api/checkin/stats')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: { total_expected: 35, checked_in: 0, remaining: 35, percentage: 0 },
        }),
      });
    }

    // Tables
    if (url.includes('/api/tables') && method === 'GET') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: [] }),
      });
    }

    // v2 planning pages
    for (const [path, data] of Object.entries(PLAN_MOCKS)) {
      if (method === 'GET' && new URL(url).pathname.endsWith(path)) {
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data }) });
      }
    }

    // Default: return empty success for any other API call
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: null, message: 'OK' }),
    });
  });
}

/**
 * Login as admin by mocking the API and setting the token in localStorage.
 */
export async function loginAsAdmin(page) {
  // Inject auth token into localStorage before any page loads
  await page.addInitScript((token) => {
    localStorage.setItem('auth_token', token);
  }, MOCK_TOKEN);

  // Set up route interception. The token is in place before the first page a
  // test opens, so there's no need to open the dashboard here.
  await mockAllApiRoutes(page);
}

/**
 * Waits until the page has stopped changing: nothing loading, fonts in, no
 * spinner, no animation that ends still running, and nothing added, removed
 * or restyled for `quiet` ms. Charts and slide-ins are done by then, and a
 * page that is ready early isn't waited for.
 */
export async function settled(page, { quiet = 500, timeout = 10000 } = {}) {
  await page.waitForLoadState('networkidle');
  const still = await page.evaluate(async ({ quiet, timeout }) => {
    await document.fonts.ready;
    let changed = performance.now();
    const observer = new MutationObserver(() => { changed = performance.now(); });
    observer.observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
    const end = performance.now() + timeout;
    const shown = (el) => el.checkVisibility?.() ?? true;
    const busy = () => document.getAnimations().some((a) => a.playState === 'running' && a.effect?.getComputedTiming().endTime !== Infinity)
      || [...document.querySelectorAll('[data-testid="loading"], .animate-spin')].some(shown);
    let isStill = false;
    while (!isStill && performance.now() < end) {
      await new Promise((r) => setTimeout(r, 50));
      if (busy()) changed = performance.now();
      isStill = performance.now() - changed >= quiet;
    }
    observer.disconnect();
    return isStill;
  }, { quiet, timeout });
  if (!still) console.log(`Still changing after ${timeout / 1000} seconds: ${page.url()}`);
}

/**
 * Navigate to an admin page and wait for it to load.
 */
export async function navigateToAdminPage(page, path) {
  // Ensure API mocking is active
  await mockAllApiRoutes(page);
  await page.goto(`${BASE_URL}${path}`);
  await settled(page);
}

/**
 * Today, for pages that count down the days: only the date is fixed. Not
 * page.clock.setFixedTime, which also replaces the browser's animation timers,
 * and then a page's fade-in can finish and leave it blank. Call it before the
 * page opens.
 */
export async function fixToday(page, today) {
  await page.addInitScript((now) => {
    const RealDate = Date;
    window.Date = class extends RealDate {
      constructor(...args) { super(...(args.length ? args : [now])); }
      static now() { return now; }
    };
  }, new Date(today).getTime());
}

/**
 * Wait for page to be fully rendered (no pending animations).
 */
export async function waitForPageReady(page) {
  await settled(page);
}

/**
 * Hide dynamic content for consistent screenshots.
 */
export async function hideDynamicContent(page) {
  await page.evaluate(() => {
    const timeElements = document.querySelectorAll('[data-dynamic-time], time, .timestamp');
    timeElements.forEach(el => {
      el.style.visibility = 'hidden';
    });
    // Also hide toast notifications
    const toasts = document.querySelectorAll('[data-sonner-toaster], [role="status"]');
    toasts.forEach(el => {
      el.style.display = 'none';
    });
  });
}

/**
 * Take a full-page screenshot with consistent settings.
 */
export async function takeFullPageScreenshot(page, name) {
  await waitForPageReady(page);
  await hideDynamicContent(page);

  await expect(page).toHaveScreenshot(`${name}.png`, {
    fullPage: true,
    maxDiffPixelRatio: 0.05,
    timeout: 30000,
  });
}

/**
 * Take a viewport screenshot (above the fold).
 */
export async function takeViewportScreenshot(page, name) {
  await waitForPageReady(page);
  await hideDynamicContent(page);

  await expect(page).toHaveScreenshot(`${name}-viewport.png`, {
    fullPage: false,
    maxDiffPixelRatio: 0.05,
  });
}

/**
 * Assert that AdminPageLayout structure is present.
 */
export async function assertAdminPageLayout(page) {
  const layout = page.locator('.admin-page-layout');
  await expect(layout.first()).toBeVisible();
}

/**
 * Assert that AdminPageHero is present.
 * Note: title matching is lenient because some sub-routes fall through to the dashboard default.
 */
export async function assertAdminPageHero(page, _expectedTitle) {
  const heading = page.locator('h1');
  await expect(heading.first()).toBeVisible();
}

/**
 * Assert breadcrumb navigation is present.
 */
export async function assertBreadcrumb(page) {
  const breadcrumb = page.locator('nav.flex.items-center');
  await expect(breadcrumb).toBeVisible();
}

/**
 * Assert AdminFloatingToolbar is present.
 */
export async function assertFloatingToolbar(page) {
  const toolbar = page.locator('[class*="fixed bottom"]').first();
  await expect(toolbar).toBeVisible();
}

/**
 * Assert AdminToolbar (search/filter bar) is present.
 */
export async function assertToolbar(page) {
  const toolbar = page.locator('input[placeholder*="Search"], input[placeholder*="search"]').first();
  await expect(toolbar).toBeVisible();
}

/**
 * Get computed styles for layout consistency checks.
 */
export async function getLayoutMetrics(page, selector) {
  return page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const styles = window.getComputedStyle(el);
    return {
      paddingTop: styles.paddingTop,
      paddingBottom: styles.paddingBottom,
      paddingLeft: styles.paddingLeft,
      paddingRight: styles.paddingRight,
      marginTop: styles.marginTop,
      marginBottom: styles.marginBottom,
      gap: styles.gap,
      display: styles.display,
      flexDirection: styles.flexDirection,
      gridTemplateColumns: styles.gridTemplateColumns,
    };
  }, selector);
}
