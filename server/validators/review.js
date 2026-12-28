import { z } from 'zod'
import { ApiError } from '../middleware/errors.js'

export const maxLength = Number(process.env.MAX_REQUEST_LENGTH ?? 10000)
if (!Number.isSafeInteger(maxLength) || maxLength < 1) {
  throw new Error('MAX_REQUEST_LENGTH must be a positive safe integer')
}

const schema = z.strictObject({
  request: z.string().regex(/\S/u),
})

export function validateReview(req, _res, next) {
  const result = schema.safeParse(req.body)
  if (!result.success) {
    throw new ApiError(400, 'INVALID_REQUEST', 'Provide only a non-blank string field named request.')
  }
  // Count Unicode code points so a single astral character counts once.
  if (Array.from(result.data.request).length > maxLength) {
    throw new ApiError(413, 'REQUEST_TOO_LONG', `Maximum request length is ${maxLength} characters.`)
  }
  next()
}
