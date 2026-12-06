import { defineConfig, devices } from '@playwright/test';

// Smoke tests against a running deployment: PLAYWRIGHT_BASE_URL=https://… npm run test:e2e
export default defineConfig({
  testDir: 'tests/e2e',
  use: { baseURL: process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:5173', trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
});
