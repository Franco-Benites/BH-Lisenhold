import { existsSync } from 'node:fs'
import type { BrowserType, LaunchOptions } from '@playwright/test'

export async function launchBrowser(
  type: Pick<BrowserType, 'name' | 'launch' | 'executablePath'>,
  options: LaunchOptions,
) {
  try {
    // Playwright chooses its own headless shell, even in a shell-only install.
    return await type.launch(options)
  } catch (error) {
    if (type.name() !== 'chromium' || options.channel || options.executablePath ||
        !(error instanceof Error) || !error.message.includes("Executable doesn't exist at ")) {
      throw error
    }
    const channel = existsSync(type.executablePath()) ? 'chromium' : 'chrome'
    return type.launch({ ...options, channel })
  }
}
