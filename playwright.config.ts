import { defineConfig } from '@playwright/test';

/** End-to-end check of the built app in a phone-sized Chrome. Locally, CHROME can point at an installed Chrome. */
export default defineConfig({
  testDir: 'e2e',
  timeout: 180_000,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://127.0.0.1:4175',
    viewport: { width: 360, height: 780 },
    deviceScaleFactor: 2,
    locale: 'hr-HR',
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
    launchOptions: process.env.CHROME ? { executablePath: process.env.CHROME } : {}
  },
  webServer: {
    command: 'npx vite preview --host 127.0.0.1 --port 4175 --strictPort',
    url: 'http://127.0.0.1:4175',
    reuseExistingServer: !process.env.CI
  }
});
