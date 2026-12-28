import { checkEditing } from './editing.mjs'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { once } from 'node:events'

const live = process.argv.includes('--live')
const fixture = JSON.parse(await readFile('review-example-offline.json', 'utf8'))
const vite = await createServer({ root: 'client', server: { port: 5179 } })
let api, browser
try {
  if (live) {
    const { app } = await import('../server/app.js')
    const { port } = await import('../server/port.js')
    api = app.listen(port, '127.0.0.1')
    await once(api, 'listening')
  }
  await vite.listen()
  browser = await chromium.launch({ channel: 'msedge', headless: true })
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 } })
  page.setDefaultTimeout(6000)
  const errors = []
  page.on('pageerror', e => errors.push(e.name))
  const click = name => page.getByRole('button', { name, exact: true }).click()
  const box = page.locator('#request')
  const checkWidth = async () => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  const shot = async name => {
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({ path: 'screenshots/' + name + '.png', fullPage: true })
  }
  let calls = 0, mode = 'error'
  await page.route('**/api/review', async route => {
    calls++
    if (live) return calls === 1 ? route.continue() : route.abort()
    if (mode === 'network') return route.abort()
    if (mode === 'empty') return route.fulfill({ status: 200, body: '' })
    if (mode !== 'success') return route.fulfill({ status: 429, json: { error: { code: 'AI_RATE_LIMIT' } } })
    await new Promise(resolve => setTimeout(resolve, 350))
    fixture.data.originalRequest = route.request().postDataJSON().request
    fixture.data.confirmed[0].evidence = fixture.data.originalRequest
    fixture.data.rejected = [{ id: 'test', category: 'scope', classification: 'rejected', statement: 'Invalid suggestion', reason: 'No match', humanReview: true }]
    return route.fulfill({ json: fixture })
  })
  await page.goto('http://127.0.0.1:5179')
  await page.locator('.empty').waitFor()
  if (!live) {
    await shot('desktop')
    await click('How it works')
    await page.keyboard.press('Escape')
    await click('Analyse request')
    assert.match(await page.locator('#issue').innerText(), /Enter/)
    await box.fill('   ')
    await click('Analyse request')
    await box.fill('🚀'.repeat(10001))
    assert.match(await page.locator('#count').innerText(), /10,001/)
    await click('Analyse request')
    assert.equal(calls, 0)
    await click('Clear')
    for (const name of ['Brand design', 'Mobile app', 'Bakery website']) {
      await click(name)
      assert((await box.inputValue()).length > 30)
    }
    await click('Analyse request')
    await page.getByText(/quota/).waitFor()
    mode = 'network'
    await click('Retry analysis')
    await page.getByText(/Connection failed/).waitFor()
    mode = 'empty'
    await click('Retry analysis')
    await page.getByText(/incomplete review/).waitFor()
    mode = 'success'
    await box.fill('<script>alert(1)</script>' + 'x'.repeat(9700))
  } else {
    await click('Bakery website')
  }
  const submitted = await box.inputValue()
  const pending = page.waitForResponse('**/api/review', { timeout: 130000 })
  await click('Analyse request')
  await page.locator('.primary:disabled').waitFor()
  const response = await pending
  console.log('review HTTP', response.status())
  if (response.status() !== 200) {
    console.log((await response.json()).error?.code)
    process.exitCode = 1
  } else {
    const { data } = await response.json()
    await page.locator('.results').waitFor()
    assert.equal(await page.locator('.original p').textContent(), submitted)
    assert.equal(await page.locator('article').count(), data.confirmed.length + data.unclear.length + data.missing.length + data.rejected.length)
    console.log('counts', data.confirmed.length, data.unclear.length, data.missing.length, data.rejected.length)
    await checkWidth()
    if (live) {
      assert.equal(calls, 1)
      await shot('review-desktop')
    } else {
      assert.equal(calls, 4)
      await page.getByText('Invalid suggestion').waitFor()
      assert.equal(await page.locator('blockquote script').count(), 0)
    }
    await page.setViewportSize({ width: 390, height: 844 })
    await checkWidth()
    if (live) await shot('review-mobile')
    await click('Missing ' + data.missing.length)
    assert.equal(await page.locator('.results > article').count(), data.missing.length)
    for (const name of ['Questions', 'Draft brief', 'Checklist']) {
      await click(name)
      await checkWidth()
      if (name === 'Draft brief' && data.brief.exclusions.length) await page.getByText('Explicit exclusions').waitFor()
    }
    await box.fill('Changed')
    await page.locator('.warning').waitFor()
    assert.equal(await page.locator('.original p').textContent(), submitted)
    if (!live) {
      await page.reload()
      await page.locator('.empty').waitFor()
      await shot('mobile')
      await checkEditing(page, { click, shot, checkWidth, count: () => calls,
        fail: enabled => { mode = enabled ? 'error' : 'success' } })
      await checkWidth()
    }
    assert.deepEqual(errors, [])
    console.log('Browser checks passed', live ? 'live' : 'fixtures')
  }
} finally {
  await browser?.close()
  api?.close()
  await vite.close()
}
