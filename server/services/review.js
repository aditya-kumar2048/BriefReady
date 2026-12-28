import { ApiError } from '../middleware/errors.js'

export const reviewService = {
  // Future extraction and evidence checks must share this exact string.
  async review(originalRequest) {
    throw new ApiError(501, 'REVIEW_NOT_CONFIGURED', 'The review engine is not configured.')
  },
}
