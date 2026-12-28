import express from 'express'
import { health, review } from '../controllers/api.js'
import { validateReview } from '../validators/review.js'
import { ApiError } from '../middleware/errors.js'

export const api = express.Router()

function requireJson(req, _res, next) {
  if (req.is('application/json') === false) {
    throw new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Send application/json.')
  }
  next()
}

api.get('/health', health)
api.post('/review', requireJson, express.json({ limit: '128kb', inflate: false, strict: false }), validateReview, review)
