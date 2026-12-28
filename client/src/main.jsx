import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './style.css'

function App() {
  const [status, setStatus] = useState('Checking API connection...')

  useEffect(() => {
    async function checkHealth() {
      try {
        const response = await fetch('/api/health', { signal: AbortSignal.timeout(5000) })
        if (!response.ok) throw new Error('Health check failed')
        const data = await response.json()
        if (data.status !== 'ok' || data.service !== 'BriefReady') {
          throw new Error('Unexpected health response')
        }
        setStatus('API connected')
      } catch {
        setStatus('API unavailable. Check the server and reload.')
      }
    }
    checkHealth()
  }, [])

  return (
    <main className="grid min-h-screen place-items-center bg-slate-50 p-6 text-slate-950">
      <section className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-3xl font-bold tracking-tight">BriefReady</h1>
        <p className="mt-2 text-slate-600">Clarity before commitment.</p>
        <p role="status" className="mt-6 border-t border-slate-200 pt-4 font-mono text-sm">{status}</p>
      </section>
    </main>
  )
}

createRoot(document.getElementById('root')).render(<App />)
