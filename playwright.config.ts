import { defineConfig, devices } from '@playwright/test';

// Smoke tests against a running web client + local API (see README "E2E smoke test").
const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:3002';

export default defineConfig({
  testDir: 'e2e',
  timeout: 180_000,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  outputDir: 'test-results',
  use: { baseURL, ...devices['Pixel 7'], locale: 'en-US', trace: 'retain-on-failure' },
  webServer: process.env.E2E_BASE_URL ? undefined : { command: 'npx next start -p 3002', url: baseURL, reuseExistingServer: true, timeout: 120_000 },
});
