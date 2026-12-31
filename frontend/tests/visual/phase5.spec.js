import { test, expect } from '@playwright/test';
import { loginAsAdmin, navigateToAdminPage, waitForPageReady, fixToday, hideDynamicContent } from './helpers/admin-pages';

/**
 * Phase 5 of the v2 plan (docs/naoa-v2-plan.md §5): the ink dashboard
 * colour, the phone glass toolbar with its reduced-transparency and
 * reduced-motion fallbacks, and long forms in two panes. Colour contrast is
 * checked numerically in src/config/contrast.test.js.
 */
const PHONE = { width: 390, height: 844 };

const toolbar = (page) => page.locator('.admin-floating-toolbar');
const wrapper = (page) => page.locator('div:has(> .admin-floating-toolbar)');

/** Make the page long enough to scroll, then scroll the window. */
async function scrollBy(page, dy) {
  await page.evaluate(() => {
    if (!document.getElementById('tall-spacer')) {
      const spacer = document.createElement('div');
      spacer.id = 'tall-spacer';
      spacer.style.height = '3000px';
      document.body.appendChild(spacer);
    }
  });
  for (let i = 0; i < 4; i++) {
    await page.evaluate((d) => window.scrollBy(0, d), dy / 4);
    await page.waitForTimeout(60);
  }
  await page.waitForTimeout(600);
}

test.describe('Phase 5 – dashboard colour', () => {
  test.beforeEach(async ({ page }) => { await loginAsAdmin(page); });

  test('the main action is filled ink, the sidebar glass like the cards', async ({ page }) => {
    await navigateToAdminPage(page, '/admin/dashboard/team');
    const primary = toolbar(page).getByRole('button', { name: /Add to the team/ });
    await expect(primary).toHaveCSS('background-color', 'rgb(43, 34, 28)');
    await expect(page.locator('.admin-sidebar')).toHaveCSS('background-color', 'rgba(255, 255, 255, 0.58)');
  });

  test('calendar - viewport screenshot', async ({ page }) => {
    await fixToday(page, '2027-06-08T10:00:00');
    await navigateToAdminPage(page, '/admin/dashboard/calendar');
    await waitForPageReady(page);
    await hideDynamicContent(page);
    await expect(page).toHaveScreenshot('admin-calendar-viewport.png', { fullPage: false });
  });
});

test.describe('Phase 5 – phone toolbar', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(PHONE);
    await loginAsAdmin(page);
  });

  test('is a glass bar that tucks away on scroll down and returns on scroll up', async ({ page }) => {
    await navigateToAdminPage(page, '/admin/dashboard/team');
    await expect(toolbar(page)).toHaveCSS('backdrop-filter', /blur/);
    await expect(toolbar(page)).toHaveCSS('background-color', 'rgba(255, 249, 245, 0.88)');
    await expect(toolbar(page)).toHaveScreenshot('admin-toolbar-phone-glass.png');

    await scrollBy(page, 600);
    await expect(page.locator('html')).toHaveClass(/toolbar-tucked/);
    await expect(wrapper(page)).toHaveCSS('opacity', '0');

    await scrollBy(page, -200);
    await expect(page.locator('html')).not.toHaveClass(/toolbar-tucked/);
    await expect(wrapper(page)).toHaveCSS('opacity', '1');
  });

  test('turns solid when the person asks for less transparency', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'emulated through Chromium DevTools');
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }] });
    await navigateToAdminPage(page, '/admin/dashboard/team');
    await expect(toolbar(page)).toHaveCSS('backdrop-filter', 'none');
    await expect(toolbar(page)).toHaveCSS('background-color', 'rgb(255, 249, 245)');
    await expect(toolbar(page)).toHaveScreenshot('admin-toolbar-phone-solid.png');
  });

  test('does not slide when the person asks for less motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await navigateToAdminPage(page, '/admin/dashboard/team');
    const duration = await wrapper(page).evaluate((el) => parseFloat(getComputedStyle(el).transitionDuration));
    expect(duration).toBeLessThan(0.01);
  });
});

test.describe('Phase 5 – two-pane forms', () => {
  test.beforeEach(async ({ page }) => { await loginAsAdmin(page); });

  for (const [name, size] of [['desktop', null], ['phone', PHONE]]) {
    test(`adding a stay - ${name}`, async ({ page }) => {
      if (size) await page.setViewportSize(size);
      await navigateToAdminPage(page, '/admin/dashboard/stays');
      await page.evaluate(() => localStorage.removeItem('draft:stay-new'));
      await page.getByRole('button', { name: /Add a stay/ }).first().click();
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByRole('navigation', { name: 'Sections' })).toContainText('Check details');
      await dialog.getByRole('button', { name: 'Next' }).click();
      await expect(dialog).toHaveScreenshot(`admin-stay-form-${name}.png`);
    });
  }
});
