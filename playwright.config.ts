import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  timeout: 60000,
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: { locale: 'nl-BE', timezoneId: 'Europe/Brussels', trace: 'retain-on-failure' },
  projects: [
    { name: 'chromium', use: { ...devices['iPhone 14'], browserName: 'chromium', defaultBrowserType: 'chromium' } },
    // Zelfde engine als Safari op iPhone. Draait in GitHub Actions: npx playwright test --project=webkit
    { name: 'webkit', use: { ...devices['iPhone 14'] }, testIgnore: /pwa/ },
  ],
})
