import { test, expect } from '@playwright/test';
import {
  fixToday,
  loginAsAdmin,
  mockAllApiRoutes,
  navigateToAdminPage,
  waitForPageReady,
  takeFullPageScreenshot,
  takeViewportScreenshot,
  ADMIN_PAGES,
  BASE_URL,
} from './helpers/admin-pages';

test.describe('Admin Pages - Visual Regression', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page);
  });

  for (const pageConfig of ADMIN_PAGES) {
    test(`${pageConfig.name} - full page screenshot`, async ({ page }) => {
      await navigateToAdminPage(page, pageConfig.path);
      await takeFullPageScreenshot(page, `admin-${pageConfig.name}`);
    });

    test(`${pageConfig.name} - viewport screenshot`, async ({ page }) => {
      await navigateToAdminPage(page, pageConfig.path);
      await takeViewportScreenshot(page, `admin-${pageConfig.name}`);
    });
  }
});

test.describe('Admin Login - Visual Regression', () => {
  // Signed out, but with the same mocked API as the other pages: without it
  // the page's public calls fail against a backend that isn't running. The
  // date is fixed because the page counts down the days to the wedding.
  test.beforeEach(async ({ page }) => {
    await fixToday(page, '2026-11-01T09:00:00Z');
    await mockAllApiRoutes(page);
  });

  test('login page - full screenshot', async ({ page }) => {
    await page.goto(`${BASE_URL}/admin`);
    await waitForPageReady(page);
    await expect(page).toHaveScreenshot('admin-login.png', {
      fullPage: true,
      maxDiffPixelRatio: 0.02,
    });
  });

  test('login page - viewport screenshot', async ({ page }) => {
    await page.goto(`${BASE_URL}/admin`);
    await waitForPageReady(page);
    await expect(page).toHaveScreenshot('admin-login-viewport.png', {
      fullPage: false,
      maxDiffPixelRatio: 0.02,
    });
  });
});
