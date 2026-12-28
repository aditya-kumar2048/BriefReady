import { setTimeout as delay } from 'node:timers/promises'
import { GoogleGenAI } from '@google/genai'
import { ApiError } from '../middleware/errors.js'

function providerError(error) {
  const status = error?.status
  if (status === 401 || status === 403 ||
      (status === 400 && /API_KEY_INVALID|API key not valid/i.test(error.message))) {
    return new ApiError(502, 'AI_AUTH', 'Provider authentication failed.')
  }
  if (status === 429) return new ApiError(429, 'AI_RATE_LIMIT', 'Provider quota or rate limit reached.')
  if (status === 404) return new ApiError(503, 'AI_MODEL_UNAVAILABLE', 'Configured model unavailable.')
  if (status === 504 || status === 408) return new ApiError(504, 'AI_TIMEOUT', 'Extraction timed out.')
  return new ApiError(502, 'AI_PROVIDER_ERROR', 'Provider request failed.')
}

export function geminiProvider(apiKey, model) {
  const client = new GoogleGenAI({
    apiKey, vertexai: false,
    httpOptions: {
      baseUrl: 'https://generativelanguage.googleapis.com',
      retryOptions: { attempts: 1 },
    },
  })
  return {
    async generate({ input, instruction, schema, signal }) {
      let result
      const params = {
        model,
        contents: [{ role: 'user', parts: [{ text: input }] }],
        config: {
          systemInstruction: instruction, responseMimeType: 'application/json',
          responseJsonSchema: schema, maxOutputTokens: 8192, abortSignal: signal,
        },
      }
      try {
        try {
          result = await client.models.generateContent(params)
        } catch (error) {
          if (![502, 503].includes(error.status)) throw error
          await delay(250, undefined, { signal })
          result = await client.models.generateContent(params)
        }
      } catch (error) {
        throw providerError(error)
      }
      const answer = result?.candidates?.[0]
      if (result?.promptFeedback?.blockReason ||
          ['SAFETY', 'BLOCKLIST', 'PROHIBITED_CONTENT', 'RECITATION', 'SPII'].includes(answer?.finishReason)) {
        throw new ApiError(422, 'AI_BLOCKED', 'The provider declined this request.')
      }
      if (answer?.finishReason === 'MAX_TOKENS') {
        throw new ApiError(502, 'AI_TRUNCATED', 'The extraction was cut short.')
      }
      if (!answer) return ''
      if (answer.finishReason !== 'STOP') {
        throw new ApiError(502, 'AI_INVALID_OUTPUT', 'Incomplete extraction.')
      }
      return answer.content?.parts?.filter(part => !part.thought).map(part => part.text).join('')
    },
  }
}
