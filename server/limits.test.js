import { expect, test, vi } from 'vitest'
import { once } from 'node:events'
import handler from '../api/[route].js'
import { limited } from './middleware/limits.js'
import { reviewService } from './services/review.js'

test('a pending slot stays occupied until the handler settles and releases on failure', async () => {
  const res = { set: vi.fn() }
  const pending = Promise.withResolvers()
  const run = limited(() => pending.promise, { concurrency: 1 })
  const first = run({}, res)
  await expect(run({}, res)).rejects.toMatchObject({ status: 429 })
  pending.reject(new Error('failure'))
  await expect(first).rejects.toThrow('failure')
  await expect(run({}, res)).rejects.toThrow('failure')
})

test('sliding window expires at 60 seconds', async () => {
  let time = 0
  const run = limited(async () => {}, { limit: 1, now: () => time })
  const res = { set: vi.fn() }
  await run({}, res)
  time = 59999
  await expect(run({}, res)).rejects.toMatchObject({ code: 'REVIEW_BUSY' })
  expect(res.set).toHaveBeenCalledWith('Retry-After', '1')
  time++
  await run({}, res)
})

test('function export serves both routes and rejects excess work before dispatch', async () => {
  const spy = vi.spyOn(reviewService, 'review').mockResolvedValue({})
  const server = handler.listen(0, '127.0.0.1')
  await once(server, 'listening')
  try {
    const url = 'http://127.0.0.1:' + server.address().port + '/api/'
    const post = () => fetch(url + 'review', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: '{"request":"synthetic"}' })
    for (let i = 0; i < 10; i++) expect((await post()).status).toBe(200)
    const response = await post()
    expect(response.status).toBe(429)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect((await response.json()).error.code).toBe('REVIEW_BUSY')
    expect(spy).toHaveBeenCalledTimes(10)
    expect((await fetch(url + 'health')).status).toBe(200)
  } finally {
    spy.mockRestore()
    await new Promise(resolve => server.close(resolve))
  }
})
