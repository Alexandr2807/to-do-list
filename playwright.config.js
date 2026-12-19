import { defineConfig } from '@playwright/test';

const localURL = 'http://127.0.0.1:4173/';
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.js',
  fullyParallel: true,
  workers: 2,
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  use: {
    baseURL: process.env.TEST_URL || localURL,
    channel: process.env.BROWSER_CHANNEL,
    locale: 'ru-RU',
    timezoneId: 'Europe/Moscow',
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true } },
  ],
  webServer: process.env.TEST_URL ? undefined : {
    command: 'node scripts/serve.js',
    url: localURL,
    reuseExistingServer: !process.env.CI,
  },
});
