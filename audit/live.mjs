import { once } from 'node:events'
import { writeFileSync, existsSync, readFileSync } from 'node:fs'
import { liveCases } from './scenarios.js'
if (!process.env.GEMINI_API_KEY) throw Error('Missing configuration')
const send = globalThis.fetch
const path = 'audit/live-results.json'
const previous = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : { attempts: 0, results: [] }
let attempts = previous.attempts
globalThis.fetch = async (...args) => {
  const host = new URL(args[0].url ?? args[0]).hostname
  if (host === '127.0.0.1') return send(...args)
  if (host !== 'generativelanguage.googleapis.com' || attempts >= budget) throw Error('Evaluation budget')
  attempts++
  return send(...args)
}
const { app } = await import('../server/app.js')
const server = app.listen(0, '127.0.0.1')
await once(server, 'listening')
const results = previous.results
const followUp = process.argv.includes('--recheck') && results.length === 3
const budget = followUp ? 5 : 3
try {
  for (const [request, expected] of (followUp ? liveCases.slice(1) : liveCases.slice(results.length))) {
    if (attempts >= budget) break
    const res = await fetch('http://127.0.0.1:' + server.address().port + '/api/review', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ request }),
    })
    const { data, error } = await res.json()
    const record = { request, expected, followUp, status: res.status, code: error?.code }
    if (data) {
      record.preserved = data.originalRequest === request
      record.offsetsMatch = [...data.confirmed, ...data.unclear].every(r =>
        r.offsets.length && r.offsets.every(o => request.slice(o.start, o.end) === r.evidence))
      for (const group of ['confirmed', 'unclear', 'rejected'])
        record[group] = data[group].map(({ category, statement, evidence, reason }) => ({ category, statement, evidence, reason }))
      record.missing = data.missing.map(r => r.category)
      record.tasks = data.checklist.map(r => r.text)
      record.questions = data.clarificationQuestions.map(q => q.text)
    }
    results.push(record)
    if (res.status === 429) break
  }
} finally {
  server.close()
}
const json = JSON.stringify({ attempts, results }, null, 2)
if (json.includes(process.env.GEMINI_API_KEY)) throw Error('Unexpected output')
writeFileSync(path, json + '\n')
console.log(results.at(-1))
