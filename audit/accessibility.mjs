import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { buildReview } from '../server/services/review.js'
import capture from './live-results.json' with { type: 'json' }

const vite = await createServer({ root: 'client', server: { port: 5181 } })
let browser
try {
  await vite.listen()
  browser = await chromium.launch({ channel: 'msedge', headless: true })
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 } })
  page.setDefaultTimeout(6000)
  const example = capture.results[0]
  const data = buildReview(example.request, [...example.confirmed, ...example.unclear].map(row =>
    ({ ...row, suggestedStatus: example.confirmed.includes(row) ? 'confirmed' : 'unclear' })))
  let mode = 'busy'
  await page.route('**/api/review', async route => {
    if (mode === 'busy') return route.fulfill({ status: 429, json: { error: { code: 'REVIEW_BUSY' } } })
    if (mode === 'invalid') return route.fulfill({ status: 502, json: { error: { code: 'AI_INVALID_OUTPUT' } } })
    await new Promise(resolve => setTimeout(resolve, 500))
    return route.fulfill({ json: { status: 'ok', data } })
  })
  await page.goto('http://127.0.0.1:5181')
  await page.addScriptTag({ content: await readFile('node_modules/axe-core/axe.min.js', 'utf8') })
  const click = name => page.getByRole('button', { name, exact: true }).click()
  let violations = 0
  async function scan(label) {
    const issues = await page.evaluate(async () => {
      const report = await window.axe.run({ runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'] } })
      return report.violations.map(v => [v.id, v.nodes.slice(0, 3).map(n => n.target)])
    })
    console.log(label, JSON.stringify(issues))
    violations += issues.length
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  }
  await scan('empty')
  await page.keyboard.press('Tab')
  assert.equal(await page.evaluate(() => document.activeElement.innerText), 'How it works')
  await page.keyboard.press('Enter')
  await page.keyboard.press('Escape')
  await click('Bakery website')
  await click('Analyse request')
  await page.getByText(/capacity reached/).waitFor()
  assert.equal(await page.locator('.results').count(), 0)
  await page.waitForFunction(() => document.activeElement.classList.contains('primary'))
  await scan('error')
  mode = 'invalid'
  await click('Retry analysis')
  await page.getByText(/invalid review/).waitFor()
  assert.equal(await page.locator('.results').count(), 0)
  mode = 'success'
  await click('Retry analysis')
  await page.locator('.primary:disabled').waitFor()
  assert.equal(await page.locator('.results').count(), 0)
  await page.locator('.results').waitFor()
  await page.waitForFunction(() => document.activeElement.getAttribute('role') === 'region')
  await scan('review')
  await page.screenshot({ path: 'screenshots/audit-desktop.png', fullPage: true })
  await click('Questions')
  await scan('questions')
  if (process.argv.includes('--clipboard')) {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'http://127.0.0.1:5181' })
    await click('Copy questions')
    await page.getByText('Copied', { exact: true }).waitFor()
    const correct = await page.evaluate(async expected => (await navigator.clipboard.readText()).includes(expected),
      data.clarificationQuestions[0].text)
    assert(correct)
    console.log('Native Clipboard API round trip passed')
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await click('Draft brief')
  await scan('mobile draft')
  await page.screenshot({ path: 'screenshots/audit-mobile.png', fullPage: true })
  await click('Edit')
  await scan('mobile editor')
  await click('Checklist')
  await scan('mobile checklist')
  await page.setViewportSize({ width: 320, height: 800 })
  await scan('narrow checklist')
  assert.equal(violations, 0)
} finally {
  await browser?.close()
  await vite.close()
}
