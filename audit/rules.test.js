import { expect, test } from 'vitest'
import { cases, evaluate } from './scenarios.js'
import { buildReview } from '../server/services/review.js'

test.each(cases)('synthetic case %# expects $expected', ({ source, candidates, expected }) => {
  const review = buildReview(source, candidates)
  expect(evaluate(review, expected)).toBe(expected)
  for (const row of review.confirmed) {
    expect(row.offsets.length).toBeGreaterThan(0)
    for (const { start, end } of row.offsets) expect(source.slice(start, end)).toBe(row.evidence)
  }
  for (const task of review.checklist) {
    expect(review.confirmed.some(r => r.id === task.requirementId && r.category !== 'exclusion')).toBe(true)
  }
  if (['unclear', 'rejected', 'conflict', 'exclusion'].includes(expected)) expect(review.checklist).toEqual([])
  const questions = review.clarificationQuestions
  expect(new Set(questions.map(q => q.text)).size).toBe(questions.length)
  for (const row of [...review.unclear, ...review.missing]) {
    expect(questions.some(q => q.requirementIds.includes(row.id))).toBe(true)
  }
})

test.each(['May add login', 'We may need 4 posters', 'Don\u2019t add tracking', 'Do not add tracking'])(
  'holds qualified fragments in %s', source => {
    const evidence = source.split(' ').at(-1)
    const review = buildReview(source, [{ category: 'feature', evidence, statement: evidence, suggestedStatus: 'confirmed' }])
    expect(review.unclear).toHaveLength(1)
  })

test('website language cannot turn a general site into a homepage commitment', () => {
  const evidence = 'Build a bakery website'
  const r = buildReview(evidence, [{ category: 'project_type', evidence, statement: 'Bakery homepage website', suggestedStatus: 'confirmed' }])
  expect(r.confirmed).toEqual([])
})

test('live poster wording without a final period preserves exact values and evidence', () => {
  for (const [statement, category] of [['Design 3 posters','deliverable'], ['Budget INR 25000','budget'], ['Due May 12, 2027','deadline']]) {
    const evidence = statement + '.'
    const r = buildReview(evidence, [{ statement, evidence, category, suggestedStatus: 'confirmed' }])
    expect(r.confirmed[0].evidence).toBe(evidence)
    expect(buildReview(statement, [{ statement, evidence, category, suggestedStatus: 'confirmed' }]).rejected).toHaveLength(1)
  }
})

test.each(['1000', '10.50', '10,000'])('a quote cannot cut the value %s to 10', source => {
  const r = buildReview(source, [{ statement: '10', evidence: '10', category: 'budget', suggestedStatus: 'confirmed' }])
  expect(r.unclear).toHaveLength(1)
})

test('an explicit work order classified as project type remains a single linked task', () => {
  const order = { category: 'project_type', evidence: 'Design 3 posters.', statement: 'Design 3 posters', suggestedStatus: 'confirmed' }
  const review = buildReview(order.evidence, [order, { ...order, category: 'deliverable' }])
  expect(review.checklist).toEqual([{ requirementId: review.confirmed[0].id, text: order.evidence, done: false }])
  expect(buildReview('Design 3 posters.', [order]).checklist).toHaveLength(1)
  expect(buildReview('Posters', [{ ...order, statement: 'Posters', evidence: 'Posters' }]).checklist).toEqual([])
  expect(buildReview('Maybe design 3 posters.', [{ ...order, evidence: 'design 3 posters.' }]).checklist).toEqual([])
})

const salonSource = 'i want a website for my salon can u make it some stylish and best but its urgent\n'
const site = { category: 'project_type', evidence: 'i want a website for my salon',
  suggestedStatus: 'confirmed', ambiguityReason: null, statement: 'Salon website' }

test.each(['Salon website', 'Website for my salon'])('separates the stated project from the following style question (%s)', statement => {
  const result = buildReview(salonSource, [
    { ...site, statement },
    { ...site, category: 'feature', statement: 'stylish', evidence: 'stylish' },
    { ...site, category: 'deadline', statement: 'urgent', evidence: 'urgent' },
  ])
  expect(result.confirmed.map(r => r.evidence)).toEqual([site.evidence])
  expect(result.unclear).toHaveLength(2)
  expect(result.brief.overview[0].text).toBe(site.evidence)
  expect(result.checklist).toEqual([])
  expect(result.originalRequest).toBe(salonSource)
})

test.each([
  ['maybe ' + salonSource, site],
  [salonSource.trim() + ' if budget allows', site],
  [salonSource, { ...site, statement: 'Salon booking website' }],
  [salonSource, { ...site, statement: 'Only a salon website' }],
  [salonSource, { ...site, suggestedStatus: 'unclear', ambiguityReason: 'Check scope' }],
  [salonSource, { ...site, evidence: 'I want a website for my salon' }],
])('salon wording still requires exact, definite, supported evidence %#', (source, candidate) => {
  expect(buildReview(source, [candidate]).confirmed).toEqual([])
})
