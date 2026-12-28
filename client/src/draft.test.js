import { expect, test } from 'vitest'
import fixture from '../../review-example-offline.json'
import { createDraft, changed, formatReview, formatSection, origin } from './draft'

test('editing rows preserves the analysis, links and generated priorities', () => {
  const data = structuredClone(fixture.data)
  const draft = createDraft(data)
  draft.brief[0].text = 'Draft feature'
  draft.questions[0].text = 'Which version?'
  draft.checklist[0].text = 'Revised delivery'
  expect(draft.checklist[0].requirementId).toBe(data.checklist[0].requirementId)
  expect(draft.questions[0].priority).toBe(data.clarificationQuestions[0].priority)
  expect(draft.questions[0].requirementIds).toEqual(data.clarificationQuestions[0].requirementIds)
  draft.questions[0].requirementIds.pop()
  expect(data).toEqual(fixture.data)
})

test('completion and manual changes are independent of source status', () => {
  const { checklist } = createDraft(fixture.data)
  const checked = { ...checklist[0], done: true }
  expect(origin(checked, checklist)).toBe('')
  expect(changed([checked], checklist)).toBe(true)
  const manual = { key: 'new', text: 'Check layout', manual: true, done: false }
  expect(changed([manual], checklist)).toBe(true)
  const output = formatSection('checklist', [checked, manual], checklist)
  expect(output).toContain('[x] ' + checked.text)
  expect(output).toContain('[ ] Check layout [Manual]')
})

test('complete export preserves source, separates exclusions and omits unsupported quotes', () => {
  const data = structuredClone(fixture.data)
  data.rejected.push({ category: 'scope', statement: 'Extra scope', match: 'invalid', evidence: 'invented quote', reason: 'Invalid' })
  const original = createDraft(data)
  const draft = structuredClone(original)
  draft.brief[0].text = 'Changed draft'
  const text = formatReview(data, draft, original)
  expect(text).toContain(data.originalRequest)
  expect(text).toContain('Explicit exclusions')
  expect(text).toContain('Changed draft [Edited]')
  expect(text).toContain('Extra scope')
  expect(text).not.toContain('invented quote')
  expect(text).toContain('Evidence: "' + data.confirmed[0].evidence + '"')
})

test('removing all questions does not copy stale content', () => {
  const { questions } = createDraft(fixture.data)
  const output = formatSection('questions', [], questions)
  expect(output).toContain('manually modified')
  expect(output).not.toContain(questions[0].text)
})
