import { expect, test } from 'vitest'
import { locate } from './evidence.js'
import { buildReview } from '../services/review.js'

function item(evidence, statement = evidence, category = 'feature') {
  return { evidence, statement, category, suggestedStatus: 'confirmed', ambiguityReason: null }
}

test('UTF-16 positions preserve whitespace, emoji and repeated matches', () => {
  const source = '🚀 x  x '
  expect(locate(source, ' x ')).toEqual({ match: 'exact', offsets: [{ start: 2, end: 5 }, { start: 5, end: 8 }] })
  expect(locate('aaa', 'aa').offsets).toHaveLength(2)
  expect(locate('x', null).match).toBe('absent')
})

test.each(['Login', 'login.', ' login', 'login ', 'invented'])('rejects inexact %s', quote => {
  const result = buildReview('login', [item(quote)])
  expect(result.rejected[0]).toMatchObject({ evidence: null, match: 'invalid', offsets: [] })
  expect(result.checklist).toEqual([])
})

// Observed in the genuine Phase 3.1 Gemini response. This fixture runs offline.
test('bakery homepage quote does not justify exclusive scope', () => {
  const source = 'Build a bakery homepage ASAP. No checkout.'
  const result = buildReview(source, [
    item('Build a bakery homepage', 'The project consists only of a homepage', 'scope'),
    item('ASAP', 'Completion is required ASAP', 'deadline'),
    item('No checkout.', 'No checkout functionality', 'exclusion'),
  ])
  expect(result.unclear[0]).toMatchObject({ match: 'exact', humanReview: true })
  expect(result.brief.scope).toEqual([])
  expect(result.brief.exclusions[0].text).toBe('No checkout.')
  expect(result.checklist).toEqual([])
  expect(locate(source, 'Build a bakery homepage.').match).toBe('invalid')
})

test.each([
  ['Build pages', 'Build all pages'], ['Use hosting', 'Use AWS hosting'],
  ['Budget $10', 'Budget $100'], ['Due May 2', 'Due May 3'],
  ['Build pages', 'Build 3 pages'], ['Homepage', 'Exclusively homepage'],
  ['modern site'], ['simple site'], ['user-friendly'], ['quickly'], ['ASAP'],
  ['Maybe chat'], ['Could include chat'], ['Chat if budget allows'], ['Nice to have chat'],
  ['No checkout', 'Checkout'],
])('holds ambiguous or unsupported %s', (quote, statement) => {
  const result = buildReview(quote, [item(quote, statement)])
  expect(result.unclear).toHaveLength(1)
  expect(result.checklist).toEqual([])
})

test.each(['No checkout.', 'Maybe checkout.', 'Add checkout if budget allows.'])('checks omitted context in %s', source => {
  expect(buildReview(source, [item('checkout')]).confirmed).toEqual([])
})

test('conflicting instructions remain separate', () => {
  const result = buildReview('Add chat. No chat.', [item('Add chat'), item('No chat')])
  expect(result.unclear).toHaveLength(2)
  expect(result.confirmed).toEqual([])
})

test('only supported positive commitments enter the editable checklist', () => {
  const list = [item('Add search'), item('Add search'), item('No checkout'), item('Maybe chat'), item('fake')]
  const source = 'Add search. No checkout. Maybe chat.'
  const result = buildReview(source, list)
  expect(result.confirmed).toHaveLength(2)
  expect(result.checklist).toEqual([{ requirementId: result.confirmed[0].id, text: 'Add search', done: false }])
  expect(result.brief.exclusions[0].text).toBe('No checkout')
  expect(buildReview(source, list.reverse()).checklist).toEqual(result.checklist)
  expect(result.brief.unresolved.every(x => x.text === 'To be confirmed')).toBe(true)
})

test('contextual questions merge duplicates, link IDs and sort priorities', () => {
  const source = 'Build a website. Optional chat. Modern look.'
  const result = buildReview(source, [item('Optional chat'), item('Optional chat', 'Chat'), item('Modern look'),
    { ...item(null, 'Budget unknown', 'budget'), suggestedStatus: 'missing' }])
  const q = result.clarificationQuestions
  expect(q[0].priority).toBe('high')
  expect(q.some(x => x.priority === 'medium')).toBe(true)
  expect(q.at(-1).priority).toBe('low')
  expect(q.at(-1).requirementIds).toHaveLength(2)
  expect(new Set(q.map(x => x.text)).size).toBe(q.length)
  expect(result.missing.filter(x => x.category === 'budget')).toHaveLength(1)
  expect(result.missing.some(x => x.category === 'content')).toBe(true)
  expect(buildReview('Design a logo', []).missing.some(x => x.category === 'feature')).toBe(false)
  expect(buildReview('Hello', []).missing).toEqual([])
})

test('an unclear duplicate cannot be promoted by a second suggestion', () => {
  const candidate = item('Add login')
  const uncertain = { ...candidate, suggestedStatus: 'unclear', ambiguityReason: 'Check scope.' }
  expect(buildReview('Add login', [uncertain, candidate]).confirmed).toEqual([])
})

test('different dates require clarification', () => {
  const result = buildReview('Due May 2. Due May 3.', [
    item('Due May 2', 'Due May 2', 'deadline'), item('Due May 3', 'Due May 3', 'deadline'),
  ])
  expect(result.unclear).toHaveLength(2)
  expect(result.brief.deadlines).toEqual([])
})

test('a separate exclusion cannot qualify the preceding feature (Phase 4 live observation)', () => {
  const result = buildReview('Add a contact form. No checkout.', [
    item('Add a contact form.', 'Contact form'), item('No checkout.', 'No checkout functionality', 'exclusion'),
  ])
  expect(result.checklist.map(x => x.text)).toEqual(['Add a contact form.'])
  expect(result.brief.exclusions.map(x => x.text)).toEqual(['No checkout.'])
})
