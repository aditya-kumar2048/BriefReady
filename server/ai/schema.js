import { channel } from 'node:diagnostics_channel'
import { z } from 'zod'
import { ApiError } from '../middleware/errors.js'

const fields = {
  confirmed: { evidence: 'string', ambiguityReason: 'null' },
  unclear: { evidence: 'string', ambiguityReason: 'string' },
  missing: { evidence: 'null', ambiguityReason: 'null' },
}
const candidate = z.strictObject({
  category: z.enum(['project_type', 'objective', 'deliverable', 'scope', 'feature',
    'technical_constraint', 'budget', 'deadline', 'content', 'responsibility',
    'acceptance_criteria', 'exclusion']),
  statement: z.string(),
  suggestedStatus: z.enum(Object.keys(fields)),
  evidence: z.string().nullable(),
  ambiguityReason: z.string().nullable(),
})

const output = z.strictObject({ candidates: z.array(candidate).max(50) })
export const responseSchema = z.toJSONSchema(output, { target: 'draft-7' })
delete responseSchema.$schema
// Array cap and nonblank/length checks stay local due to Gemini schema limits.
const list = responseSchema.properties.candidates
delete list.maxItems
const base = list.items
list.items = {
  anyOf: Object.entries(fields).map(([status, types]) => ({
    ...base,
    properties: {
      ...base.properties,
      suggestedStatus: { type: 'string', enum: [status] },
      evidence: { type: types.evidence },
      ambiguityReason: { type: types.ambiguityReason },
    },
  })),
}

// Keep diagnostics private. Never forward parser messages, issue payloads or values.
const invalidOutput = channel('briefready.extraction.invalid')
const validated = output.superRefine(({ candidates }, ctx) => {
  candidates.forEach((item, index) => {
    const issue = (field, rule) => ctx.addIssue({
      code: 'custom', path: ['candidates', index, field], params: { rule },
    })
    for (const field of ['statement', 'evidence', 'ambiguityReason']) {
      const value = item[field]
      if (value !== null && value.length > 1200) issue(field, 'max_length')
      const mustBeNull = fields[item.suggestedStatus][field] === 'null'
      if (mustBeNull && value !== null) issue(field, 'expected_null')
      if (!mustBeNull && !value?.trim()) issue(field, 'required_nonblank')
    }
  })
})

function invalid(stage, issues = []) {
  invalidOutput.publish({
    stage,
    issues: issues.slice(0, 10).map(({ path, code, params }) => ({
      path: path.filter(p => typeof p === 'number' || p === 'candidates' || Object.hasOwn(candidate.shape, p)),
      code, rule: params?.rule,
    })),
  })
  const error = new ApiError(502, 'AI_INVALID_OUTPUT', 'The extraction did not match the required format.')
  error.retry = 'regenerate'
  throw error
}

export function parseExtraction(raw) {
  if (typeof raw !== 'string' || !raw.trim()) {
    throw new ApiError(502, 'AI_EMPTY', 'No extraction was returned.')
  }
  if (Buffer.byteLength(raw) > 65536) {
    throw new ApiError(502, 'AI_TOO_LARGE', 'The extraction exceeded its size limit.')
  }
  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch {
    return invalid('json')
  }
  const result = validated.safeParse(parsed)
  if (!result.success) return invalid('zod', result.error.issues)
  return result.data
}
