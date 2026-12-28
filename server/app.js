import express from 'express'
import { api } from './routes/api.js'
import { notFound, handleError } from './middleware/errors.js'

export const app = express()
app.disable('x-powered-by')
app.use('/api', api)
app.use(notFound)
app.use(handleError)
