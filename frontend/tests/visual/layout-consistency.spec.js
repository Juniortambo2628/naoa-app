import { test, expect } from '@playwright/test';
import {
  loginAsAdmin,
  navigateToAdminPage,
  waitForPageReady,
  assertAdminPageLayout,
  assertAdminPageHero,
  assertBreadcrumb,
  assertFloatingToolbar,
  assertToolbar,
  getLayoutMetrics,
  ADMIN_PAGES,
} from './helpers/admin-pages';

const pagesWithFloatingToolbar = [
  'guests', 'gifts', 'schedule', 'emails', 'gallery',
  'content', 'faq', 'song-requests', 'guestbook', 'enquiries',
  'seating', 'check-in', 'modules', 'test-lab', 'invitation-designer',
];

const pagesWithSearch = [
  'guests', 'gifts', 'schedule', 'gallery',
  'faq', 'song-requests', 'guestbook', 'enquiries',
];

test.describe('Layout Consistency - All Admin Pages', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page);
  });

  // One visit per page; every check runs, so a failure doesn't hide the next.
  for (const { name, path, title } of ADMIN_PAGES) {
    const checks = {
      'has AdminPageLayout': assertAdminPageLayout,
      'has AdminPageHero with correct title': (page) => assertAdminPageHero(page, title),
      'has breadcrumb navigation': assertBreadcrumb,
      ...(pagesWithFloatingToolbar.includes(name) && { 'has floating toolbar': assertFloatingToolbar }),
      ...(pagesWithSearch.includes(name) && { 'has search toolbar': assertToolbar }),
    };

    test(`${name} - ${Object.keys(checks).join(', ')}`, async ({ page }) => {
      await navigateToAdminPage(page, path);
      const failed = [];
      for (const [check, run] of Object.entries(checks)) {
        await test.step(check, () => run(page)).catch((error) => failed.push(`${check}: ${error.message}`));
      }
      expect(failed).toEqual([]);
    });
  }
});

test.describe('Layout Metrics Consistency', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page);
  });

  test('core pages have consistent spacing', async ({ page }) => {
    const corePages = ['dashboard', 'guests', 'gifts', 'schedule'];
    const spacingResults = [];

    for (const pageName of corePages) {
      const pageConfig = ADMIN_PAGES.find(p => p.name === pageName);
      await navigateToAdminPage(page, pageConfig.path);
      await waitForPageReady(page);

      await page.locator('.admin-page-layout').first().waitFor({ state: 'visible', timeout: 10000 });
      const metrics = await getLayoutMetrics(page, '.admin-page-layout');
      spacingResults.push({ page: pageName, ...metrics });
    }

    console.log('Spacing results:', JSON.stringify(spacingResults, null, 2));
    expect(spacingResults.length).toBe(corePages.length);
    // All core pages should have the same padding from AdminPageLayout
    const uniquePaddingBottoms = [...new Set(spacingResults.map(r => r?.paddingBottom))];
    expect(uniquePaddingBottoms.length).toBe(1);
  });
});

test.describe('Responsive Layout Consistency', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page);
  });

  test('dashboard - mobile viewport', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await navigateToAdminPage(page, '/admin/dashboard');
    await waitForPageReady(page);
    await expect(page).toHaveScreenshot('admin-dashboard-mobile.png', {
      fullPage: true,
      maxDiffPixelRatio: 0.05,
    });
  });

  test('guests - mobile viewport', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await navigateToAdminPage(page, '/admin/dashboard/guests');
    await waitForPageReady(page);
    await expect(page).toHaveScreenshot('admin-guests-mobile.png', {
      fullPage: true,
      maxDiffPixelRatio: 0.05,
    });
  });

  test('settings - tablet viewport', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await navigateToAdminPage(page, '/admin/dashboard/settings');
    await waitForPageReady(page);
    await expect(page).toHaveScreenshot('admin-settings-tablet.png', {
      fullPage: true,
      maxDiffPixelRatio: 0.05,
    });
  });
});
