import express from 'express'
import { createApi } from './routes/api.js'
import { notFound, handleError } from './middleware/errors.js'

export function createApp() {
  const app = express()
  app.disable('x-powered-by')
  app.use('/api', createApi())
  app.use(notFound)
  app.use(handleError)
  return app
}

export const app = createApp()
