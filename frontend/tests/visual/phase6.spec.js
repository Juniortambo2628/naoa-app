import { test, expect } from '@playwright/test';
import { BASE_URL, loginAsAdmin, mockAllApiRoutes, waitForPageReady, hideDynamicContent } from './helpers/admin-pages';

/**
 * Phase 6 of the v2 plan (docs/naoa-v2-plan.md §4.6, §4.7): the public
 * directory and storefront page, the vendor's storefront and onboarding
 * stepper (desktop and phone), and booking from the wedding dashboard with
 * the terms to accept. The API is mocked; no photos, so nothing loads from
 * outside.
 */
const PHONE = { width: 390, height: 844 };
const ROOT = 'http://localhost:5180';

const terms = {
  id: 3, version: 1, refundable_deposit: 20000,
  payment_stages: [
    { label: 'Booking deposit', percent: 30, due_rule: 'on_signing', offset_days: null, refundable: false },
    { label: 'Balance', percent: 70, due_rule: 'before_event', offset_days: 30, refundable: false },
    { label: 'Damage deposit', percent: 0, due_rule: 'before_event', offset_days: 7, refundable: true },
  ],
  refund_note: 'The booking deposit is non-refundable. The KES 20,000 damage deposit is refunded within 7 days after the event.',
  cancellation_by_client: [{ days_before: 90, refund_percent: 50 }, { days_before: 30, refund_percent: 0 }],
  cancellation_by_vendor: 'We refund everything paid within 7 days.', postponement: 'One free change of date if asked at least 60 days before.',
  delivery_time: 'On the event day', late_delivery: '10% of the hire fee back per hour of delay.',
  guest_count: { minimum: 100, tolerance_percent: 10 }, overtime: { rate_per_hour: 15000 },
  house_rules: { hire_from: '10:00', hire_until: '23:00', music_off_by: '22:00', setup_from: 'day_before', breakdown_by: '23:30', breakdown_penalty: 10000, caterer_insurance: true, no_plastic_walkways: true },
};
const badges = [{ check: 'kra_pin_format', label: 'KRA PIN format checked, 12 Nov 2026', checked_at: '2026-11-12' }, { check: 'etims', label: 'Issues eTIMS invoices (self-declared)', checked_at: null }];
const card = {
  id: 1, slug: 'amani-gardens', name: 'Amani Gardens', county: 'Kiambu', town: 'Limuru', is_venue: true, categories: ['venue'],
  starting_price: 250000, photo: null, badges, max_capacity: 400,
};
const page_ = {
  ...card, legal_name: 'Amani Gardens Limited', trading_name: 'Amani Gardens', description: 'Two gardens and a covered terrace for weddings of up to 400 guests.',
  phone: '0722000111', email: 'hello@amanigardens.test', website: null, complaints_channel: 'Email complaints@amanigardens.test; we reply within 2 working days.',
  etims: 'self_declared', photos: [], published_at: '2026-11-12',
  services: [{ id: 5, category: 'venue', category_label: 'Venue', name: 'Garden wedding', description: null, inclusions: ['Garden hire 10:00–23:00', 'Tables and chairs for 300', 'Bridal suite'], price_type: 'from', price: 250000, price_includes_tax: true, packages: [], extras: [{ label: 'Overtime', price: 15000, unit: 'per_hour' }] }],
  spaces: [
    { id: 7, name: 'Main Garden', setting: 'outdoor', area_sqm: null, capacity: { seated: 300, cocktail: 400 }, fee: 250000, mandatory_extras: [{ label: 'Security', price: 12000 }], optional_extras: [{ label: 'Powder room', price: 8000 }], floor_plan_url: null, embed_url: null },
    { id: 8, name: 'Terrace', setting: 'covered', area_sqm: null, capacity: { seated: 80 }, fee: 90000, mandatory_extras: [], optional_extras: [], floor_plan_url: null, embed_url: null },
  ],
  room_types: [{ id: 1, name: 'Garden cottage', count: 12, rates: { BB: 9000, HB: 12500 } }],
  terms,
};
const owner = (overrides = {}) => ({
  ...page_, status: 'draft', step: 'review', business_type: 'company', kra_pin: 'P051234567X', brs_number: 'PVT-AB12CD3',
  payment_methods: [{ method: 'mpesa_paybill', number: '522522', account: 'AMANI-0042' }],
  verifications: [{ check: 'kra_pin_format', status: 'passed', value: 'P051234567X', detail: null, checked_at: '2026-11-12' }, { check: 'brs_cr12', status: 'pending', value: 'PVT-AB12CD3', detail: 'CR12 received; Naoa will check it.', checked_at: null }],
  missing: { portfolio: [{ field: 'photos', message: 'Add at least 3 photos of your work (1 so far).' }] }, complete: false,
  ...overrides,
});
const json = (route, body) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });

