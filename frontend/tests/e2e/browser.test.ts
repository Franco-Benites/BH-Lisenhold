import { fileURLToPath } from 'node:url'
import type { Browser, BrowserType } from '@playwright/test'
import { expect, test, vi } from 'vitest'
import config from '../../playwright.config'
import { launchBrowser } from './browser'
import { test as fixtures } from './identity-fixture'

// A shell-only installation has no full Chromium executable or system Chrome.
vi.mock('@playwright/test', () => ({
  test: { extend: (definitions: object) => definitions },
  chromium: { executablePath: () => '' },
  defineConfig: (options: unknown) => options,
}))

function chromium(fullPath = '') {
  return {
    name: () => 'chromium',
    executablePath: () => fullPath,
    launch: vi.fn<BrowserType['launch']>().mockResolvedValue({} as Browser),
  }
}

test('a missing full Chromium binary does not override the default headless shell', async () => {
  expect(config.use?.channel).toBeUndefined()
  const type = chromium()
  await launchBrowser(type, { headless: true })
  expect(type.launch).toHaveBeenCalledExactlyOnceWith({ headless: true })
})

test.each([
  ['chromium', fileURLToPath(import.meta.url)],
  ['chrome', ''],
])('a missing shell falls back to %s', async (channel, fullPath) => {
  const type = chromium(fullPath)
  type.launch.mockRejectedValueOnce(new Error("browserType.launch: Executable doesn't exist at /missing/shell"))
  await launchBrowser(type, { headless: true })
  expect(type.launch).toHaveBeenCalledTimes(2)
  expect(type.launch).toHaveBeenNthCalledWith(1, { headless: true })
  expect(type.launch).toHaveBeenNthCalledWith(2, { headless: true, channel })
})

const missing = "browserType.launch: Executable doesn't exist at /missing/browser"

test.each([
  [undefined, 'chrome'],
  ['chromium', 'chromium'],
])('respects the nested browser choice with top-level channel %s', async (channel, expected) => {
  // Exercise the registered worker, including its merge of Playwright's two option sources.
  const [runWorker] = Reflect.get(fixtures, 'browser')
  const type = chromium()
  const failure = new Error(missing)
  type.launch.mockRejectedValue(failure)
  const worker = runWorker({
    playwright: { chromium: type },
    browserName: 'chromium',
    headless: true,
    launchOptions: { channel: 'chrome' },
    channel,
  }, vi.fn())
  await expect(worker).rejects.toBe(failure)
  expect(type.launch).toHaveBeenCalledExactlyOnceWith({ headless: true, channel: expected })
})

test.each([
  { name: 'chromium', options: { headless: true }, message: 'Browser crashed' },
  { name: 'chromium', options: { channel: 'chrome' }, message: missing },
  { name: 'chromium', options: { executablePath: '/custom/browser' }, message: missing },
  { name: 'firefox', options: { headless: true }, message: missing },
])('preserves the launch error for $name with $options', async ({ name, options, message }) => {
  const type = { ...chromium(), name: () => name }
  const failure = new Error(message)
  type.launch.mockRejectedValueOnce(failure)
  await expect(launchBrowser(type, options)).rejects.toBe(failure)
  expect(type.launch).toHaveBeenCalledTimes(1)
})
