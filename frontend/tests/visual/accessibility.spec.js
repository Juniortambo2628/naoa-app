import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { loginAsAdmin, mockAllApiRoutes, navigateToAdminPage, waitForPageReady, ADMIN_PAGES } from './helpers/admin-pages';

/**
 * What axe finds against WCAG A and AA on the public pages and the dashboard,
 * on a phone and a laptop: names for screen readers, labels, contrast, zoom.
 * Automatic checks find only some problems.
 */
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const SIZES = { phone: { width: 390, height: 844 }, laptop: { width: 1280, height: 800 } };
const PUBLIC = ['/', '/features', '/for-couples', '/for-planners', '/traditions', '/traditions/kikuyu', '/pricing', '/sign-in', '/sign-up', '/w/none', '/w/test-wedding'];

async function findings(page) {
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  return violations.flatMap((v) => v.nodes.map((n) => `${v.id}, ${n.target.join(' ')}: ${n.any[0]?.message ?? v.help}`));
}

for (const [size, viewport] of Object.entries(SIZES)) {
  test.describe(`accessibility on a ${size}`, () => {
    test.use({ viewport, reducedMotion: 'reduce' });

    for (const path of PUBLIC) {
      test(path, async ({ page }) => {
        await mockAllApiRoutes(page);
        await page.goto(path);
        await waitForPageReady(page);
        expect(await findings(page)).toEqual([]);
      });
    }

    for (const { name, path } of ADMIN_PAGES) {
      test(name, async ({ page }) => {
        await loginAsAdmin(page);
        await navigateToAdminPage(page, path);
        expect(await findings(page)).toEqual([]);
      });
    }
  });
}
