import { once } from 'node:events'
import { expect, test } from 'vitest'
import { app } from './app.js'

test('health endpoint identifies the running API', async () => {
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/health`)
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ status: 'ok', service: 'BriefReady' })
  } finally {
    await new Promise(resolve => server.close(resolve))
  }
})
