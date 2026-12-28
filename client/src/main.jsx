import { useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { CircleHelp, X, Layers, ShieldCheck, Plus } from 'lucide-react'
import { createDraft, changed } from './draft'
import { analyse } from './api'
import StageNav from './StageNav'
import RequestInput from './RequestInput'
import ReviewStage, { ReviewLoading } from './ReviewStage'
import ClarifyStage from './ClarifyStage'
import BriefStage from './BriefStage'
import '@fontsource-variable/inter'
import './style.css'

function Header({ showNewAction, onNewRequest }) {
  const help = useRef(null)

  return (
    <header className="site-header">
      <div className="container header-inner">
        <div className="brand-group">
          <span className="brand-mark" aria-hidden="true">
            <Layers size={20} strokeWidth={2.2} />
          </span>
          <strong className="brand-name">BriefReady</strong>
          <span className="brand-tagline">Clarity before commitment.</span>
        </div>

        <div className="header-actions">
          {showNewAction && (
            <button
              type="button"
              className="btn-link"
              aria-label="New request"
              title="New request"
              onClick={onNewRequest}
            >
              <Plus size={16} aria-hidden="true" />
              <span className="hide-xs">New request</span>
            </button>
          )}
          <button type="button" className="btn-link" onClick={() => help.current?.showModal()}>
            <CircleHelp size={16} aria-hidden="true" />
            <span>How it works</span>
          </button>
        </div>
      </div>

      <dialog ref={help} aria-labelledby="help-title" className="modal help-modal">
        <div className="modal-head">
          <h2 id="help-title">How BriefReady works</h2>
          <button
            type="button"
            className="icon-btn"
            aria-label="Close"
            onClick={() => help.current?.close()}
          >
            <X size={18} />
          </button>
        </div>
        <ol className="help-steps">
          <li>
            <strong>Request</strong>
            <p>Paste a client’s email, chat message, or project notes — or load a sample request.</p>
          </li>
          <li>
            <strong>Review</strong>
            <p>See what’s confirmed, unclear, or missing. Every finding links to exact quotes when present.</p>
          </li>
          <li>
            <strong>Clarify</strong>
            <p>Refine the follow-up questions and copy a polite message to send to your client.</p>
          </li>
          <li>
            <strong>Brief</strong>
            <p>Edit and copy a clean project brief and deliverables checklist for your workflow.</p>
          </li>
        </ol>
        <p className="help-privacy">
          <ShieldCheck size={16} aria-hidden="true" />
          <span>Requests are processed by Google Gemini. Remove confidential details before submitting. A matching quote can still need human review.</span>
        </p>
        <div className="modal-actions">
          <button type="button" className="btn btn-primary btn-sm" onClick={() => help.current?.close()}>
            Got it
          </button>
        </div>
      </dialog>
    </header>
  )
}

function App() {
  const [stage, setStage] = useState('request')
  const [text, setText] = useState('')
  const [result, setResult] = useState(null)
  const [original, setOriginal] = useState(null)
  const [draft, setDraft] = useState(null)
  const [reviewFilter, setReviewFilter] = useState('all')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const locked = useRef(false)
  const mainRef = useRef(null)

  const questionsDirty = draft ? changed(draft.questions, original.questions) : false
  const briefDirty = draft ? changed(draft.brief, original.brief) || changed(draft.checklist, original.checklist) : false
  const dirty = questionsDirty || briefDirty
  const stale = Boolean(result && result.originalRequest !== text)

  function goToStage(nextStage) {
    if (nextStage !== 'request' && !result) return
    setStage(nextStage)
    requestAnimationFrame(() => {
      mainRef.current?.focus({ preventScroll: true })
      const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      window.scrollTo({ top: 0, behavior: prefersReduced ? 'auto' : 'smooth' })
    })
  }

  async function submit() {
    if (locked.current) return
    if (dirty && !window.confirm('A successful analysis will replace your edited draft. Continue?')) return
    locked.current = true
    setBusy(true)
    setError('')
    setStage('review')
    requestAnimationFrame(() => {
      mainRef.current?.focus({ preventScroll: true })
      window.scrollTo({ top: 0, behavior: 'auto' })
    })
    try {
      const data = await analyse(text)
      const baseline = createDraft(data)
      setOriginal(baseline)
      setDraft(structuredClone(baseline))
      setResult(data)
      setReviewFilter('all')
      setStage('review')
      requestAnimationFrame(() => mainRef.current?.focus({ preventScroll: true }))
    } catch (err) {
      setError(err.message)
      setStage('request')
    } finally {
      locked.current = false
      setBusy(false)
    }
  }

  return (
    <div className="app-shell">
      <Header
        showNewAction={Boolean(result) && stage !== 'request' && !busy}
        onNewRequest={() => goToStage('request')}
      />

      <div className="stepper-band">
        <div className="container">
          <StageNav
            stage={busy ? 'review' : stage}
            hasResult={Boolean(result)}
            busy={busy}
            modified={{ clarify: questionsDirty, brief: briefDirty }}
            onSelect={goToStage}
          />
        </div>
      </div>

      <main ref={mainRef} tabIndex={-1} className="container app-main">
        <div role="status" className="sr-only">
          {busy ? 'Reviewing your client request' : result && stage === 'review' ? 'Review available' : ''}
        </div>

        <div key={busy ? 'loading' : stage} className="stage-transition">
          {busy ? (
            <ReviewLoading />
          ) : stage === 'request' || !result ? (
            <RequestInput
              text={text}
              busy={busy}
              error={error}
              submit={submit}
              hasResult={Boolean(result)}
              stale={stale}
              update={value => { setText(value); setError('') }}
              onViewReview={() => goToStage('review')}
            />
          ) : stage === 'review' ? (
            <ReviewStage
              data={result}
              draft={draft}
              original={original}
              filter={reviewFilter}
              setFilter={setReviewFilter}
              stale={stale}
              onBack={() => goToStage('request')}
              onNext={() => goToStage('clarify')}
            />
          ) : stage === 'clarify' ? (
            <ClarifyStage
              data={result}
              draft={draft}
              original={original}
              stale={stale}
              updateQuestions={rows => setDraft(current => ({ ...current, questions: rows }))}
              onBack={() => goToStage('review')}
              onNext={() => goToStage('brief')}
            />
          ) : (
            <BriefStage
              data={result}
              draft={draft}
              original={original}
              stale={stale}
              updateBrief={rows => setDraft(current => ({ ...current, brief: rows }))}
              updateChecklist={rows => setDraft(current => ({ ...current, checklist: rows }))}
              onBack={() => goToStage('clarify')}
              onStartNew={() => goToStage('request')}
            />
          )}
        </div>
      </main>
    </div>
  )
}

createRoot(document.getElementById('root')).render(<App />)
