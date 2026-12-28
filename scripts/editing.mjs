import assert from 'node:assert/strict'

export async function checkEditing(page, { click, goStage, shot, checkWidth, count, fail }) {
  await page.setViewportSize({ width: 1366, height: 900 })
  const text = () => page.evaluate(() => window.clip)
  const input = page.locator('#request')
  const briefCard = page.locator('#brief-doc')
  const checkCard = page.locator('#checklist-panel')
  const clarifyCard = page.locator('.editor-card.is-questions')
  const approve = (yes = true) => page.once('dialog', dialog => yes ? dialog.accept() : dialog.dismiss())
  const restore = async card => {
    approve()
    await card.getByRole('button', { name: 'Restore', exact: true }).click()
    assert(await card.locator('.editor-title-wrap h2').evaluate(node => node === document.activeElement))
    assert.equal(await card.locator('.edit-banner').count(), 0)
  }

  await click('Bakery website')
  await click('Analyse request')
  await page.locator('.stage-review').waitFor()
  const initial = count()
  const source = await page.locator('.source-text').first().textContent()
  const review = await page.locator('.review-findings .req-card').allTextContents()

  // Capture clean offline desktop Stage 2 screenshot
  await shot('stage2-review-desktop')

  // Stage 4: Edit brief & test async copy delay
  await goStage('Brief')
  await page.locator('.stage-brief').waitFor()
  const editBrief = briefCard.getByRole('button', { name: 'Edit', exact: true })
  await editBrief.focus()
  await page.keyboard.press('Enter')
  const briefFields = briefCard.locator('.editor-row textarea')
  const original = await briefFields.first().inputValue()
  await briefFields.first().fill('Deliver a contact form with email notifications.')
  await briefFields.last().fill('Ask about hosting costs')
  await briefCard.getByRole('button', { name: 'Done', exact: true }).click()

  await page.evaluate(() => { window.pause = true })
  await briefCard.getByRole('button', { name: 'Copy brief' }).click()
  await briefCard.getByText('Copying…', { exact: true }).waitFor()
  assert.equal(await briefCard.getByText('Copied', { exact: true }).count(), 0)
  await page.evaluate(() => { window.pause = false; window.finish() })
  await briefCard.getByText('Copied', { exact: true }).waitFor()
  assert.match(await text(), /email notifications/)
  assert.match(await text(), /hosting costs/)

  // Stage 3: Clarify questions editing, add, remove, focus, copy
  await goStage('Clarify')
  await page.locator('.stage-clarify').waitFor()
  await shot('stage3-clarify-desktop')
  await clarifyCard.getByRole('button', { name: 'Edit', exact: true }).click()
  const qFields = clarifyCard.locator('.editor-row textarea')
  await qFields.first().fill('Which pages do you need at launch?')
  await clarifyCard.getByRole('button', { name: 'Add question' }).click()
  await qFields.last().fill('Who signs off?')
  await clarifyCard.getByRole('button', { name: 'Add question' }).click()
  await qFields.last().fill('Remove me')
  await clarifyCard.locator('.icon-btn.is-danger').last().click()
  assert(await clarifyCard.locator('.editor-title-wrap h2').evaluate(node => node === document.activeElement))
  await clarifyCard.getByRole('button', { name: 'Done', exact: true }).click()
  await clarifyCard.getByRole('button', { name: 'Copy questions' }).click()
  assert.match(await text(), /Who signs off/)
  assert.match(await text(), /pages do you need/)
  assert.doesNotMatch(await text(), /Remove me/)

  // Stage 4: Checklist completion, edit, add, remove, copy & screenshots
  await goStage('Brief')
  await page.locator('.stage-brief').waitFor()
  await checkCard.getByRole('checkbox').first().check()
  await checkCard.getByRole('button', { name: 'Edit', exact: true }).click()
  const cFields = checkCard.locator('.editor-row textarea')
  await cFields.first().fill('Build and test the contact form')
  await checkCard.getByRole('button', { name: 'Add item' }).click()
  await cFields.last().fill('Review the layout with the client')
  await checkCard.getByRole('button', { name: 'Add item' }).click()
  await cFields.last().fill('Remove me')
  await checkCard.locator('.icon-btn.is-danger').last().click()
  assert(await checkCard.locator('.editor-title-wrap h2').evaluate(node => node === document.activeElement))
  await checkCard.getByRole('button', { name: 'Done', exact: true }).click()
  await checkCard.getByText('1 of 2 complete').waitFor()
  await checkCard.locator('.row-origin', { hasText: 'Manual' }).waitFor()
  await checkCard.locator('.row-origin', { hasText: 'Edited' }).waitFor()
  await shot('editing-desktop')
  await checkCard.getByRole('button', { name: 'Copy checklist' }).click()
  assert.match(await text(), /\[x\] Build and test/)
  assert.match(await text(), /\[ \] Review the layout/)

  // Verify Requirements immutability & complete review export
  await goStage('Review')
  await page.locator('.stage-review').waitFor()
  assert.deepEqual(await page.locator('.review-findings .req-card').allTextContents(), review)
  assert.equal(await page.locator('.source-text').first().textContent(), source)
  await click('Copy complete review')
  const full = await text()
  for (const part of [
    source, 'Evidence:', 'Rejected candidates', 'Explicit exclusions', 'manually modified',
    'Who signs off', 'hosting costs', '[x] Build and test',
  ]) assert(full.includes(part), part)

  // Mobile offline screenshots & overflow/fallback checks
  await page.setViewportSize({ width: 390, height: 844 })
  await shot('stage2-review-mobile')
  await goStage('Clarify')
  await page.locator('.stage-clarify').waitFor()
  await shot('stage3-clarify-mobile')
  await goStage('Brief')
  await page.locator('.stage-brief').waitFor()
  await shot('stage4-brief-mobile')

  await checkCard.getByRole('button', { name: 'Edit', exact: true }).click()
  await checkCard.getByText('Copied', { exact: true }).waitFor({ state: 'hidden' })
  await shot('editing-mobile')
  await checkCard.locator('.editor-row textarea').last().fill('long'.repeat(2000))
  await checkWidth()
  await checkCard.getByRole('button', { name: 'Done', exact: true }).click()
  await checkWidth()

  // Blocked clipboard manual-copy dialog fallback
  await page.evaluate(() => { window.deny = true })
  await checkCard.getByRole('button', { name: 'Copy checklist' }).click()
  const manual = page.getByRole('textbox', { name: 'Text to copy' })
  await manual.waitFor()
  assert((await manual.inputValue()).includes('long'.repeat(2000)))
  assert.equal(await checkCard.getByText('Copied', { exact: true }).count(), 0)
  await page.keyboard.press('Escape')

  // Restore all three sections without extra API calls
  await restore(checkCard)
  await checkCard.getByText('0 of 1 complete').waitFor()
  await restore(briefCard)
  await briefCard.getByRole('button', { name: 'Edit', exact: true }).click()
  assert.equal(await briefCard.locator('.editor-row textarea').first().inputValue(), original)
  await briefCard.getByRole('button', { name: 'Done', exact: true }).click()

  await goStage('Clarify')
  await clarifyCard.getByText('Who signs off?').waitFor()
  await restore(clarifyCard)
  assert.equal(await clarifyCard.getByText('Who signs off?').count(), 0)
  assert.equal(count(), initial)

  // Dirty edit guard on re-analysis & failure recovery
  await goStage('Brief')
  await briefCard.getByRole('button', { name: 'Edit', exact: true }).click()
  await briefCard.locator('.editor-row textarea').first().fill('Keep until successful')
  await briefCard.getByRole('button', { name: 'Done', exact: true }).click()

  await goStage('Request')
  await input.fill('Different project')
  approve(false)
  await click('Analyse request')
  assert.equal(count(), initial)

  fail(true)
  approve()
  await click('Analyse request')
  await page.getByText(/quota/).waitFor()
  await goStage('Brief')
  await briefCard.getByText('Keep until successful').waitFor()

  fail(false)
  await goStage('Request')
  approve()
  await click('Retry analysis')
  await page.locator('.stage-review').waitFor()
  assert.equal(await page.locator('.source-text').first().textContent(), 'Different project')
  await goStage('Brief')
  assert.equal(await briefCard.getByText('Keep until successful').count(), 0)
  assert.equal(await briefCard.locator('.edit-banner').count(), 0)

  // Clean unedited desktop Stage 4 screenshot on fresh review
  await page.setViewportSize({ width: 1366, height: 900 })
  await shot('stage4-brief-desktop')
  console.log('Editing, clipboard, reset and review replacement checks passed')
}
