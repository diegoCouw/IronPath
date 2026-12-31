import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: '.', timeout: 300000, retries: 1, reporter: 'list',
  use: { locale: 'nl-BE', timezoneId: 'Europe/Brussels' },
  projects: [
    { name: 'chromium', use: { ...devices['iPhone 14'], browserName: 'chromium', defaultBrowserType: 'chromium' } },
    { name: 'webkit', use: { ...devices['iPhone 14'] } },
  ],
})
