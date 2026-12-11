import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 60_000,          // לכל בדיקה
  globalTimeout: 10 * 60_000, // לכל ריצה
  fullyParallel: true,
  reporter: [['line']],
  use: { baseURL: 'http://localhost:4173', trace: 'off' },
  webServer: { command: 'node tests/serve.mjs', url: 'http://localhost:4173', reuseExistingServer: true },
  projects: [
    { name: 'Mobile Chrome', use: { ...devices['Pixel 7'] } },
    { name: 'Mobile Safari', use: { ...devices['iPhone 13'] } },
    { name: 'Desktop Chrome', use: { ...devices['Desktop Chrome'] } },
  ],
});
