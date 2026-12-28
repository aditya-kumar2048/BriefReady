import { useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { CircleHelp, X, Layers, AlertCircle } from 'lucide-react'
import { createDraft, changed } from './draft'
import { analyse } from './api'
import RequestInput from './RequestInput'
import ReviewWorkspace from './ReviewWorkspace'
import '@fontsource-variable/inter'
import './style.css'

function Header() {
  const help = useRef(null)
  return <header>
    <div className="wrap flex items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <span className="brand"><Layers size={23}/></span>
        <strong className="wordmark">BriefReady</strong>
        <span className="tag hidden sm:block">Clarity before commitment.</span>
      </div>
      <button className="link" onClick={() => help.current.showModal()}><CircleHelp/>How it works</button>
    </div>
    <dialog ref={help} aria-labelledby="help">
      <button className="link float-right" aria-label="Close" onClick={() => help.current.close()}><X/></button>
      <h2 id="help">How it works</h2>
      <ol className="list-decimal pl-5 mt-5 space-y-4">
        <li>Paste a client message or choose a synthetic example. Remove confidential details before sending it to Google Gemini.</li>
        <li>Analyse the request. BriefReady checks suggested requirements against exact source quotes and flags uncertain or missing decisions.</li>
        <li>Review the evidence and questions with your client before using the draft brief and checklist. A matching quote can still be misinterpreted.</li>
      </ol>
    </dialog>
  </header>
}

function App() {
  const [text, setText] = useState('')
  const [result, setResult] = useState(null)
  const [original, setOriginal] = useState(null)
  const [draft, setDraft] = useState(null)
  const dirty = draft && Object.keys(draft).some(key => changed(draft[key], original[key]))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const locked = useRef(false)
  const review = useRef(null)

  async function submit() {
    if (locked.current) return
    if (dirty && !window.confirm('A successful analysis will replace your edited draft. Continue?')) return
    locked.current = true
    setBusy(true)
    setError('')
    try {
      const data = await analyse(text)
      const baseline = createDraft(data)
      setOriginal(baseline)
      setDraft(structuredClone(baseline))
      setResult(data)
      requestAnimationFrame(() => review.current?.focus())
    } catch (err) {
      setError(err.message)
    } finally {
      locked.current = false
      setBusy(false)
    }
  }

  const stale = result && result.originalRequest !== text
  return <>
    <Header/>
    <main className="wrap">
      <h1>Review workspace</h1>
      <p className="intro">Turn a client message into clear requirements and a draft project brief.</p>
      <div className="workspace">
        <div className="min-w-0 space-y-4">
          <RequestInput {...{ text, busy, error, submit }} update={value => { setText(value); setError('') }}/>
          {result && <section className="panel original"><h2>Original request</h2>
            <p className="verbatim">{result.originalRequest}</p></section>}
        </div>
        <div ref={review} tabIndex={-1} aria-label="Review results" role="region" className="min-w-0">
          <div role="status" className="sr-only">{busy ? 'Analysing request' : result ? 'Review available' : ''}</div>
          {!busy && result && (stale || error) && <p role="status" className="warning"><AlertCircle/>Showing the previous analysis. {stale && 'Analyse again to review your changes.'}</p>}
          <ReviewWorkspace key={busy ? 'loading' : 'ready'} data={result} {...{ busy, draft, original, dirty, setDraft }}/>
        </div>
      </div>
    </main>
  </>
}

createRoot(document.getElementById('root')).render(<App/>)
