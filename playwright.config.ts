import { defineConfig, devices } from '@playwright/test';

// Another port lets two checkouts be tested at the same time.
const PORT = process.env.PW_PORT ?? '4175';

const { defaultBrowserType: _, ...IPHONE_15 } = devices['iPhone 15'];
const IPHONE = { ...IPHONE_15, browserName: 'webkit' as const };

// The whole Chromium, not Playwright's cut-down one for headless runs: that one has no notifications.
const CHROME = process.env.CHROME ? { launchOptions: { executablePath: process.env.CHROME } } : { channel: 'chromium' };

/** End-to-end check of the built app in a phone-sized Chrome. Locally, CHROME can point at an installed Chrome. */
export default defineConfig({
  testDir: 'e2e',
  timeout: 180_000,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    viewport: { width: 360, height: 780 },
    deviceScaleFactor: 2,
    locale: 'hr-HR',
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
  },
  // Every test runs as the website and as the Android app (its Chrome, a touch screen), which has to behave the same.
  // `iphone` is Safari's engine: not a real iPhone, but the closest there is without one.
  projects: [
    { name: 'web', testIgnore: 'android.spec.ts', use: CHROME },
    { name: 'iphone', testIgnore: 'android.spec.ts', use: { ...IPHONE, viewport: { width: 390, height: 664 }, deviceScaleFactor: 2 } },
    { name: 'android', use: { ...CHROME, userAgent: devices['Pixel 7'].userAgent, isMobile: true, hasTouch: true } }
  ],
  webServer: {
    command: `npx vite preview --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: !process.env.CI
  }
});
