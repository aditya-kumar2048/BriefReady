import { once } from 'node:events'
import { afterAll, afterEach, beforeAll, expect, test, vi } from 'vitest'
import { app } from './app.js'
import { reviewService } from './services/review.js'
import { maxLength } from './validators/review.js'

vi.hoisted(() => {
  vi.stubEnv('MAX_REQUEST_LENGTH', undefined)
  vi.stubEnv('GEMINI_API_KEY', undefined)
  vi.stubEnv('AI_PROVIDER', undefined)
  vi.stubEnv('GEMINI_MODEL', undefined)
  vi.stubEnv('AI_TIMEOUT_MS', undefined)
})

test('defaults to 10000 characters', () => expect(maxLength).toBe(10000))

let server, base
beforeAll(async () => {
  server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  base = `http://127.0.0.1:${server.address().port}`
})
afterEach(() => vi.restoreAllMocks())
afterAll(() => new Promise(resolve => server.close(resolve)))

function post(body, type = 'application/json') {
  return fetch(base + '/api/review', {
    method: 'POST', headers: { 'Content-Type': type }, body,
  })
}

async function check(response, status, code) {
  expect(response.status).toBe(status)
  expect(await response.json()).toEqual({
    status: 'error', error: { code, message: expect.any(String) },
  })
}

test('passes the exact decoded text to the unconfigured service', async () => {
  const spy = vi.spyOn(reviewService, 'review')
  const request = '  Site\r\n\t"e\u0301" \u{1F680}  '
  await check(await post(JSON.stringify({ request })), 501, 'REVIEW_NOT_CONFIGURED')
  expect(spy).toHaveBeenCalledWith(request)
})

test.each([
  ['missing', {}], ['extra', { request: 'a', extra: 1 }],
  ['empty', { request: '' }], ['blank', { request: ' \r\n\t' }],
  ['number', { request: 123 }], ['null', { request: null }],
  ['boolean', { request: false }], ['array', { request: [] }],
  ['object', { request: {} }], ['wrong root', 'request'],
])('rejects %s before calling the service', async (_label, body) => {
  const spy = vi.spyOn(reviewService, 'review')
  await check(await post(JSON.stringify(body)), 400, 'INVALID_REQUEST')
  expect(spy).not.toHaveBeenCalled()
})

test('accepts the exact Unicode limit', async () => {
  const request = '\u{1F680}'.repeat(maxLength)
  await check(await post(JSON.stringify({ request })), 501, 'REVIEW_NOT_CONFIGURED')
})

test('rejects one extra character including trailing space', async () => {
  const request = 'a'.repeat(maxLength) + ' '
  await check(await post(JSON.stringify({ request })), 413, 'REQUEST_TOO_LONG')
})

test('limits the entire body before validation', async () => {
  await check(await post(' '.repeat(128 * 1024) + '{}'), 413, 'BODY_TOO_LARGE')
})

test('rejects empty bodies', async () => {
  await check(await post(''), 400, 'INVALID_REQUEST')
})

test('malformed JSON does not leak submitted content', async () => {
  const response = await post('{"request":"private"')
  expect(await response.clone().text()).not.toContain('private')
  await check(response, 400, 'INVALID_JSON')
})

test('rejects plain text', async () => {
  await check(await post('hello', 'text/plain'), 415, 'UNSUPPORTED_MEDIA_TYPE')
})

test('returns JSON for unknown routes', async () => {
  await check(await fetch(base + '/api/unknown'), 404, 'NOT_FOUND')
})

test('unexpected service errors are redacted', async () => {
  vi.spyOn(reviewService, 'review').mockRejectedValueOnce(new Error('private'))
  const response = await post('{"request":"example"}')
  expect(await response.clone().text()).not.toContain('private')
  await check(response, 500, 'INTERNAL_ERROR')
})
