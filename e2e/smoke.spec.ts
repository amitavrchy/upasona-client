import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const API = process.env.E2E_API_URL ?? 'http://localhost:3000';
const PUBLIC = ['/', '/practice', '/learn', '/listen', '/sangathan', '/more', '/upasona', '/pranayam', '/ashtanga', '/scripture', '/sanskrit', '/daily', '/sandhya', '/nityakarma', '/library', '/panjika', '/chat', '/audio', '/videos', '/names', '/quiz', '/kids', '/temples', '/pandits', '/donate', '/events', '/forum', '/login'];
const PRIVATE = ['/profile', '/inbox', '/pandits/bookings', '/events/mine', '/donate/mine', '/videos/favorites', '/forum/new', '/certificates'];

/** Records uncaught errors and console errors (hydration mismatches surface here). */
function watch(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const text = m.text();
    // Network failures of optional third-party resources (map tiles, thumbnails) are not app errors.
    if (/Failed to load resource|ERR_|tile\.openstreetmap|ytimg/.test(text)) return;
    errors.push(`console: ${text}`);
  });
  return errors;
}

async function settle(page: Page, path: string) {
  await page.goto(path);
  await expect(page.locator('h1').first()).toBeVisible();
  await page.waitForLoadState('networkidle').catch(() => undefined);
}

async function a11y(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).exclude('.maplibregl-canvas').analyze();
  return r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(', ')}`);
}

test.beforeAll(async ({ request }) => {
  const health = await request.get(`${API}/health`).catch(() => null);
  test.skip(!health?.ok(), `API not reachable at ${API}`);
});

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => localStorage.setItem('upasona-locale', 'en'));
});

test('public pages render, have no errors and no serious a11y violations', async ({ page }) => {
  const errors = watch(page);
  const problems: string[] = [];
  for (const path of PUBLIC) {
    await settle(page, path);
    for (const v of await a11y(page)) problems.push(`${path} ${v}`);
  }
  expect(errors).toEqual([]);
  expect(problems).toEqual([]);
});

test('dark mode and Bangla keep contrast', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.addInitScript(() => localStorage.setItem('upasona-locale', 'bn'));
  const problems: string[] = [];
  for (const path of ['/', '/sangathan', '/more', '/forum', '/events', '/videos']) {
    await settle(page, path);
    expect(await page.locator('html').getAttribute('lang')).toBe('bn');
    for (const v of await a11y(page)) problems.push(`${path} ${v}`);
  }
  expect(problems).toEqual([]);
});

test('sign in with OTP and open personal pages', async ({ page }) => {
  const errors = watch(page);
  await page.goto('/login');
  await page.locator('input[type=email]').fill('e2e.smoke@example.com');
  await page.locator('form button[type=submit]').click();
  await page.locator('input[autocomplete=one-time-code]').fill('123456');
  await page.locator('form button[type=submit]').click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login'));
  const problems: string[] = [];
  for (const path of PRIVATE) {
    await settle(page, path);
    await expect(page.getByRole('link', { name: /sign in/i })).toHaveCount(0);
    for (const v of await a11y(page)) problems.push(`${path} ${v}`);
  }
  expect(errors).toEqual([]);
  expect(problems).toEqual([]);
});

test('offline page and unknown routes degrade gracefully', async ({ page }) => {
  const res = await page.goto('/this-route-does-not-exist');
  expect(res?.status()).toBe(404);
  await settle(page, '/offline');
});
