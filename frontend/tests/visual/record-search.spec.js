import { test, expect } from '@playwright/test';
import { loginAsAdmin, navigateToAdminPage } from './helpers/admin-pages';

/** The header's search opens a record's page showing that record, on the page already open too. */
const guests = [
  { id: 1, name: 'Baraka Example', group: 'Family', rsvp_status: 'declined', unique_code: 'AAAA1111' },
  { id: 2, name: 'Zawadi Example', group: 'Friends', rsvp_status: 'confirmed', unique_code: 'BBBB2222' },
];
const json = (data) => ({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data }) });

for (const [size, viewport] of Object.entries({ phone: { width: 390, height: 844 }, laptop: { width: 1280, height: 800 } })) {
  test(`the search opens a guest, then another, on a ${size}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await loginAsAdmin(page);
    await navigateToAdminPage(page, '/admin/dashboard');
    // After the helper's own answers, which it sets on the way in.
    await page.route(/\/api\/guests(\?.*)?$/, (route) => route.fulfill(json(guests)));
    await page.route(/\/api\/search\?/, (route) => {
      const q = new URL(route.request().url()).searchParams.get('q').toLowerCase();
      return route.fulfill(json(guests.filter((g) => g.name.toLowerCase().includes(q)).map((g) => ({ type: 'guest', id: g.id, title: g.name, text: g.group }))));
    });
    await page.reload();
    for (const [name, other] of [['Baraka Example', 'Zawadi Example'], ['Zawadi Example', 'Baraka Example']]) {
      await page.locator('#header-search').click();
      await page.getByRole('combobox', { name: 'Search this wedding' }).fill(name.split(' ')[0]);
      await page.getByRole('option', { name: new RegExp(name) }).click();
      await expect(page).toHaveURL(/\/admin\/dashboard\/guests\?/);
      const main = page.locator('main');
      await expect(main.getByText(name).filter({ visible: true }).first()).toBeVisible();
      await expect(main.getByText(other).filter({ visible: true })).toHaveCount(0);
    }
  });
}
