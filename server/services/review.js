import { extract } from './extraction.js'
import { classify } from '../review/classify.js'
import { missingDecisions, questions } from '../review/decisions.js'
import { draft } from '../review/brief.js'

export function buildReview(originalRequest, candidates) {
  const rows = classify(originalRequest, candidates)
  const confirmed = rows.filter(row => row.classification === 'confirmed')
  const unclear = rows.filter(row => row.classification === 'unclear')
  const rejected = rows.filter(row => row.classification === 'rejected')
  const missing = missingDecisions(originalRequest, rows, candidates)
  const unresolved = [...unclear, ...missing]
  const clarificationQuestions = questions(unresolved)
  return {
    stage: 'review', originalRequest, confirmed, unclear, missing, rejected, clarificationQuestions,
    ...draft(confirmed, unresolved, clarificationQuestions),
    processing: { completed: true, extractedCount: candidates.length, evidenceCheck: 'exact',
      offsets: 'UTF-16 [start,end)', humanApproved: false, semanticAccuracyGuaranteed: false },
  }
}

export const reviewService = {
  async review(originalRequest) {
    const { candidates } = await extract(originalRequest)
    return buildReview(originalRequest, candidates)
  },
}
