import { reviewService } from '../services/review.js'

export function health(_req, res) {
  res.json({ status: 'ok', service: 'BriefReady' })
}

export async function review(req, res) {
  const data = await reviewService.review(req.body.request)
  res.json({ status: 'ok', data })
}
