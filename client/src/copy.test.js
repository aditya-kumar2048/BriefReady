import { expect, test } from 'vitest'
import { categoryLabel, plainReason, priorityLabel, plural } from './copy'

test('plainReason simplifies known verifier notes and preserves originals', () => {
  const known = plainReason('Exact quote passed baseline checks.')
  expect(known.text).toMatch(/exact quote check/i)
  expect(known.raw).toBe('Exact quote passed baseline checks.')

  const custom = plainReason('Custom verifier detail.')
  expect(custom.text).toBe('Custom verifier detail.')
  expect(custom.raw).toBeNull()
})

test('categoryLabel translates technical keys into clear language', () => {
  expect(categoryLabel('exclusion', 'confirmed')).toBe('Out of scope')
  expect(categoryLabel('exclusion', 'unclear')).toBe('Possible exclusion')
  expect(categoryLabel('acceptance_criteria', 'missing')).toBe('Acceptance criteria')
  expect(categoryLabel('project_type', 'unclear')).toBe('Project type')
})

test('priorityLabel and plural return human-readable strings', () => {
  expect(priorityLabel('high')).toBe('Ask first')
  expect(priorityLabel('medium')).toBe('Worth confirming')
  expect(priorityLabel('low')).toBe('Optional')
  expect(plural(1, 'question')).toBe('question')
  expect(plural(3, 'question')).toBe('questions')
})

