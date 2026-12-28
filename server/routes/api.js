import express from 'express'
import { health, review } from '../controllers/api.js'
import { validateReview } from '../validators/review.js'
import { ApiError } from '../middleware/errors.js'
import { limited } from '../middleware/limits.js'

function requireJson(req, res, next) {
  res.set('Cache-Control', 'no-store')
  if (req.is('application/json') === false) {
    throw new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Send application/json.')
  }
  next()
}

export function createApi() {
  const api = express.Router()
  api.get('/health', health)
  api.post('/review', requireJson, express.json({ limit: '128kb', inflate: false, strict: false }),
    validateReview, limited(review))
  return api
}
