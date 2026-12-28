import { geminiProvider } from '../ai/gemini.js'
import { instruction } from '../ai/prompt.js'
import { responseSchema, parseExtraction } from '../ai/schema.js'
import { ApiError } from '../middleware/errors.js'

function configure(env) {
  const model = env.GEMINI_MODEL ?? 'gemini-3.1-flash-lite'
  const timeout = Number(env.AI_TIMEOUT_MS ?? 30000)
  if ((env.AI_PROVIDER ?? 'gemini') !== 'gemini' || !/^gemini-[\w.-]+$/.test(model) ||
      !Number.isInteger(timeout) || timeout < 100 || timeout > 120000) {
    throw new ApiError(503, 'AI_CONFIG_INVALID', 'Check the server AI settings.')
  }
  if (!env.GEMINI_API_KEY?.trim()) {
    throw new ApiError(501, 'REVIEW_NOT_CONFIGURED', 'The review engine is not configured.')
  }
  return { timeout, provider: geminiProvider(env.GEMINI_API_KEY, model) }
}

export async function extract(input) {
  const { provider, timeout } = configure(process.env)
  const controller = new AbortController()
  let timer
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => {
      reject(new ApiError(504, 'AI_TIMEOUT', 'Extraction timed out.'))
      controller.abort()
    }, timeout)
  })
  try {
    const generation = provider.generate({
      input, instruction, schema: responseSchema, signal: controller.signal,
    })
    return parseExtraction(await Promise.race([generation, deadline]))
  } finally {
    clearTimeout(timer)
  }
}