async function mockStorefronts(page, { mine = owner(), bookings = [] } = {}) {
  await page.route('**/api/storefronts**', (route) => (/\/api\/storefronts\/amani-gardens/.test(route.request().url())
    ? json(route, { data: page_ }) : json(route, { data: [card, { ...card, id: 2, slug: 'picha-studio', name: 'Picha Studio', is_venue: false, categories: ['photography'], starting_price: 85000, max_capacity: null, badges: [badges[0]], county: 'Nairobi', town: 'Westlands' }], categories: {} })));
  await page.route('**/api/my-storefront**', (route) => (route.request().url().includes('/bookings') ? json(route, { data: [] }) : json(route, { data: mine })));
  await page.route('**/api/bookings**', (route) => json(route, { data: bookings }));
}

async function signedInVendor(page) {
  await page.addInitScript(() => localStorage.setItem('auth_token', 'mock-token'));
  await page.route('**/api/user', (route) => json(route, { success: true, data: { id: 9, name: 'Wanjiru', email: 'hello@amanigardens.test', weddings: [], account: { id: 3, name: 'Amani Gardens', type: 'vendor' } } }));
}

test.describe('Phase 6 – public directory and storefront', () => {
  test('directory', async ({ page }) => {
    await mockStorefronts(page);
    await page.goto(`${ROOT}/vendors`, { waitUntil: 'networkidle' });
    await expect(page.getByText('Picha Studio')).toBeVisible();
    await hideDynamicContent(page);
    await expect(page).toHaveScreenshot('vendors-directory.png', { fullPage: false });
  });

  test('storefront page', async ({ page }) => {
    await mockStorefronts(page);
    await page.goto(`${ROOT}/vendors/amani-gardens`, { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: 'Amani Gardens', level: 1 })).toBeVisible();
    await expect(page.getByText('Music must stop by 22:00.')).toBeVisible();
    await hideDynamicContent(page);
    await expect(page).toHaveScreenshot('vendor-storefront.png', { fullPage: true });
  });
});

test.describe('Phase 6 – the vendor’s storefront', () => {
  test('home and the review step', async ({ page }) => {
    await signedInVendor(page);
    await mockStorefronts(page);
    await page.goto(`${ROOT}/storefront`, { waitUntil: 'networkidle' });
    await expect(page.getByText('1 detail to fill in before you can publish.')).toBeVisible();
    await expect(page).toHaveScreenshot('storefront-home.png', { fullPage: false });
    await page.getByRole('button', { name: 'Continue setting up' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('Before you can publish:')).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Publish my storefront' })).toBeDisabled();
    await expect(page).toHaveScreenshot('storefront-stepper-review.png', { fullPage: false });
  });

  test('stepper on a phone: full screen, steps along the top', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await signedInVendor(page);
    await mockStorefronts(page, { mine: owner({ step: 'terms' }) });
    await page.goto(`${ROOT}/storefront`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Continue setting up' }).click();
    await expect(page.getByRole('dialog').getByText('Payment schedule')).toBeVisible();
    await expect(page).toHaveScreenshot('storefront-stepper-phone.png', { fullPage: false });
  });
});

test.describe('Phase 6 – booking from the dashboard', () => {
  test.beforeEach(async ({ page }) => { await loginAsAdmin(page); });

  test('bookings, and the terms to accept', async ({ page }) => {
    // The shared catch-all first, then this page's data (later routes win).
    await mockAllApiRoutes(page);
    await mockStorefronts(page, {
      bookings: [{
        id: 1, status: 'accepted', price: 262000, guests: 250, package: null, notes: null, vendor_note: null, budget_item_id: 1, vendor_id: 1,
        event_date: '2027-05-10', delivery_date: '2027-05-10', start_time: null, end_time: null,
        storefront: { slug: 'amani-gardens', name: 'Amani Gardens', is_venue: true }, service: { id: 5, name: 'Garden wedding', category: 'venue' },
        space: { id: 7, name: 'Main Garden' }, event: { id: 2, name: 'Reception' }, terms_version: 1, accepted_at: '2026-11-12T09:00:00Z',
        emailed_to: ['amina@example.com', 'hello@amanigardens.test'], vendor_responded_at: null,
      }],
    });
    await page.route('**/api/run-sheet', (route) => json(route, { success: true, data: { events: [{ id: 2, name: 'Reception', event_date: '2027-05-10', is_main: true, slots: [], conflicts: [] }], owners: [], vendors: [], kinds: {} } }));
    await page.goto(`${BASE_URL}/admin/dashboard/vendors`, { waitUntil: 'networkidle' });
    await waitForPageReady(page);
    await hideDynamicContent(page);
    await expect(page.getByText('Waiting for the vendor').first()).toBeVisible();
    await expect(page).toHaveScreenshot('admin-vendors-bookings.png', { fullPage: false });

    // Picking the booking puts what you can do with it on the bar.
    await page.getByRole('button', { name: 'Amani Gardens', exact: true }).click();
    await page.locator('.admin-floating-toolbar').getByRole('button', { name: 'Storefront' }).click();
    await page.getByRole('dialog').getByRole('button', { name: /Book Amani Gardens/ }).click();
    const form = page.getByRole('dialog');
    await form.getByText('Their terms', { exact: true }).click();
    await expect(form.getByText(/accept them for this booking/)).toBeVisible();
    await expect(page).toHaveScreenshot('admin-vendors-terms.png', { fullPage: false });
  });
});
