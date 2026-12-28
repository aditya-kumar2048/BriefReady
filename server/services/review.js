import { extract } from './extraction.js'

export const reviewService = {
  async review(originalRequest) {
    const { candidates } = await extract(originalRequest)
    return { stage: 'extraction', verified: false, originalRequest, candidates }
  },
}
