import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: process.env.PLAYWRIGHT_OUTPUT_DIR ?? 'test-results',
  fullyParallel: false,
  workers: process.env.PLAYWRIGHT_WORKERS ? Number(process.env.PLAYWRIGHT_WORKERS) : 2,
  retries: 0,
  timeout: 45000,
  reportSlowTests: null,
  use: {
    baseURL: 'http://127.0.0.1:3399',
    viewport: { width: 1366, height: 850 },
    trace: 'retain-on-failure',
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  webServer: [
    {
      command: 'npm run start -- -H 127.0.0.1 -p 3399',
      url: 'http://127.0.0.1:3399',
      timeout: 60000,
    },
    { command: 'npm run serve-storybook', url: 'http://127.0.0.1:6010/index.json', timeout: 60000 },
  ],
})
