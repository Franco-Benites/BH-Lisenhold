import { expect, test } from './identity-fixture'

test('the clock rejects invalid input before the first client opens', async ({ identity }) => {
  for (const value of ['not-a-date', '', '2026-13-01T00:00:00Z']) {
    await expect(identity.setTime(value)).rejects.toThrow(RangeError)
  }
  const owner = await identity.open('owner')
  expect(await owner.evaluate(() => new Date().toISOString())).toBe('2026-12-16T14:00:00.000Z')
})

test('invalid dates preserve the last valid time for existing and new clients', async ({ identity }) => {
  const phone = await identity.open('phone101')
  await identity.setTime('2028-02-29T23:30:00-05:00')
  for (const value of ['2026-02-29T23:30:00-05:00', '2028-04-31', 'invalid']) {
    await expect(identity.setTime(value)).rejects.toThrow(RangeError)
  }
  const laptop = await identity.open('laptop101')
  for (const page of [phone, laptop]) {
    expect(await page.evaluate(() => new Date().toISOString())).toBe('2028-03-01T04:30:00.000Z')
    const probe = await page.evaluate(async () => (await fetch('/__fixture/api')).json())
    expect(probe.now).toBe('2028-03-01T04:30:00.000Z')
  }
})

test('concurrent opens reserve one context per client and keep its clock and captures', async ({ browser, identity }) => {
  const initialCount = browser.contexts().length
  const duplicateMessage = 'This client already has a browser context'
  const [phone] = await Promise.all([
    identity.open('phone101'),
    expect(identity.open('phone101')).rejects.toThrow(duplicateMessage),
    identity.open('laptop101'),
  ])
  expect(browser.contexts()).toHaveLength(initialCount + 2)
  await phone.evaluate(() => navigator.clipboard.writeText('phone only'))
  expect(identity.captured('phone101').clipboard).toBe('phone only')
  expect(identity.captured('laptop101').clipboard).toBe('')
  await identity.setTime('2026-12-16T10:00:00-05:00')
  expect(await phone.evaluate(() => new Date().toISOString())).toBe('2026-12-16T15:00:00.000Z')
  await expect(identity.open('phone101')).rejects.toThrow(duplicateMessage)
})

test('failed setup closes its context and releases the client for a retry', async ({ browser, identity }) => {
  const initialCount = browser.contexts().length
  const newContext = browser.newContext
  try {
    browser.newContext = async options => {
      const context = await newContext.call(browser, options)
      context.exposeFunction = async () => { throw new Error('Synthetic setup failure') }
      return context
    }
    await expect(identity.open('owner')).rejects.toThrow('Synthetic setup failure')
  } finally {
    browser.newContext = newContext
  }
  expect(browser.contexts()).toHaveLength(initialCount)
  expect(() => identity.captured('owner')).toThrow('Open the client before reading its captures')
  const retry = await identity.open('owner')
  expect(await retry.context().cookies()).toEqual([])
})

test('same-IP clients share the test clock but have independent cookie stores', async ({ identity }) => {
  const phone = await identity.open('phone101')
  const laptop = await identity.open('laptop101')
  await phone.evaluate(() => { document.cookie = 'probe=phone; Secure; SameSite=Strict' })
  expect(await phone.evaluate(() => document.cookie)).toBe('probe=phone')
  expect(await laptop.evaluate(() => document.cookie)).toBe('')
  await identity.setTime('2026-12-16T10:40:00-05:00')
  const visitor = await identity.open('visitor')
  expect(await visitor.context().cookies()).toEqual([])
  expect(await visitor.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone)).toBe('America/Lima')
  for (const page of [phone, laptop, visitor]) {
    expect(await page.evaluate(() => window.isSecureContext)).toBe(true)
    expect(await page.evaluate(() => new Date().toISOString())).toBe('2026-12-16T15:40:00.000Z')
    const probe = await page.evaluate(async () => (await fetch('/__fixture/api')).json())
    const ip = page === visitor ? '192.0.2.1' : '192.0.2.10'
    expect(probe).toEqual({ ip, now: '2026-12-16T15:40:00.000Z' })
  }
})

test('verification is reset for each case and can fail without contacting a provider', async ({ identity }) => {
  const owner = await identity.open('owner')
  expect(await owner.context().cookies()).toEqual([])
  expect(identity.captured('owner')).toEqual({ clipboard: '', whatsapp: [] })
  expect(identity.verification).toBe('pass')
  const blocked = await owner.evaluate(() => fetch('/not-a-fixture').then(() => false, () => true))
  expect(blocked).toBe(true)
  const verify = () => owner.evaluate(async () => {
    try {
      const response = await fetch('/__fixture/verify', { method: 'POST' })
      return response.status
    } catch {
      return 'timeout'
    }
  })
  expect(await verify()).toBe(200)
  for (const result of ['fail', 'replay', 'timeout'] as const) {
    identity.verification = result
    expect(await verify()).toBe(result === 'timeout' ? 'timeout' : 403)
  }
  expect(await owner.evaluate(() => new Date().toISOString())).toBe('2026-12-16T14:00:00.000Z')
})

test('clipboard and WhatsApp stay in the originating browser fixture', async ({ identity }) => {
  const phone = await identity.open('phone101')
  const other = await identity.open('phone102')
  await phone.evaluate(() => navigator.clipboard.writeText('synthetic probe'))
  expect(identity.captured('phone101').clipboard).toBe('synthetic probe')
  const links = ['https://wa.me/0000000000', 'https://api.whatsapp.com/send?phone=0000000000']
  for (const [index, link] of links.entries()) {
    await phone.evaluate(url => { window.open(url, '_blank') }, link)
    await expect.poll(() => identity.captured('phone101').whatsapp).toEqual(links.slice(0, index + 1))
  }
  expect(identity.captured('phone102')).toEqual({ clipboard: '', whatsapp: [] })
  expect(await other.evaluate(async () => (await fetch('/__fixture/api')).json())).toMatchObject({
    ip: '192.0.2.20',
  })
})
