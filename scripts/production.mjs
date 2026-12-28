import assert from 'node:assert/strict'
import { once } from 'node:events'
import { chromium } from 'playwright-core'
import { liveCases } from '../audit/scenarios.js'

// With no URL this is an offline check of the built static files and the exported
// handler. A supplied public HTTPS origin uses the real deployed API and quota.
const hosted = process.argv[2]
let server, browser
try {
  let origin
  if (hosted) {
    const url = new URL(hosted)
    assert(url.protocol === 'https:' && url.pathname === '/' && !url.username && !url.password &&
      !url.search && !url.hash, 'Supply only the public HTTPS origin')
    origin = url.origin
  } else {
    delete process.env.GEMINI_API_KEY
    const { default: express } = await import('express')
    const { default: handler } = await import('../api/[route].js')
    const site = express()
    site.use(express.static('client/dist'))
    site.all('/api/:route', handler)
    server = site.listen(0, '127.0.0.1')
    await once(server, 'listening')
    origin = 'http://127.0.0.1:' + server.address().port
  }

  browser = await chromium.launch({ channel: 'msedge', headless: true })
  const page = await browser.newPage()
  page.setDefaultTimeout(10000)
  const home = await page.goto(origin)
  assert.equal(home.status(), 200)
  assert.equal(new URL(page.url()).origin, origin)
  await page.locator('#request').waitFor()
  const get = await page.request.get(origin + '/api/health')
  assert.equal(get.status(), 200)
  assert.equal((await get.json()).service, 'BriefReady')
  const invalid = await page.request.post(origin + '/api/review', { data: { request: ' ' } })
  assert.equal(invalid.status(), 400)
  assert.equal((await invalid.json()).error.code, 'INVALID_REQUEST')
  console.log('Homepage, health and review validation passed')

  const request = liveCases[1][0]
  const click = name => page.getByRole('button', { name, exact: true }).click()
  await page.locator('#request').fill(request)
  const response = page.waitForResponse(origin + '/api/review', { timeout: 70000 })
  await click('Analyse request')
  const res = await response
  const body = await res.json()
  console.log('Android review', res.status(), body.error?.code ?? body.data?.stage)
  if (!hosted) {
    assert.equal(res.status(), 501)
    assert.equal(body.error.code, 'REVIEW_NOT_CONFIGURED')
    await page.locator('#issue:not(:empty)').waitFor()
    console.log('Local production bundle used same-origin API. No provider call.')
  } else {
    assert.equal(res.status(), 200)
    const data = body.data
    assert.equal(data.originalRequest, request)
    assert.equal(data.stage, 'review')
    await page.locator('.stage-review').waitFor()
    const tasks = data.checklist.map(r => r.text).join(' ')
    const checks = {
      app: data.confirmed.some(r => /android/i.test(r.evidence)),
      conditional: data.unclear.some(r => /reminder/i.test(r.evidence)),
      excluded: data.brief.exclusions.some(r => /\bads\b/i.test(r.text)),
      safeTasks: !/reminder|\bads\b/i.test(tasks),
    }
    console.log('Android classifications', checks)
    await page.locator('.stage-nav').getByRole('button', { name: /Brief/ }).click()
    await page.locator('.stage-brief').waitFor()
    const checkCard = page.locator('#checklist-panel')
    await checkCard.getByRole('button', { name: 'Add item' }).click()
    const value = 'Check the release notes'
    await checkCard.locator('.editor-row textarea').last().fill(value)
    await checkCard.getByRole('button', { name: 'Done', exact: true }).click()
    await page.context().grantPermissions(['clipboard-write', 'clipboard-read'], { origin })
    await checkCard.getByRole('button', { name: 'Copy checklist' }).click()
    await checkCard.getByText('Copied', { exact: true }).waitFor()
    assert(await page.evaluate(v => navigator.clipboard.readText().then(t => t.includes(v)), value))
    console.log('Editing and native clipboard passed')
    assert(Object.values(checks).every(Boolean), 'Inspect the Android classification failures')
  }
} finally {
  await browser?.close()
  server?.close()
}
