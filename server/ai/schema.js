import { z } from 'zod'
import { ApiError } from '../middleware/errors.js'

const text = z.string()
const candidate = z.strictObject({
  category: z.enum(['project_type', 'objective', 'deliverable', 'scope', 'feature',
    'technical_constraint', 'budget', 'deadline', 'content', 'responsibility',
    'acceptance_criteria', 'exclusion']),
  statement: text,
  suggestedStatus: z.enum(['confirmed', 'unclear', 'missing']),
  evidence: text.nullable(),
  ambiguityReason: text.nullable(),
})

const output = z.strictObject({ candidates: z.array(candidate).max(50) })
export const responseSchema = z.toJSONSchema(output, { target: 'draft-7' })
delete responseSchema.$schema
// Keep the array cap local to avoid excessive Gemini constraint states.
delete responseSchema.properties.candidates.maxItems

// These cross-field constraints are checked locally regardless of provider support.
const validated = output.refine(({ candidates }) => candidates.every(item => {
  const { statement, evidence, ambiguityReason, suggestedStatus } = item
  const withinLimit = [statement, evidence, ambiguityReason].every(value =>
    value === null || value.length <= 1200)
  return withinLimit && statement.trim() &&
    (suggestedStatus === 'missing' ? evidence === null : evidence?.trim()) &&
    (suggestedStatus === 'unclear' ? ambiguityReason?.trim() : ambiguityReason === null)
}))

export function parseExtraction(raw) {
  if (typeof raw !== 'string' || !raw.trim()) {
    throw new ApiError(502, 'AI_EMPTY', 'No extraction was returned.')
  }
  if (Buffer.byteLength(raw) > 65536) {
    throw new ApiError(502, 'AI_TOO_LARGE', 'The extraction exceeded its size limit.')
  }
  try {
    return validated.parse(JSON.parse(raw))
  } catch {
    throw new ApiError(502, 'AI_INVALID_OUTPUT', 'The extraction did not match the required format.')
  }
}
