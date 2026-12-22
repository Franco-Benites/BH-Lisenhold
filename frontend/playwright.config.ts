import { readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { defineConfig } from '@playwright/test'

// Read the committed test origin only, never a developer's live application URL.
const settings = parseEnv(readFileSync(new URL('./.env.example', import.meta.url), 'utf8'))
if (!settings.VITE_APP_ORIGIN) throw new Error('Missing browser fixture origin')
const origin = new URL(settings.VITE_APP_ORIGIN)
if (origin.protocol !== 'https:' || origin.hostname !== '127.0.0.1') {
  throw new Error('Browser fixtures require a local HTTPS origin')
}

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: '**/*.spec.ts',
  forbidOnly: true,
  reporter: 'dot',
  use: {
    baseURL: origin.origin,
    browserName: 'chromium',
    trace: 'off',
    screenshot: 'off',
    video: 'off',
  },
})
