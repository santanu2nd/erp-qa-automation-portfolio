import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.PORT || 3000);
const baseURL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: './tests',
  // Tests share one in-memory app, so run them one at a time for predictable data.
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    // Set PW_VIDEO=off where ffmpeg is not installed.
    video: process.env.PW_VIDEO === 'off' ? 'off' : 'retain-on-failure',
  },
  projects: [
    {
      name: 'ui',
      testDir: './tests/ui',
      use: {
        ...devices['Desktop Chrome'],
        // Optional: PW_CHANNEL=chrome uses an installed Google Chrome instead of Playwright's Chromium.
        channel: process.env.PW_CHANNEL || undefined,
      },
    },
    { name: 'api', testDir: './tests/api' },
    { name: 'data', testDir: './tests/data' },
  ],
  webServer: {
    command: 'node demo-app/server.js',
    url: `${baseURL}/login`,
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});
