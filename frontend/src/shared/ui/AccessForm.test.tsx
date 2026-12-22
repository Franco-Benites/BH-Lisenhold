import { chromium, expect, type Browser } from '@playwright/test'
import { afterAll, beforeAll, describe, it } from 'vitest'
import { resolve } from 'node:path'
import { build } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import { launchBrowser } from '../../../tests/e2e/browser'

// Run the real component in Chromium without requiring a DOM emulator or the application shell.
async function bundleForm() {
  const entry = resolve('src/shared/ui/form-probe.tsx').replaceAll('\\', '/')
  const result = await build({
    configFile: false,
    logLevel: 'silent',
    plugins: [tailwindcss(), {
      name: 'access-form-probe',
      resolveId(id) { if (id === 'virtual:form-probe') return entry },
      load(id) {
        if (id !== entry) return
        return `
          import React, { useState } from 'react'
          import { createRoot } from 'react-dom/client'
          import { AccessForm, AccessDialog, AccessButton, AccessFeedback } from './AccessForm.tsx'

          const root = document.getElementById('root')
          const { label, type, state } = root.dataset
          function Probe() {
            const [error, setError] = useState(state.startsWith('retry') ? 'Temporarily unavailable' : '')
            const [pending, setPending] = useState(state === 'pending')
            if (state === 'dialog') return (
              <AccessDialog title="Confirm action" trigger="Open dialog">Review details</AccessDialog>
            )
            if (state === 'variants') return (
              <>
                <AccessButton intent="danger" size="small">Delete</AccessButton>
                <AccessFeedback intent="success">Saved</AccessFeedback>
                <AccessFeedback intent="info">Check your details</AccessFeedback>
              </>
            )
            return React.createElement(AccessForm, {
              label, type, error,
              pending,
              disabled: state === 'disabled',
              onRetry: () => {
                root.dataset.retried = 'yes'
                setError('')
                if (state === 'retry-pending') {
                  setPending(true)
                  root.addEventListener('complete', () => setPending(false), { once: true })
                }
              },
              onSubmit: value => { root.dataset.submitted = String(value === 'demo@example.invalid') }
            })
          }
          createRoot(root).render(React.createElement(Probe))
        `
      },
    }],
    build: {
      cssCodeSplit: false,
      write: false,
      rolldownOptions: { input: 'virtual:form-probe', output: { format: 'iife' } },
    },
  })
  const bundle = Array.isArray(result) ? result[0] : result
  if (!('output' in bundle)) throw new Error('Expected an in-memory build')
  const script = bundle.output.find(item => item.type === 'chunk' && item.isEntry)
  if (script?.type !== 'chunk') throw new Error('No component entry point')
  const css = bundle.output.find(item => item.type === 'asset' && item.fileName.endsWith('.css'))
  if (css?.type !== 'asset') throw new Error('Missing compiled access styles')
  return { code: script.code, css: String(css.source) }
}

describe('AccessForm', () => {
  let browser: Browser
  let script: ReturnType<typeof bundleForm>
  beforeAll(async () => {
    browser = await launchBrowser(chromium, { headless: true })
  })
  afterAll(async () => { await browser?.close() })

  async function render(label: string, type: string, state: string) {
    script ??= bundleForm()
    const { code, css } = await script
    const page = await browser.newPage({ viewport: { width: 320, height: 640 } })
    await page.route('**/*', route => route.abort())
    await page.setContent(`<div id="root" data-label="${label}" data-type="${type}" data-state="${state}"></div>`)
    await page.addStyleTag({ content: css })
    await page.addScriptTag({ content: code })
    return page
  }

  it.each([['Password', 'password'], ['Email', 'email']])('supports %s retry by keyboard', async (label, type) => {
    const page = await render(label, type, 'retry')
    try {
      const field = page.getByLabel(label)
      const root = page.locator('#root')
      await expect(field).toHaveAttribute('type', type)
      await expect(page.getByRole('alert')).toContainText('Temporarily unavailable')
      await expect(field).toHaveAccessibleDescription('Temporarily unavailable')
      const retry = page.getByRole('button', { name: 'Retry' })
      await retry.focus()
      await page.keyboard.press('Enter')
      await expect(root).toHaveAttribute('data-retried', 'yes')
      await expect(page.getByRole('alert')).toHaveCount(0)
      await expect(field).toBeFocused()
      await expect(field).toHaveCSS('outline-style', 'solid')
      await expect(root).not.toHaveAttribute('data-submitted')
      await field.fill('demo@example.invalid')
      await page.keyboard.press('Enter')
      await expect(root).toHaveAttribute('data-submitted', 'true')
    } finally {
      await page.close()
    }
  })

  it.each([false, true])('preserves focus after a delayed retry (navigated away: %s)', async moved => {
    const page = await render('Email', 'email', 'retry-pending')
    try {
      const field = page.getByLabel('Email')
      await page.getByRole('button', { name: 'Retry' }).focus()
      await page.keyboard.press('Enter')
      await expect(page.getByRole('button', { name: 'Please wait…' })).toBeDisabled()
      await expect(field).not.toBeEditable()
      // Allow Chromium to finish applying focus changes before the request resolves.
      await page.evaluate(() => new Promise<void>(resolve => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      }))
      if (moved) {
        await page.evaluate(() => document.body.appendChild(document.createElement('button')).focus())
      }
      await page.locator('#root').dispatchEvent('complete')
      await expect(field).toBeEditable()
      await expect(moved ? page.locator('body > button') : field).toBeFocused({ timeout: 1000 })
      await expect(page.locator('#root')).not.toHaveAttribute('data-submitted')
    } finally {
      await page.close()
    }
  })

  it.each(['disabled', 'pending'])('prevents submission while %s', async state => {
    const page = await render('Email', 'email', state)
    try {
      await expect(page.getByRole('button')).toBeDisabled()
      await page.keyboard.press('Tab')
      await page.keyboard.press('Enter')
      await expect(page.locator('#root')).not.toHaveAttribute('data-submitted')
    } finally {
      await page.close()
    }
  })
  it('keeps keyboard focus in the dialog and restores it on either dismissal', async () => {
    const page = await render('Email', 'email', 'dialog')
    try {
      const trigger = page.getByRole('button', { name: 'Open dialog' })
      await expect(trigger).toBeVisible()
      await page.keyboard.press('Tab')
      for (const key of ['Escape', 'Enter']) {
        await expect(trigger).toBeFocused()
        await page.keyboard.press('Enter')
        await expect(page.getByRole('dialog', { name: 'Confirm action' })).toBeVisible()
        await expect(page.getByRole('button', { name: 'Close' })).toBeFocused()
        await page.keyboard.press(key)
        await expect(page.getByRole('dialog')).toHaveCount(0)
        await expect(trigger).toBeFocused()
      }
    } finally { await page.close() }
  })

  it('renders styled button and feedback variants', async () => {
    const page = await render('Email', 'email', 'variants')
    try {
      const button = page.getByRole('button', { name: 'Delete' })
      await expect(page.getByRole('status')).toHaveText(['Saved', 'Check your details'])
      await expect(button).toHaveAttribute('type', 'button')
      await expect(button).toHaveCSS('background-color', 'rgb(163, 33, 39)')
      await expect(page.getByRole('status').first().locator('svg')).toHaveAttribute('aria-hidden', 'true')
    } finally { await page.close() }
  })
})


