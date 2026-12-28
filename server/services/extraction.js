import { setTimeout as delay } from 'node:timers/promises'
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
    const signal = controller.signal
    const run = async system => {
      signal.throwIfAborted()
      const raw = await provider.generate({ input, instruction: system, schema: responseSchema, signal })
      return parseExtraction(raw)
    }
    // A transient failure and a format failure share a single retry and deadline.
    try {
      return await Promise.race([run(instruction), deadline])
    } catch (error) {
      if (!error.retry || signal.aborted) throw error
      let system = instruction
      if (error.retry === 'transient') {
        await Promise.race([delay(250, undefined, { signal }), deadline])
      } else {
        system += '\nGenerate a fresh JSON object. Check each status, quotation and null field before returning it.'
      }
      return await Promise.race([run(system), deadline])
    }
  } finally {
    clearTimeout(timer)
  }
}
