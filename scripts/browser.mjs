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
  page.setDefaultTimeout(7000)
  const errors = []
  page.on('pageerror', e => errors.push(e.name + ': ' + e.message))

  // Isolate clipboard so checks never overwrite the developer's OS clipboard.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        async writeText(value) {
          if (window.deny) throw new Error('Denied')
          if (window.pause) await new Promise(resolve => { window.finish = resolve })
          window.clip = value
        },
      },
    })
  })

  const click = name => page.getByRole('button', { name, exact: true }).click()
  const goStage = name => page.locator('.stage-nav').getByRole('button', { name: new RegExp(name) }).click()
  const box = page.locator('#request')
  const checkWidth = async () => assert(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    `Horizontal overflow at width ${page.viewportSize()?.width}`,
  )
  const settle = () => page.evaluate(async () => {
    await document.fonts.ready
    const finite = document.getAnimations({ subtree: true }).filter(a => a.effect?.getComputedTiming()?.iterations !== Infinity)
    await Promise.all(finite.map(a => a.finished.catch(() => {})))
  })
  const shot = async name => {
    await settle()
    await page.waitForTimeout(120)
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
    const payload = structuredClone(fixture)
    const submittedText = route.request().postDataJSON().request
    payload.data.originalRequest = submittedText
    if (submittedText !== fixture.data.originalRequest) {
      payload.data.confirmed[0].evidence = submittedText
    }
    payload.data.rejected = [{
      id: 'test',
      category: 'scope',
      classification: 'rejected',
      statement: 'Invalid suggestion',
      reason: 'No match',
      humanReview: true,
    }]
    return route.fulfill({ json: payload })
  })

  await page.goto('http://127.0.0.1:5179')
  await page.locator('.stage-request').waitFor()

  if (!live) {
    await shot('stage1-request-desktop')
    await click('How it works')
    await page.getByRole('dialog').waitFor({ state: 'visible' })
    await page.keyboard.press('Escape')
    await page.getByRole('dialog').waitFor({ state: 'hidden' })

    // Locked stages before analysis
    for (const stage of ['Review', 'Clarify', 'Brief']) {
      assert.equal(await page.locator('.stage-nav').getByRole('button', { name: new RegExp(stage) }).isDisabled(), true)
    }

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
  await page.locator('.composer-submit').click()
  await page.locator('.stage-loading').waitFor()
  const response = await pending
  console.log('review HTTP', response.status())

  if (response.status() !== 200) {
    console.log((await response.json()).error?.code)
    process.exitCode = 1
  } else {
    const { data } = await response.json()
    await page.locator('.stage-review').waitFor()
    assert.equal(await page.locator('.source-text').first().textContent(), submitted)
    assert.equal(
      await page.locator('.review-findings .req-card').count(),
      data.confirmed.length + data.unclear.length + data.missing.length + data.rejected.length,
    )
    console.log('counts', data.confirmed.length, data.unclear.length, data.missing.length, data.rejected.length)
    await checkWidth()

    if (live) {
      assert.equal(calls, 1)
      await shot('live-review-desktop')
      await shot('review-desktop')

      // Stage 3: Clarify on genuine live response
      await goStage('Clarify')
      await page.locator('.stage-clarify').waitFor()
      await checkWidth()
      await shot('live-clarify-desktop')

      // Stage 4: Brief & Checklist on genuine live response
      await goStage('Brief')
      await page.locator('.stage-brief').waitFor()
      await checkWidth()
      await shot('live-brief-desktop')

      // Exercise editing, copying, checklist toggling & state preservation on genuine response
      const briefCard = page.locator('#brief-doc')
      const checkCard = page.locator('#checklist-panel')
      const hadBriefRows = (await briefCard.locator('.editor-row').count()) > 0
      if (hadBriefRows) {
        await briefCard.getByRole('button', { name: 'Edit', exact: true }).click()
        await briefCard.locator('.editor-row textarea').first().fill('Live edited brief note.')
        await briefCard.getByRole('button', { name: 'Done', exact: true }).click()
      }
      await checkCard.getByRole('button', { name: 'Add item' }).click()
      await checkCard.locator('.editor-row textarea').last().fill('Confirm delivery window with client')
      await checkCard.getByRole('button', { name: 'Done', exact: true }).click()
      await checkCard.getByRole('checkbox').last().check()
      const totalChecks = await checkCard.getByRole('checkbox').count()
      await checkCard.getByText(`1 of ${totalChecks} complete`).waitFor()

      await checkCard.getByRole('button', { name: 'Copy checklist' }).click()
      assert.match(await page.evaluate(() => window.clip), /Confirm delivery window with client/)
      await click('Copy complete review')
      const fullLive = await page.evaluate(() => window.clip)
      assert(fullLive.includes(submitted))
      assert(fullLive.includes('Confirm delivery window with client'))

      // Navigate across all four stages and confirm state persists without extra API calls
      await goStage('Request')
      await page.locator('.stage-request').waitFor()
      assert.equal(await box.inputValue(), submitted)
      await goStage('Review')
      await page.locator('.stage-review').waitFor()
      assert.equal(await page.locator('.source-text').first().textContent(), submitted)
      await goStage('Clarify')
      await page.locator('.stage-clarify').waitFor()
      await goStage('Brief')
      await page.locator('.stage-brief').waitFor()
      if (hadBriefRows) await briefCard.getByText('Live edited brief note.').waitFor()
      await checkCard.getByText('Confirm delivery window with client').waitFor()
      assert.equal(await checkCard.getByRole('checkbox').last().isChecked(), true)
      assert.equal(calls, 1)

      // Mobile live review capture
      await page.setViewportSize({ width: 390, height: 844 })
      await goStage('Review')
      await page.locator('.stage-review').waitFor()
      await checkWidth()
      await shot('live-review-mobile')
      await shot('review-mobile')
      console.log('Live four-stage workflow, editing, copying and state preservation passed (1 API call)')
    } else {
      assert.equal(calls, 4)
      await page.getByText('Invalid suggestion').waitFor()
      assert.equal(await page.locator('.quote-box blockquote script').count(), 0)
      await page.setViewportSize({ width: 390, height: 844 })
      await checkWidth()

      if (data.missing.length) {
        await page.locator('.filter-bar').getByRole('button', { name: new RegExp('Missing') }).click()
        assert.equal(await page.locator('.review-findings .req-card:not(.is-rejected)').count(), data.missing.length)
      }
      for (const stage of ['Clarify', 'Brief']) {
        await goStage(stage)
        await checkWidth()
        if (stage === 'Brief' && data.brief.exclusions.length) {
          await page.getByText('Explicit exclusions').waitFor()
        }
      }

      await goStage('Request')
      await box.fill('Changed')
      await page.locator('.context-banner.is-warning').waitFor()
      await goStage('Review')
      assert.equal(await page.locator('.source-text').first().textContent(), submitted)

      await page.reload()
      await page.locator('.stage-request').waitFor()
      await shot('stage1-request-mobile')
      await checkEditing(page, {
        click,
        goStage,
        shot,
        checkWidth,
        count: () => calls,
        fail: enabled => { mode = enabled ? 'error' : 'success' },
      })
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
