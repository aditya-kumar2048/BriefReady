const messages = {
  REVIEW_BUSY: 'Review capacity reached. Wait a minute before trying again.',
  AI_RATE_LIMIT: 'The provider’s quota or rate limit was reached. Try again later.',
  AI_INVALID_OUTPUT: 'The provider returned an incomplete or invalid review. Try again before relying on any results.',
  AI_TIMEOUT: 'Analysis timed out. Try again or shorten the request.',
  AI_BLOCKED: 'The provider declined this request. Review the text before retrying.',
  AI_AUTH: 'Provider authentication failed. Check the server credentials.',
  AI_EMPTY: 'The provider returned an empty analysis. Try again.',
  REVIEW_NOT_CONFIGURED: 'Analysis is not configured. Set the server’s Gemini key.',
  AI_CONFIG_INVALID: 'The server’s AI settings need attention.',
  AI_MODEL_UNAVAILABLE: 'The configured model is unavailable.',
  INVALID_REQUEST: 'Enter a non-blank project request.',
}

export async function analyse(request) {
  let response
  try {
    response = await fetch('/api/review', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ request }), signal: AbortSignal.timeout(125000),
    })
  } catch (error) {
    throw new Error(error.name === 'TimeoutError' ? messages.AI_TIMEOUT : 'Connection failed. Check your network and the API server.')
  }
  const body = await response.json().catch(() => null)
  if (!response.ok) {
    if (response.status === 413) throw new Error('The request is too large. Shorten it and try again.')
    throw new Error(messages[body?.error?.code] || 'Analysis is unavailable. Please retry in a moment.')
  }
  const data = body?.data
  const lists = ['confirmed', 'unclear', 'missing', 'rejected', 'clarificationQuestions', 'checklist']
  if (data?.stage !== 'review' || data.originalRequest !== request || !data.brief ||
      !lists.every(key => Array.isArray(data[key]))) {
    throw new Error('The server returned an incomplete review. Please retry.')
  }
  return data
}
